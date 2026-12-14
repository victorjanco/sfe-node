import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { DateTime } from 'luxon';
import { procesoCuf } from '@sfe/core';
import { PrismaService } from '../../prisma/prisma.service';
import { SiatEmisionClient } from '../siat/siat-emision.client';
import { SiatExpirationService } from '../siat/siat-expiration.service';
import { SiatService } from '../siat/siat.service';
import { SignificantEventService } from '../significant-event/significant-event.service';
import { MailService } from '../mail/mail.service';
import { FacturasService } from '../facturas/facturas.service';
import { buildFacturaXml } from './factura-xml';
import {
  paymentChecksFromDto,
  requiresCardNumber,
  requiresGiftCardAmount,
  resolvePaymentMethodCode,
} from './payment-method';
import { SaleDetailDto, SaleStoreDto, AnularFacturaDto } from './dto/sale.dto';
import { SaleQueryDto } from './dto/sale-query.dto';
import { MinorSaleQueryDto } from './dto/minor-sale-query.dto';
import { InventoryService } from '../inventory/inventory.service';
import {
  EMISSION_OFFLINE,
  EMISSION_ONLINE,
  EXCEPTION_MINOR_SALES,
  EXCEPTION_NITS,
  IVA_RATE,
  INVOICE_WITH_TAX_CREDIT,
  NO_CONTINGENCY,
  CONTINGENCY,
  SECTOR_COMPRA_VENTA,
  SYNC_NO,
  SYNC_YES,
  INVOICE_STATE_VALID,
  INVOICE_STATE_ANULADA,
  DOCUMENT_SECTORS_TYPE_INVOICES,
  DOCUMENT_SECTORS_NAME_XML,
  MODALITY_NAME_XML,
  REASON_EVENT_INACCESIBILIDAD_SIAT,
  REASON_EVENTS_BACKDATED_INVOICE,
} from '../../common/siat.constants';

type Tx = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

/**
 * Contexto de sesión (JWT) para registrar la operación.
 *
 * En peticiones HTTP llega del usuario autenticado; en scripts/E2E puede
 * omitirse y se resuelve el primer usuario/sucursal/punto de venta activo.
 */
export interface SaleContext {
  userId?: number;
  branchOfficeId?: number;
  pointSaleId?: number;
}

const TX_OPTS: {
  maxWait?: number;
  timeout?: number;
  isolationLevel: Prisma.TransactionIsolationLevel;
} = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  maxWait: 15000,
  timeout: 60000,
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function padStart(n: number, len: number): string {
  return String(n).padStart(len, '0');
}

function toNum(v: number | string | undefined, fallback = 0): number {
  const n = typeof v === 'string' ? parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function dateTimeFormat(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

@Injectable()
export class SaleService {
  private readonly logger = new Logger(SaleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly siatEmisionClient: SiatEmisionClient,
    private readonly inventoryService: InventoryService,
    private readonly siatExpiration: SiatExpirationService,
    private readonly significantEventService: SignificantEventService,
    private readonly siatService: SiatService,
    @Optional() private readonly mailService?: MailService,
    @Optional() private readonly facturasService?: FacturasService,
  ) {
    // this.nowDate = DateTime.now().setZone('America/La_Paz');
  }

  async getTypeMoneySale() {
    const company = await this.prisma.company.findFirst({ where: { state: 1 } });
    const branchOffices = await this.prisma.branchOffice.findMany({ where: { state: 1 } });
    const pointSales = await this.prisma.pointSale.findMany({ where: { state: 1 } });
    return {
      DECIMAL_PRODUCT: 4,
      DECIMAL_PRICE: 2,
      DECIMAL_AMOUNT: 2,
      DECIMAL_DISCOUNT: 2,
      TYPE_PRINT: company?.typePrint ?? 1,
      TYPE_MONEY_SALE: 'Bs',
      branch_offices: branchOffices,
      point_sales: pointSales,
    };
  }

  private buildWhereFromQuery(q: SaleQueryDto): Prisma.SaleWhereInput {
    const where: Prisma.SaleWhereInput = {};
    if (q.date_from || q.date_to) {
      const saleDate: Prisma.DateTimeFilter = {};
      if (q.date_from) {
        const from = new Date(q.date_from);
        from.setHours(0, 0, 0, 0);
        saleDate.gte = from;
      }
      if (q.date_to) {
        const to = new Date(q.date_to);
        to.setHours(23, 59, 59, 999);
        saleDate.lte = to;
      }
      where.saleDate = saleDate;
    }
    if (q.branch_office_id) where.branchOfficeId = Number(q.branch_office_id);
    if (q.sale_type) where.saleType = q.sale_type;
    if (q.state) where.state = Number(q.state);
    return where;
  }

  async index(q: SaleQueryDto = {}) {
    const where = this.buildWhereFromQuery(q);

    // Compatibilidad: acepta `page`/`pageSize` (contrato nuevo) y `skip`/`take` (legado).
    const rawPageSize = q.pageSize ?? q.take;
    const parsedPageSize = rawPageSize ? Number(rawPageSize) : 100;
    const pageSize = Number.isFinite(parsedPageSize)
      ? Math.min(Math.max(Math.floor(parsedPageSize), 1), 1000)
      : 100;

    let page = q.page ? Math.floor(Number(q.page)) : 0;
    if (!Number.isFinite(page) || page < 1) {
      // Si no viene `page`, derivarla de `skip` para no romper clientes antiguos.
      const rawSkip = q.skip ? Number(q.skip) : 0;
      page = Number.isFinite(rawSkip) && rawSkip > 0 ? Math.floor(rawSkip / pageSize) + 1 : 1;
    }
    const skip = (page - 1) * pageSize;

    const [items, total] = await Promise.all([
      this.prisma.sale.findMany({
        where,
        include: {
          saleDetails: true,
          customer: true,
          branchOffice: true,
          invoiceSales: { include: { invoice: true } },
        },
        orderBy: { id: 'desc' },
        take: pageSize,
        skip,
      }),
      this.prisma.sale.count({ where }),
    ]);

    const subtotals = await this.prisma.sale.aggregate({
      where,
      _sum: { total: true, subtotal: true, discount: true },
      _count: { id: true },
    });

    return {
      items,
      total,
      page,
      pageSize,
      summary: {
        count: subtotals._count.id,
        total: subtotals._sum.total ?? 0,
        subtotal: subtotals._sum.subtotal ?? 0,
        discount: subtotals._sum.discount ?? 0,
      },
    };
  }

  async exportExcel(q: SaleQueryDto = {}): Promise<Buffer> {
    const where = this.buildWhereFromQuery(q);
    const rows = await this.prisma.sale.findMany({
      where,
      include: {
        customer: true,
        branchOffice: true,
        invoiceSales: { include: { invoice: true } },
      },
      orderBy: { id: 'desc' },
      take: 10000,
    });

    const wb = new ExcelJS.Workbook();
    wb.creator = 'SFE Facturación';
    wb.created = new Date();

    const ws = wb.addWorksheet('Ventas');
    ws.columns = [
      { header: 'ID', key: 'id', width: 8 },
      { header: 'N° Venta', key: 'saleNum', width: 12 },
      { header: 'N° Factura', key: 'invoiceNum', width: 14 },
      { header: 'Fecha', key: 'saleDate', width: 20 },
      { header: 'Tipo', key: 'saleType', width: 14 },
      { header: 'Sucursal', key: 'branchOffice', width: 22 },
      { header: 'NIT Cliente', key: 'nit', width: 14 },
      { header: 'Cliente', key: 'customerName', width: 36 },
      { header: 'Subtotal', key: 'subtotal', width: 12 },
      { header: 'Descuento', key: 'discount', width: 12 },
      { header: 'Total', key: 'total', width: 12 },
      { header: 'CUF', key: 'cuf', width: 40 },
      { header: 'Código Control', key: 'controlCode', width: 20 },
      { header: 'Estado', key: 'state', width: 10 },
    ];

    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF7' } };

    for (const r of rows) {
      const invoice = r.invoiceSales?.[0]?.invoice;
      ws.addRow({
        id: r.id,
        saleNum: r.saleNum,
        invoiceNum: invoice?.invoiceNum ?? '',
        saleDate: r.saleDate ? new Date(r.saleDate).toLocaleString() : '',
        saleType: r.saleType,
        branchOffice: r.branchOffice?.name ?? '',
        nit: r.customer?.nit ?? '',
        customerName: r.customer?.invoiceName ?? '',
        subtotal: Number(r.subtotal),
        discount: Number(r.discount),
        total: Number(r.total),
        cuf: invoice?.cuf ?? '',
        controlCode: invoice?.controlCode ?? '',
        state: r.state === 1 ? 'Válida' : String(r.state),
      });
    }

    const totalsRow = ws.addRow({
      customerName: 'TOTAL',
      subtotal: { formula: `SUM(I2:I${rows.length + 1})` },
      discount: { formula: `SUM(J2:J${rows.length + 1})` },
      total: { formula: `SUM(K2:K${rows.length + 1})` },
    });
    totalsRow.font = { bold: true };
    totalsRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3CD' } };

    ws.views = [{ state: 'frozen', ySplit: 1 }];

    return (await wb.xlsx.writeBuffer()) as unknown as Buffer;
  }

  async notasVenta(paging?: { page?: number; pageSize?: number }) {
    const rawSize = Number(paging?.pageSize);
    const pageSize =
      Number.isFinite(rawSize) && rawSize > 0 ? Math.min(Math.floor(rawSize), 500) : 20;
    const rawPage = Number(paging?.page);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
    const where = { saleType: 'NOTA VENTA' };

    const [items, total] = await Promise.all([
      this.prisma.sale.findMany({
        where,
        include: {
          saleDetails: true,
          customer: true,
        },
        orderBy: { id: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.sale.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  /**
   * Ventas menores pendientes de facturar (total < 5 Bs).
   *
   * Laravel: `MinorSaleDayController::minorSaleDayAll` devolvía los detalles de
   * `minor_sale_day` no sincronizados. En Node la fuente es la tabla `sale`:
   * se listan todas las ventas de la sucursal que todavía no tienen una
   * factura vinculada (`invoice_sale`). Opcionalmente se filtra por fecha.
   */
  async minorSales(q: MinorSaleQueryDto = {}, context: SaleContext = {}) {
    const now = DateTime.now().setZone('America/La_Paz');
    const hasDateFilter = !!(q.date_from || q.date_to);

    const parseDay = (value: string | undefined, fallback: DateTime, endOfDay = false) => {
      const parsed = value ? DateTime.fromISO(value, { zone: 'America/La_Paz' }) : null;
      const base = parsed?.isValid ? parsed : fallback;
      return endOfDay ? base.endOf('day') : base.startOf('day');
    };

    const from = parseDay(q.date_from, now);
    const to = parseDay(q.date_to, q.date_from ? from : now, true);

    let branchOfficeId = context.branchOfficeId ?? (q.branch_office_id ? Number(q.branch_office_id) : undefined);
    if (!branchOfficeId) {
      branchOfficeId = (
        await this.prisma.branchOffice.findFirst({ where: { state: 1 }, orderBy: { id: 'asc' } })
      )?.id;
    }

    const take = q.take ? Math.min(Number(q.take), 500) : 500;
    const where: Prisma.SaleWhereInput = {
      total: { lt: 5 },
      state: 1,
      ...(branchOfficeId ? { branchOfficeId } : {}),
      // Sin fechas se listan todas las pendientes (no solo las del día):
      // una venta de ayer que quedó sin facturar también debe poder agruparse.
      ...(hasDateFilter ? { saleDate: { gte: from.toJSDate(), lte: to.toJSDate() } } : {}),
      // Ya facturadas: no deben volver a agruparse (evita duplicados en el SIAT).
      invoiceSales: { none: {} },
    };

    const items = await this.prisma.sale.findMany({
      where,
      include: {
        saleDetails: { where: { state: 1 }, orderBy: { id: 'asc' } },
        customer: true,
        branchOffice: true,
      },
      orderBy: [{ saleDate: 'asc' }, { id: 'asc' }],
      take,
    });

    const unitMeasureIds = [
      ...new Set(items.flatMap((s) => s.saleDetails.map((d) => d.unitMeasureId))),
    ];
    const unitMeasures = unitMeasureIds.length
      ? await this.prisma.unitMeasure.findMany({ where: { id: { in: unitMeasureIds } } })
      : [];
    const unitMeasureById = new Map(unitMeasures.map((u) => [u.id, u]));

    const rows = items.map((s) => ({
      ...s,
      saleDetails: s.saleDetails.map((d) => ({
        ...d,
        unitMeasure: unitMeasureById.get(d.unitMeasureId) ?? null,
      })),
    }));

    return {
      items: rows,
      total: rows.length,
      summary: {
        count: rows.length,
        subtotal: round2(rows.reduce((acc, s) => acc + Number(s.subtotal), 0)),
        discount: round2(rows.reduce((acc, s) => acc + Number(s.discount), 0)),
        total: round2(rows.reduce((acc, s) => acc + Number(s.total), 0)),
      },
      date_from: hasDateFilter ? from.toISODate() : null,
      date_to: hasDateFilter ? to.toISODate() : null,
      branch_office_id: branchOfficeId ?? null,
    };
  }

  private async resolveCustomer(
    tx: Tx,
    dto: SaleStoreDto,
    exceptionCode: number,
    defaultCityId: number,
  ) {
    if (exceptionCode === 0) {
      const nit = (dto.nit_customer ?? '').trim();
      const name = (dto.name_customer ?? '').trim();
      if (!nit && !name) {
        throw new BadRequestException('Consignar datos del cliente');
      }
      const existing = await tx.customer.findFirst({ where: { nit } });
      if (existing) return existing;
      const maxCode = (await tx.customer.aggregate({ _max: { code: true } }))._max.code ?? 0;
      return tx.customer.create({
        data: {
          code: maxCode + 1,
          nit,
          invoiceName: name || nit,
          name: name || null,
          identityDocumentTypeCode: dto.identity_document_type_code ?? null,
          identityDocumentTypeId: dto.identity_document_type_id ?? null,
          cityId: defaultCityId,
          email: dto.email_customer ?? null,
          synchronized: 0,
          state: 1,
        },
      });
    }

    const name = (dto.name_customer ?? '').trim();
    const nitIngresado = (dto.nit_customer ?? '').trim();
    const nit = nitIngresado || (EXCEPTION_NITS[exceptionCode] ?? '99001');
    const existing = await tx.customer.findFirst({ where: { nit } });
    if (existing) {
      if (name) existing.invoiceName = name;
      return existing;
    }
    const maxCode = (await tx.customer.aggregate({ _max: { code: true } }))._max.code ?? 0;
    return tx.customer.create({
      data: {
        code: maxCode + 1,
        nit,
        invoiceName: name || nit,
        name: name || null,
        identityDocumentTypeId: 2,
        cityId: defaultCityId,
        synchronized: 0,
        state: 1,
      },
    });
  }

  /**
   * Resuelve el método de pago (simple o combinado) contra el catálogo
   * `payment_method_type` y valida los datos que exige SIAT.
   * Port de `MethodSiatTrait::update_payment_method_type` (Laravel).
   */
  private async resolvePaymentMethod(
    tx: Tx,
    dto: SaleStoreDto,
  ): Promise<{
    id: number;
    code: string;
    cardNumber: string | null;
    giftCardAmount: number;
  }> {
    const checks = paymentChecksFromDto(dto);
    const cardNumber = (dto.card_number ?? '').trim();
    const giftCardAmount = toNum(dto.gift_card_amount);

    // OTROS: el usuario elige un método concreto del catálogo.
    if (checks.otros && !checks.efectivo && !checks.tarjeta && !checks.giftCard) {
      const id = dto.payment_method_type_id ? Number(dto.payment_method_type_id) : 0;
      if (!id) throw new BadRequestException('Debe seleccionar un método de pago');
      const method = await tx.paymentMethodType.findUnique({ where: { id } });
      if (!method) throw new BadRequestException('Método de pago no encontrado');
      return this.buildPaymentMethod(method, cardNumber, giftCardAmount);
    }

    const code = resolvePaymentMethodCode(checks);
    if (!code) throw new BadRequestException('Debe seleccionar un método de pago');

    const method = await tx.paymentMethodType.findFirst({
      where: { classifierCode: code, state: 1 },
    });
    if (!method) {
      throw new BadRequestException(
        `Método de pago con código ${code} no configurado. Sincronice las paramétricas del SIAT.`,
      );
    }

    return this.buildPaymentMethod(method, cardNumber, giftCardAmount);
  }

  /**
   * Valida `card_number` / `gift_card_amount` según el método y devuelve solo
   * los datos que aplican (el XML no debe llevar tarjeta en una venta efectivo).
   */
  private buildPaymentMethod(
    method: { id: number; classifierCode: string; description: string },
    cardNumber: string,
    giftCardAmount: number,
  ): { id: number; code: string; cardNumber: string | null; giftCardAmount: number } {
    const needsCard = requiresCardNumber(method.description);
    const needsGiftCard = requiresGiftCardAmount(method.description);

    if (needsCard && !cardNumber) {
      throw new BadRequestException('Debe proporcionar el número de tarjeta');
    }
    if (needsGiftCard && !(giftCardAmount > 0)) {
      throw new BadRequestException('Debe proporcionar el monto de la gift card');
    }

    return {
      id: method.id,
      code: method.classifierCode,
      cardNumber: needsCard ? cardNumber : null,
      giftCardAmount: needsGiftCard ? giftCardAmount : 0,
    };
  }

  private async resolveEmissionEvent(
    tx: Tx,
    dto: SaleStoreDto,
  ): Promise<{
    reasonEventCode: string | null;
    significantEvent: any;
    emissionType: number;
  }> {
    if (dto.significant_event_id && Number(dto.significant_event_id) !== 0) {
      const event = await tx.significantEvent.findFirst({
        where: { id: Number(dto.significant_event_id) },
      });
      if (event) {
        return {
          reasonEventCode: event.reasonEventCode,
          significantEvent: event,
          emissionType: EMISSION_OFFLINE,
        };
      }
    }
    if (dto.reason_event_id && Number(dto.reason_event_id) !== 0) {
      const reasonEvent = await tx.reasonEvent.findFirst({
        where: { id: Number(dto.reason_event_id) },
      });
      if (reasonEvent) {
        return {
          reasonEventCode: reasonEvent.classifierCode,
          significantEvent: null,
          emissionType: EMISSION_OFFLINE,
        };
      }
    }
    return { reasonEventCode: null, significantEvent: null, emissionType: EMISSION_ONLINE };
  }

  /**
   * Failover automático ONLINE → OFFLINE.
   *
   * Si la venta iba a emitirse en línea pero el SIAT no responde, se conmuta a
   * emisión offline con el evento "Inaccesibilidad al servicio web de la
   * administración tributaria" (motivo 2). Equivale a lo que en Laravel hacían
   * `facturacionComputarizadaEnLinea` (throw SOAP-ERROR) + `SaleController::storeApi`
   * (guarda evento, marca la factura offline y responde OK).
   *
   * Debe ejecutarse ANTES de calcular el CUF y generar el XML, porque
   * `tipo_emision` (1/2) forma parte de ambos.
   */
  private async applyOfflineFailover(
    emissionType: number,
    reasonEventCode: string | null,
  ): Promise<{ emissionType: number; reasonEventCode: string | null }> {
    if (emissionType !== EMISSION_ONLINE) return { emissionType, reasonEventCode };

    let reachable = false;
    try {
      const comm = await this.siatEmisionClient.verificarComunicacion();
      reachable = comm?.transaccion === true;
    } catch {
      reachable = false;
    }

    if (reachable) return { emissionType, reasonEventCode };

    return {
      emissionType: EMISSION_OFFLINE,
      reasonEventCode: REASON_EVENT_INACCESIBILIDAD_SIAT,
    };
  }

  /**
   * Resuelve el CUIS de la venta y, si no hay uno vigente, lo solicita al SIAT.
   *
   * Laravel: `getCUIS()` exige un CUIS ENABLE; aquí se auto-solicita para que
   * la venta no falle por un CUIS vencido o inexistente. La creación usa la
   * misma transacción para que el resto de la operación lo vea.
   */
  private async resolveCuisForSale(
    tx: Tx,
    params: { pointSaleId: number; branchOfficeId: number; moment?: Date },
  ): Promise<any> {
    const { pointSaleId, branchOfficeId, moment } = params;
    const now = moment ?? new Date();

    const cuis = await tx.cuis.findFirst({
      where: {
        pointSaleId,
        branchOfficeId,
        state: 1,
        effectiveDate: { gte: now },
      },
      orderBy: { id: 'desc' },
    });
    if (cuis) return cuis;

    return this.siatService.solicitarCuis(
      { pointSaleId, branchOfficeId, reuseExisting: true },
      tx,
    );
  }

  private async resolveCufdForEvent(
    tx: Tx,
    params: {
      cuisId: number;
      pointSaleId: number;
      branchOfficeId: number;
      reasonEventCode: string | null;
      significantEvent: any;
      emissionType: number;
      moment: Date;
    },
  ): Promise<any> {
    const {
      cuisId,
      pointSaleId,
      branchOfficeId,
      reasonEventCode,
      significantEvent,
      emissionType,
      moment,
    } = params;

    if (emissionType === EMISSION_OFFLINE && significantEvent?.cufdEvent) {
      const eventCufd = await tx.cufd.findFirst({ where: { code: significantEvent.cufdEvent } });
      if (eventCufd) return eventCufd;
    }

    const reasonNum = Number(reasonEventCode);
    let cufd: any = null;

    // Para emisión offline la factura debe usar el CUFD vigente en su fecha de
    // emisión: el SIAT cruza el CUFD/control con la fecha de la factura y con
    // el CUFD del evento (start_date <= fecha <= effective_date).
    if (emissionType === EMISSION_OFFLINE) {
      cufd = await tx.cufd.findFirst({
        where: {
          cuisId,
          pointSaleId,
          state: 1,
          startDate: { lte: moment },
          effectiveDate: { gte: moment },
        },
        orderBy: { id: 'desc' },
      });
    }

    if (!cufd && (reasonNum === 1 || reasonNum === 2)) {
      cufd = await tx.cufd.findFirst({ where: { cuisId, pointSaleId, state: 1, state2: 1 } });
    } else if (!cufd && reasonNum >= 3 && reasonNum <= 7) {
      cufd = await tx.cufd.findFirst({ where: { cuisId, pointSaleId, state: 1, state3: 1 } });
    }

    if (!cufd) {
      cufd = await tx.cufd.findFirst({
        where: {
          cuisId,
          pointSaleId,
          state: 1,
          startDate: { lte: moment },
          effectiveDate: { gte: moment },
        },
        orderBy: { id: 'desc' },
      });
    }

    if (!cufd) {
      cufd = await this.siatService.solicitarCufd(
        { cuisId, pointSaleId, branchOfficeId },
        tx,
      );
    }

    return cufd;
  }

  /**
   * Resuelve la fecha/hora de emisión de la factura.
   *
   * Igual que `MethodSiatTrait::get_date_invoice()` en Laravel: solo los eventos
   * de contingencia (motivos 5, 6 y 7) permiten emitir con la fecha real de la
   * venta (`sale_date`); en el resto se usa la fecha/hora actual. Se conservan
   * los segundos/milisegundos actuales para no generar fechas futuras.
   */
  private resolveInvoiceMoment(
    nowDate: DateTime,
    dto: SaleStoreDto,
    reasonEventCode: string | null,
  ): DateTime {
    const saleDate = dto.sale_date;
    if (!saleDate || !REASON_EVENTS_BACKDATED_INVOICE.includes(String(reasonEventCode ?? ''))) {
      return nowDate;
    }

    const parsed = DateTime.fromISO(String(saleDate).replace(' ', 'T'), {
      zone: 'America/La_Paz',
    });
    if (!parsed.isValid || parsed > nowDate) return nowDate;

    return parsed.set({ second: nowDate.second, millisecond: nowDate.millisecond });
  }

  /**
   * Resuelve el CAFC (Código de Autorización de Facturación por Contingencia)
   * aplicable a la factura. Laravel: `Paramentro::getCAFC()` ->
   * `significant_event->contingency` con `state = 1`.
   *
   * Solo los motivos 5/6/7 facturan dentro de un rango CAFC; los motivos 1-4
   * emiten offline sin CAFC (Laravel devuelve null en ese caso).
   */
  private async resolveContingency(
    tx: Tx,
    significantEvent: any,
    reasonEventCode: string | null,
    branchOfficeId: number,
    sectorDocumentId: number,
  ) {
    if (!REASON_EVENTS_BACKDATED_INVOICE.includes(String(reasonEventCode ?? ''))) return null;

    if (significantEvent?.id) {
      const linked = await tx.significantEventContingency.findFirst({
        where: { significantEventId: significantEvent.id, contingency: { state: 1 } },
        include: { contingency: true },
        orderBy: { id: 'desc' },
      });
      if (linked?.contingency) return linked.contingency;
    }

    const active = await tx.contingency.findFirst({
      where: {
        branchOfficeId,
        sectorDocumentId,
        state: 1,
        effectiveDate: { gte: new Date() },
      },
      orderBy: { id: 'desc' },
    });
    if (!active) {
      throw new BadRequestException(
        'CAFC caducado o no registrado para el documento sector. Registre un CAFC vigente.',
      );
    }
    return active;
  }

  /**
   * Siguiente número dentro del rango autorizado del CAFC.
   * Laravel deja que el usuario lo escriba (`get_invoice_number_by_cuis`) y
   * valida que no se repita; aquí se asigna el siguiente libre del rango para
   * no repetir ni salir de lo autorizado por el SIAT.
   */
  private async nextContingencyInvoiceNum(
    tx: Tx,
    pointSaleId: number,
    contingency: { cafc: string; quantityInit: number; quantityFinish: number },
  ): Promise<number> {
    const last = await tx.invoice.findFirst({
      where: { pointSaleId, cafc: contingency.cafc, contingency: CONTINGENCY },
      orderBy: { invoiceNum: 'desc' },
    });
    const next = last ? last.invoiceNum + 1 : contingency.quantityInit;
    if (next > contingency.quantityFinish) {
      throw new BadRequestException(
        `Rango del CAFC agotado (${contingency.quantityInit}-${contingency.quantityFinish})`,
      );
    }
    return next;
  }

  /** Usuario que registra la operación: sesión o primer usuario activo (CLI/E2E). */
  private async resolveActor(tx: Pick<Tx, 'user'>, userId?: number): Promise<number> {
    if (userId) return userId;
    const user = await tx.user.findFirst({
      where: { isActive: true },
      orderBy: { id: 'asc' },
    });
    if (!user) {
      throw new BadRequestException('No hay un usuario activo para registrar la operación');
    }
    return user.id;
  }

  /** Sucursal de la sesión (o la del DTO); nunca una sucursal inactiva. */
  private async resolveBranchOffice(
    tx: Pick<Tx, 'branchOffice'>,
    context: SaleContext,
    dtoBranchOfficeId?: number,
  ) {
    const requestedId = context.branchOfficeId ?? dtoBranchOfficeId;
    if (requestedId) {
      const branchOffice = await tx.branchOffice.findFirst({
        where: { id: requestedId, state: 1 },
      });
      if (!branchOffice) {
        throw new NotFoundException(
          context.branchOfficeId
            ? 'La sucursal de la sesión no está activa o no existe'
            : 'Sucursal no encontrada',
        );
      }
      return branchOffice;
    }

    const first = await tx.branchOffice.findFirst({
      where: { state: 1 },
      orderBy: { id: 'asc' },
    });
    if (!first) throw new NotFoundException('No hay sucursales activas');
    return first;
  }

  /** Punto de venta de la sesión, validado contra la sucursal activa. */
  private async resolvePointSale(
    tx: Pick<Tx, 'pointSale'>,
    branchOfficeId: number,
    context: SaleContext,
    dtoPointSaleId?: number,
  ) {
    if (context.pointSaleId) {
      const own = await tx.pointSale.findFirst({
        where: { id: context.pointSaleId, branchOfficeId, state: 1 },
      });
      if (!own) {
        throw new NotFoundException(
          'El punto de venta de la sesión no pertenece a la sucursal o está inactivo',
        );
      }
      return own;
    }

    if (dtoPointSaleId) {
      const requested = await tx.pointSale.findFirst({
        where: { id: dtoPointSaleId, branchOfficeId, state: 1 },
      });
      if (requested) return requested;
    }

    const first = await tx.pointSale.findFirst({
      where: { branchOfficeId, state: 1 },
      orderBy: { id: 'asc' },
    });
    if (!first) throw new NotFoundException('Punto de venta no encontrado');
    return first;
  }

  async store(dto: SaleStoreDto, context: SaleContext = {}) {

    await this.siatExpiration.runAll();
    const nowDate = DateTime.now().setZone('America/La_Paz');

    const hasMinorSales = Array.isArray(dto.minor_sale_ids) && dto.minor_sale_ids.length > 0;
    let total = round2(toNum(dto.total));
    if (!(total > 0) && !hasMinorSales) throw new BadRequestException('Total debe ser Mayor a 0.00');

    const __dbg = (_hyp: string, _msg: string, _data?: unknown) => {};

    const result = await this.prisma.$transaction(async (tx) => {
      const company = await tx.company.findFirst({ where: { state: 1 } });
      if (!company) throw new NotFoundException('No existe empresa habilitada');

      const userId = await this.resolveActor(tx, context.userId);
      const branchOffice = await this.resolveBranchOffice(tx, context, dto.branch_office_id);
      const pointSale = await this.resolvePointSale(
        tx,
        branchOffice.id,
        context,
        (dto as any).point_sale_id,
      );

      // Factura 99003: se agrupan ventas ya registradas en `sale` con total < 5 Bs.
      // Los importes y detalles se toman de la base, no del cliente HTTP.
      const minorSaleIds = hasMinorSales
        ? [
            ...new Set(
              (dto.minor_sale_ids ?? [])
                .map((id) => Number(id))
                .filter((id) => Number.isInteger(id) && id > 0),
            ),
          ]
        : [];
      const minorSales: any[] = [];
      if (minorSaleIds.length) {
        const found = await tx.sale.findMany({
          where: {
            id: { in: minorSaleIds },
            branchOfficeId: branchOffice.id,
            state: 1,
            total: { lt: 5 },
          },
          include: { saleDetails: { where: { state: 1 }, orderBy: { id: 'asc' } } },
        });
        minorSales.push(...found);

        if (minorSales.length !== minorSaleIds.length) {
          throw new BadRequestException(
            'Una o más ventas menores no existen, no pertenecen a la sucursal o no tienen total menor a 5 Bs',
          );
        }
        const alreadyInvoiced = await tx.invoiceSale.findFirst({
          where: { saleId: { in: minorSaleIds } },
        });
        if (alreadyInvoiced) {
          throw new BadRequestException('Una o más ventas menores ya fueron facturadas');
        }
        if (minorSales.some((s) => s.saleDetails.length === 0)) {
          throw new BadRequestException('Una venta menor no tiene detalles para facturar');
        }

        total = round2(minorSales.reduce((acc, s) => acc + Number(s.total), 0));
        if (!(total > 0)) throw new BadRequestException('Total debe ser Mayor a 0.00');
      }

      const cuis = await this.resolveCuisForSale(tx, {
        pointSaleId: pointSale.id,
        branchOfficeId: branchOffice.id,
        moment: nowDate.toJSDate(),
      });

      const emissionResult = await this.resolveEmissionEvent(tx, dto);
      let reasonEventCode = emissionResult.reasonEventCode;
      let emissionType = emissionResult.emissionType;
      let significantEvent = emissionResult.significantEvent;

      const subtotal = minorSales.length
        ? round2(minorSales.reduce((acc, s) => acc + Number(s.subtotal), 0))
        : round2(toNum(dto.subtotal, total));
      const discount = minorSales.length
        ? round2(minorSales.reduce((acc, s) => acc + Number(s.discount), 0))
        : round2(toNum(dto.discount));
      const changeType = toNum(dto.change_type, 1) || 1;

      const exceptionCode = minorSales.length
        ? EXCEPTION_MINOR_SALES
        : Number(dto.exception_code ?? dto.type_exception ?? 0);
      const defaultCityId = (await tx.city.findFirst())?.id ?? 1;
      const customer = await this.resolveCustomer(
        tx,
        minorSales.length
          ? { ...dto, customer_id: undefined, nit_customer: undefined, name_customer: undefined }
          : dto,
        exceptionCode,
        defaultCityId,
      );

      // #region debug-point C:customer-and-sector-docs
      __dbg('C', 'Cliente resuelto + sector docs lookup PRE', { exceptionCode, exceptionNit: EXCEPTION_NITS[exceptionCode], nitIngresado: dto.nit_customer, customerId: customer?.id, customerNit: customer?.nit, customerInvoiceName: customer?.invoiceName, sectorDocumentId: dto.sector_document_id });
      // #endregion

      const identityDocTypeId = dto.identity_document_type_id ?? customer.identityDocumentTypeId ?? 2;
      const identityDoc = await tx.identityDocumentType.findUnique({ where: { id: identityDocTypeId } });
      const identityDocCode = identityDoc?.classifierCode ?? '2';

      let sectorDocument;
      if (minorSales.length) {
        // La factura 99003 se emite como compra-venta (Laravel: SaleController
        // fija FACTURA_COMPRA_VENTA para el flujo de ventas menores).
        sectorDocument = await tx.sectorDocument.findFirst({
          where: { classifierCode: String(SECTOR_COMPRA_VENTA), state: 1 },
        });
      }
      if (!sectorDocument && dto.sector_document_id) {
        sectorDocument = await tx.sectorDocument.findUnique({ where: { id: dto.sector_document_id } });
      }
      if (!sectorDocument) {
        sectorDocument = await tx.sectorDocument.findFirst({ where: { classifierCode: String(SECTOR_COMPRA_VENTA), state: 1 } });
      }
      if (!sectorDocument) {
        sectorDocument = await tx.sectorDocument.findFirst({ where: { state: 1 } });
      }
      if (!sectorDocument) throw new NotFoundException('Documento de sector no encontrado');
      const sectorDocumentId = sectorDocument.id;

      // Failover automático ONLINE → OFFLINE cuando el SIAT no responde.
      // Se decide antes de generar el CUF/XML porque el tipo de emisión (1 o 2)
      // forma parte del CUF y del XML.
      const failover = await this.applyOfflineFailover(emissionType, reasonEventCode);
      emissionType = failover.emissionType;
      reasonEventCode = failover.reasonEventCode;

      // La venta siempre se registra con la fecha real (Laravel: Carbon::now());
      // la factura solo usa sale_date en los eventos de contingencia 5/6/7.
      const saleDate = nowDate.toJSDate();
      const invoiceMoment = this.resolveInvoiceMoment(nowDate, dto, reasonEventCode);
      let invoiceDate = invoiceMoment.toJSDate();

      const cufd = await this.resolveCufdForEvent(tx, {
        cuisId: cuis.id,
        pointSaleId: pointSale.id,
        branchOfficeId: branchOffice.id,
        reasonEventCode,
        significantEvent,
        emissionType,
        moment: invoiceDate,
      });

      // Si el CUFD se solicitó en esta misma venta, su `startDate` puede quedar
      // unos segundos después del momento calculado (el SIAT lo devuelve al
      // responder). En emisión online se adelanta la factura a ese instante
      // para que CUFD/CUF/evento sean coherentes.
      if (
        emissionType === EMISSION_ONLINE &&
        cufd?.startDate &&
        invoiceDate < new Date(cufd.startDate)
      ) {
        invoiceDate = new Date(cufd.startDate);
      }

      const invoiceDateFormatStr = DateTime.fromJSDate(invoiceDate)
        .setZone('America/La_Paz')
        .toFormat("yyyy-MM-dd'T'HH:mm:ss.SSS");

      if (emissionType === EMISSION_OFFLINE && reasonEventCode && !significantEvent) {
        const reasonEvent = await tx.reasonEvent.findFirst({ where: { classifierCode: reasonEventCode } });
        if (reasonEvent) {
          significantEvent = await this.significantEventService.findOrCreateActiveEvent(
            {
              reasonEventId: reasonEvent.id,
              branchOfficeId: branchOffice.id,
              pointSaleId: pointSale.id,
              sectorDocumentId,
              // El evento arranca con la primera factura emitida (puede ser
              // retroactiva en contingencia) para que el SIAT acepte el paquete.
              nowDate: invoiceDate,
              // No se fija aquí el CUFD: `findOrCreateActiveEvent` elige el que
              // cubre `nowDate` (el SIAT rechaza con 984 si no coincide).
            },
            tx,
          );
        }
      }

      const sectorClassifierCode = Number(sectorDocument.classifierCode) || SECTOR_COMPRA_VENTA;

      // CAFC de contingencia. Laravel: la factura offline 5/6/7 toma el CAFC del
      // evento (`getCAFC`); si el evento nació automáticamente se vincula al
      // CAFC vigente de la sucursal + documento sector.
      const contingency = await this.resolveContingency(
        tx,
        significantEvent,
        reasonEventCode,
        branchOffice.id,
        sectorDocumentId,
      );
      const cafc = contingency?.cafc ?? null;
      if (significantEvent?.id && contingency) {
        const existingLink = await tx.significantEventContingency.findFirst({
          where: { significantEventId: significantEvent.id },
        });
        if (!existingLink) {
          await tx.significantEventContingency.create({
            data: { significantEventId: significantEvent.id, contingencyId: contingency.id },
          });
        }
      }

      let activityId = dto.activity_id;
      if (!activityId && minorSales.length) {
        const detailActivityCode = minorSales[0]?.saleDetails?.[0]?.activityCode;
        if (detailActivityCode) {
          const match = await tx.activity.findFirst({
            where: { caebCode: detailActivityCode, state: 1 },
          });
          activityId = match?.id;
        }
      }
      activityId = activityId ?? (customer as any)._activityId ?? 1;
      const activity = await tx.activity.findUnique({ where: { id: activityId } });
      if (!activity) throw new NotFoundException('Actividad económica no encontrada');

      let typeInvoiceDocument;
      if (dto.type_invoice_document_id) {
        typeInvoiceDocument = await tx.typeInvoiceDocument.findUnique({ where: { id: dto.type_invoice_document_id } });
      }
      if (!typeInvoiceDocument) {
        const targetClassifierCode = String(DOCUMENT_SECTORS_TYPE_INVOICES[sectorClassifierCode] ?? INVOICE_WITH_TAX_CREDIT);
        typeInvoiceDocument = await tx.typeInvoiceDocument.findFirst({ where: { classifierCode: targetClassifierCode, state: 1 } });
      }
      if (!typeInvoiceDocument) {
        typeInvoiceDocument = await tx.typeInvoiceDocument.findFirst({ where: { state: 1 } });
      }
      const typeInvoiceDocumentId = typeInvoiceDocument!.id;
      const typeInvoiceDocCode = typeInvoiceDocument?.classifierCode ?? '1';

      const paymentMethod = await this.resolvePaymentMethod(tx, dto);
      const paymentMethodTypeCode = paymentMethod.code;

      // En la factura 99003 los importes se calculan con las ventas agrupadas.
      const totalToPay = minorSales.length
        ? round2(total - paymentMethod.giftCardAmount)
        : round2(toNum(dto.total_to_pay, total));
      const taxCreditBase = minorSales.length
        ? totalToPay
        : round2(toNum(dto.tax_credit_base_amount, total));
      const iva = round2(taxCreditBase * IVA_RATE);

      let saleNum = 0;
      if (!minorSales.length) {
        saleNum = await this.prisma.nextSaleNum(tx as any, branchOffice.id);
      }
      const invoiceNum = contingency
        ? await this.nextContingencyInvoiceNum(tx, pointSale.id, contingency)
        : await this.prisma.nextInvoiceNum(tx as any, branchOffice.id, pointSale.id);

      const legend =
        (await tx.legend.findFirst({ where: { state: 1, activityId: activity.id }, orderBy: { id: 'desc' } })) ??
        (await tx.legend.findFirst({ where: { state: 1 } }));
      if (!legend) throw new BadRequestException('No existe ninguna leyenda configurada');

      const currencyCode = dto.money === 'Sus' ? '2' : '1';
      const currency = await tx.currency.findFirst({ where: { classifierCode: currencyCode } });

      const cufResult = procesoCuf({
        nit_emisor: branchOffice.nit,
        fecha: invoiceDateFormatStr,
        sucursal: branchOffice.code,
        modalidad: company.modalityCode,
        tipo_emision: emissionType,
        tipo_factura: typeInvoiceDocCode,
        documento_sector: sectorDocument.classifierCode,
        numero_factura_format: padStart(invoiceNum, 10),
        punto_venta: pointSale.pointSaleCode,
        codigoControl: cufd.controlCode,
      });

      const detailRows: Array<{
        detail: SaleDetailDto;
        product: any;
        productsService: any;
        unitMeasure: any;
        productCode: string;
        description: string;
      }> = [];
      const minorDetailDtos: SaleDetailDto[] = minorSales.flatMap((sale) =>
        sale.saleDetails.map((d: any) => ({
          product_id: Number(d.productId) > 0 ? Number(d.productId) : undefined,
          product_code: d.productCode,
          product_name: d.description,
          description: d.description,
          cost_price: Number(d.costPrice),
          selling_price: Number(d.sellingPrice),
          amount: Number(d.amount),
          subtotal: Number(d.subtotal),
          discount: Number(d.discount),
          total: d.total == null ? undefined : Number(d.total),
          products_services_id: Number(d.productsServicesId) || undefined,
          unit_measure_id: Number(d.unitMeasureId) || undefined,
          serial_number: d.serialNumber ?? undefined,
          imei_number: d.imeiNumber ?? undefined,
        })),
      );
      const detailsSource = minorSales.length ? minorDetailDtos : (dto.array_detalle ?? []);
      for (const detail of detailsSource) {
        const product = detail.product_id
          ? await tx.product.findUnique({ where: { id: detail.product_id } })
          : null;
        const productsService =
          (detail.products_services_id
            ? await tx.productsServices.findUnique({ where: { id: detail.products_services_id } })
            : null) ??
          (product?.productsServicesId
            ? await tx.productsServices.findUnique({ where: { id: product.productsServicesId } })
            : null) ??
          (await tx.productsServices.findFirst({ where: { state: 1 } }));
        if (!productsService) throw new NotFoundException('Producto/Servicio no encontrado');

        const unitMeasure =
          (detail.unit_measure_id
            ? await tx.unitMeasure.findUnique({ where: { id: detail.unit_measure_id } })
            : null) ??
          (product?.unitMeasureId
            ? await tx.unitMeasure.findUnique({ where: { id: product.unitMeasureId } })
            : null) ??
          (await tx.unitMeasure.findFirst({ where: { state: 1 } }));
        if (!unitMeasure) throw new NotFoundException('Unidad de medida no encontrada');

        const productCode = detail.product_code ?? product?.code ?? '0';
        const description = detail.description ?? detail.product_name ?? product?.tradename ?? '';
        if (!description) throw new BadRequestException('Detalle sin descripción');

        detailRows.push({ detail, product, productsService, unitMeasure, productCode, description });
      }
      if (detailRows.length === 0) {
        throw new BadRequestException('No se enviaron productos o servicios');
      }

      const warehouse = await this.inventoryService.resolveWarehouseForBranch(tx, branchOffice.id);
      // Las notas de venta menores ya descontaron inventario al registrarse.
      const withdrawInventory = !minorSales.length && Number(dto.inventory ?? 1) === 1;
      const stockDetails = detailRows
        .filter((r) => r.product)
        .map((r) => ({ productId: r.product.id, quantity: toNum(r.detail.amount) }));
      if (withdrawInventory && warehouse && stockDetails.length) {
        await this.inventoryService.validateStockForSale(tx, stockDetails, warehouse.id);
      }

      // #region debug-point D:pre-build-xml
      __dbg('D', 'Datos justo antes de buildFacturaXml', { modalityCode: company.modalityCode, modalityName: MODALITY_NAME_XML[company.modalityCode], sectorClassifierCode, sectorName: DOCUMENT_SECTORS_NAME_XML[sectorClassifierCode], sectorClassifier: sectorDocument.classifierCode, typeInvoiceDocCode: typeInvoiceDocCode, exceptionCodeFinal: exceptionCode, finalCurrencyCode: currencyCode, cufOk: !!cufResult?.cuf, detalle_len: detailRows.length, activityCaeb: activity?.caebCode });
      // #endregion

      const xml = buildFacturaXml(
        company.modalityCode,
        sectorClassifierCode,
        {
          nitEmisor: branchOffice.nit,
          razonSocialEmisor: company.nameCompany,
          municipio: branchOffice.cityTaxes,
          telefono: branchOffice.phone ?? null,
          numeroFactura: invoiceNum,
          cuf: cufResult.cuf,
          cufd: cufd.code,
          codigoSucursal: branchOffice.code,
          direccion: branchOffice.address,
          codigoPuntoVenta: pointSale.pointSaleCode,
          fechaEmision: invoiceDateFormatStr,
          nombreRazonSocial: customer.invoiceName,
          codigoTipoDocumentoIdentidad: identityDocCode,
          numeroDocumento: customer.nit,
          complemento: dto.complement ?? null,
          codigoCliente: customer.code,
          codigoMetodoPago: paymentMethodTypeCode,
          numeroTarjeta: paymentMethod.cardNumber,
          montoTotal: total,
          montoTotalSujetoIva: taxCreditBase,
          codigoMoneda: currencyCode,
          tipoCambio: changeType,
          montoTotalMoneda: total,
          montoGiftCard: paymentMethod.giftCardAmount,
          descuentoAdicional: discount,
          codigoExcepcion: exceptionCode,
          cafc,
          leyenda: legend.legendDescription,
          usuario: 'USUARIO DEMO',
          codigoDocumentoSector: sectorDocument.classifierCode,
        },
        detailRows.map((r) => ({
          actividadEconomica: activity.caebCode,
          codigoProductoSin: r.productsService.productCode,
          codigoProducto: r.productCode,
          descripcion: r.description,
          cantidad: toNum(r.detail.amount),
          unidadMedida: r.unitMeasure.classifierCode,
          precioUnitario: toNum(r.detail.selling_price, r.product?.sellingPrice ?? 0),
          montoDescuento: toNum(r.detail.discount),
          subTotal: toNum(
            r.detail.subtotal,
            toNum(r.detail.amount) * toNum(r.detail.selling_price, r.product?.sellingPrice ?? 0),
          ),
          numeroSerie: r.detail.serial_number ?? null,
          numeroImei: r.detail.imei_number ?? null,
        })),
      );

      let preparado;
      try {
        preparado = await this.siatEmisionClient.prepararArchivo(xml);
      } catch (err) {
        throw new BadRequestException(
          `No se pudo preparar la factura para el SIAT: ${(err as Error).message}`,
        );
      }
      const { archivo, hashArchivo, xmlFirmado } = preparado;

      const isOffline = emissionType === EMISSION_OFFLINE;
      const urlXml = isOffline
        ? `facturas/${branchOffice.code}/offline/fc_${hashArchivo}.xml`
        : `facturas/${branchOffice.code}/en_linea/fc_${hashArchivo}.xml`;

      const xmlFullPath = join(process.cwd(), 'public', urlXml);
      mkdirSync(dirname(xmlFullPath), { recursive: true });
      writeFileSync(xmlFullPath, xmlFirmado, 'utf-8');

      let reception: any = { transaccion: true, codigoRecepcion: null, codigoEstado: 902 };

      if (!isOffline) {
        // La comunicación ya se verificó antes de generar CUF/XML
        // (applyOfflineFailover): si seguimos ONLINE, el SIAT responde.
        reception = await this.siatEmisionClient.recepcionFactura({
          archivo,
          hashArchivo,
          fechaEnvio: invoiceDateFormatStr,
          cufd: cufd.code,
          cuis: cuis.code,
          codigoDocumentoSector: Number(sectorDocument.classifierCode),
          codigoEmision: EMISSION_ONLINE,
          tipoFacturaDocumento: Number(typeInvoiceDocCode),
        });
        if (!reception.transaccion) {
          const errores = (reception.errores as Array<{ descripcion?: string }> | undefined)
            ?.map((e) => e.descripcion)
            .filter(Boolean)
            .join('; ');
          const detalle = [reception.codigoDescripcion, errores].filter(Boolean).join(' — ');
          throw new BadRequestException(
            `La factura fue rechazada por el SIAT` +
              (reception.codigoEstado != null ? ` (código ${reception.codigoEstado})` : '') +
              (detalle ? `: ${detalle}` : ''),
          );
        }
      }

      // En la factura 99003 no se crea una venta nueva: la factura se vincula a
      // las ventas menores existentes (más abajo, en `invoice_sale`).
      let saleId: number | null = null;
      if (!minorSales.length) {
        const sale = await tx.sale.create({
          data: {
            saleNum,
            saleType: dto.sale_type ?? 'FACTURA',
            saleDate,
            subtotal,
            discount,
            total,
            synchronized: isOffline ? SYNC_NO : SYNC_YES,
            state: 1,
            customerId: customer.id,
            branchOfficeId: branchOffice.id,
            userId,
          },
        });
        saleId = sale.id;

        const saleDetails = detailRows.map((r) => ({
          description: r.description,
          amount: toNum(r.detail.amount),
          costPrice: toNum(r.detail.cost_price, r.product?.costPrice ?? 0),
          sellingPrice: toNum(r.detail.selling_price, r.product?.sellingPrice ?? 0),
          subtotal: toNum(r.detail.subtotal),
          discount: toNum(r.detail.discount),
          total: toNum(r.detail.total),
          activityCode: activity.caebCode,
          productCodeSin: r.productsService.productCode,
          productCode: r.productCode,
          unitMeasureClassifierCode: r.unitMeasure.classifierCode,
          serialNumber: r.detail.serial_number ?? null,
          imeiNumber: r.detail.imei_number ?? null,
          state: 1,
          saleId: sale.id,
          productId: r.product?.id ?? 0,
          productsServicesId: r.productsService.id,
          unitMeasureId: r.unitMeasure.id,
        }));
        await tx.saleDetail.createMany({ data: saleDetails });

        if (withdrawInventory && warehouse && stockDetails.length) {
          await this.inventoryService.withdrawForSale(tx, {
            warehouseId: warehouse.id,
            saleId: sale.id,
            reference: `VENTA #${saleNum}`,
            userId,
            details: stockDetails,
          });
        }
      }

      const invoice = await tx.invoice.create({
        data: {
          invoiceNum,
          invoiceNumFormat: padStart(invoiceNum, 10),
          invoiceDate,
          invoiceDateFormat: invoiceDate,
          activityNum: activity.caebCode,
          codeCustomer: String(customer.code),
          nitCustomer: customer.nit,
          customerName: customer.invoiceName,
          customerComplement: dto.complement ?? null,
          identityDocumentTypeCode: identityDocCode,
          typeInvoiceDocumentCode: typeInvoiceDocCode,
          sectorDocumentCode: sectorDocument.classifierCode,
          paymentMethodTypeCode,
          branchOfficeCode: String(branchOffice.code),
          pointSaleCode: String(pointSale.pointSaleCode),
          currencyCode,
          changeType,
          amountNotSubjectIva: 0,
          exemptOperation: 0,
          ceroRateSale: 0,
          subtotal,
          discount,
          total,
          giftCardAmount: paymentMethod.giftCardAmount,
          totalToPay,
          taxCreditBaseAmount: taxCreditBase,
          iva,
          controlCode: cufd.controlCode,
          address: cufd.address,
          legendDescription: legend.legendDescription,
          cardNumber: paymentMethod.cardNumber,
          receptionCode: isOffline ? null : reception.codigoRecepcion,
          emissionType,
          synchronizedSiat: isOffline ? SYNC_NO : SYNC_YES,
          exceptionCode,
          cafc,
          contingency: cafc ? CONTINGENCY : NO_CONTINGENCY,
          reasonEventCode: reasonEventCode || null,
          cuis: cuis.code,
          cufd: significantEvent?.cufd || cufd.code,
          cuf: cufResult.cuf,
          transaction: !isOffline,
          urlXml,
          state: INVOICE_STATE_VALID,
          userId,
          customerId: customer.id,
          activityId: activity.id,
          identityDocumentTypeId: identityDocTypeId,
          typeInvoiceDocumentId,
          branchOfficeId: branchOffice.id,
          pointSaleId: pointSale.id,
          sectorDocumentId,
          paymentMethodTypeId: paymentMethod.id,
          currencyId: currency?.id ?? null,
        },
      });

      const invoiceDetails = detailRows.map((r) => ({
        description: r.description,
        amount: toNum(r.detail.amount),
        costPrice: toNum(r.detail.cost_price, r.product?.costPrice ?? 0),
        sellingPrice: toNum(r.detail.selling_price, r.product?.sellingPrice ?? 0),
        subtotal: toNum(r.detail.subtotal),
        discount: toNum(r.detail.discount),
        total: toNum(r.detail.total),
        activityCode: activity.caebCode,
        productCodeSin: r.productsService.productCode,
        productCode: r.productCode,
        unitMeasureClassifierCode: r.unitMeasure.classifierCode,
        serialNumber: r.detail.serial_number ?? null,
        imeiNumber: r.detail.imei_number ?? null,
        state: 1,
        invoiceId: invoice.id,
        productId: r.product?.id ?? 0,
        productsServicesId: r.productsService.id,
        unitMeasureId: r.unitMeasure.id,
      }));
      await tx.invoiceDetail.createMany({ data: invoiceDetails });

      if (minorSales.length) {
        // La factura 99003 agrupa las ventas menores: cada una queda vinculada
        // y marcada como facturada para no volver a incluirse.
        await tx.invoiceSale.createMany({
          data: minorSaleIds.map((saleId) => ({ invoiceId: invoice.id, saleId })),
        });
        await tx.sale.updateMany({
          where: { id: { in: minorSaleIds } },
          data: { synchronized: SYNC_YES },
        });
      } else {
        await tx.invoiceSale.create({
          data: { invoiceId: invoice.id, saleId: saleId as number },
        });
      }

      if (isOffline && significantEvent) {
        await tx.significantEventInvoice.upsert({
          where: {
            significantEventId_invoiceId: {
              significantEventId: significantEvent.id,
              invoiceId: invoice.id,
            },
          },
          update: {},
          create: {
            significantEventId: significantEvent.id,
            invoiceId: invoice.id,
          },
        });
      }

      return { invoice, invoice_result: reception };
    }, TX_OPTS);

    // Disparar envío de correo en segundo plano (asíncrono, no bloqueante)
    if (this.mailService) {
      this.sendInvoiceEmailBackground(result.invoice.id, dto.email_customer).catch((err) => {
        this.logger.warn(`Error al enviar factura por email en background: ${err?.message}`);
      });
    }

    return result;
  }

  async storeNote(dto: SaleStoreDto, context: SaleContext = {}) {
    await this.siatExpiration.runAll();

    const total = round2(toNum(dto.total));
    if (!(total > 0)) throw new BadRequestException('Total debe ser Mayor a 0.00');

    return this.prisma.$transaction(async (tx) => {
      const userId = await this.resolveActor(tx, context.userId);
      const branchOffice = await this.resolveBranchOffice(tx, context, dto.branch_office_id);

      const nit = (dto.nit_customer ?? '').trim();
      const name = (dto.name_customer ?? '').trim();
      const defaultCityId = (await tx.city.findFirst())?.id ?? 1;

      let customer: any;
      if (dto.customer_id) {
        customer = await tx.customer.findUnique({ where: { id: dto.customer_id } });
      } else if (nit) {
        customer = await tx.customer.findFirst({ where: { nit } });
      }
      if (!customer) {
        customer = await tx.customer.findFirst({
          where: { nit: nit || 'CONSUMIDOR FINAL' },
        });
        if (!customer) {
          const maxCode = (await tx.customer.aggregate({ _max: { code: true } }))._max.code ?? 0;
          customer = await tx.customer.create({
            data: {
              code: maxCode + 1,
              nit: nit || 'CONSUMIDOR FINAL',
              invoiceName: name || nit || 'CONSUMIDOR FINAL',
              name: name || null,
              cityId: defaultCityId,
              synchronized: SYNC_NO,
              state: 1,
            },
          });
        } else if (name) {
          customer.invoiceName = name;
        }
      }

      const saleNum = await this.prisma.nextSaleNum(tx as any, branchOffice.id);

      const subtotal = round2(toNum(dto.subtotal, total));
      const discount = round2(toNum(dto.discount));
      const saleDate = dto.sale_date ? new Date(dto.sale_date) : DateTime.now().toJSDate();
      const paymentMethod = await this.resolvePaymentMethod(tx, dto);
      const paymentMethodTypeCode = paymentMethod.code;

      const detailRows: Array<{
        detail: SaleDetailDto;
        product: any;
        productsService: any;
        unitMeasure: any;
        productCode: string;
        description: string;
      }> = [];
      for (const detail of dto.array_detalle ?? []) {
        const product = detail.product_id
          ? await tx.product.findUnique({ where: { id: detail.product_id } })
          : null;
        const productsService =
          (detail.products_services_id
            ? await tx.productsServices.findUnique({ where: { id: detail.products_services_id } })
            : null) ??
          (product?.productsServicesId
            ? await tx.productsServices.findUnique({ where: { id: product.productsServicesId } })
            : null) ??
          (await tx.productsServices.findFirst({ where: { state: 1 } }));
        const unitMeasure =
          (detail.unit_measure_id
            ? await tx.unitMeasure.findUnique({ where: { id: detail.unit_measure_id } })
            : null) ??
          (product?.unitMeasureId
            ? await tx.unitMeasure.findUnique({ where: { id: product.unitMeasureId } })
            : null) ??
          (await tx.unitMeasure.findFirst({ where: { state: 1 } }));

        const productCode = detail.product_code ?? product?.code ?? '0';
        const description = detail.description ?? detail.product_name ?? product?.tradename ?? '';
        if (!description) throw new BadRequestException('Detalle sin descripción');

        detailRows.push({ detail, product, productsService, unitMeasure, productCode, description });
      }
      if (detailRows.length === 0) {
        throw new BadRequestException('No se enviaron productos o servicios');
      }

      const activity = (await tx.activity.findFirst({ where: { state: 1 } })) ?? {
        caebCode: '0',
      };

      const sale = await tx.sale.create({
        data: {
          saleNum,
          saleType: 'NOTA VENTA',
          saleDate,
          subtotal,
          discount,
          total,
          synchronized: SYNC_NO,
          state: 1,
          customerId: customer.id,
          branchOfficeId: branchOffice.id,
          userId,
        },
      });

      const saleDetails = detailRows.map((r) => ({
        description: r.description,
        amount: toNum(r.detail.amount),
        costPrice: toNum(r.detail.cost_price, r.product?.costPrice ?? 0),
        sellingPrice: toNum(r.detail.selling_price, r.product?.sellingPrice ?? 0),
        subtotal: toNum(r.detail.subtotal),
        discount: toNum(r.detail.discount),
        total: toNum(r.detail.total),
        activityCode: activity.caebCode ?? '0',
        productCodeSin: r.productsService?.productCode ?? '0',
        productCode: r.productCode,
        unitMeasureClassifierCode: r.unitMeasure?.classifierCode ?? '1',
        serialNumber: r.detail.serial_number ?? null,
        imeiNumber: r.detail.imei_number ?? null,
        state: 1,
        saleId: sale.id,
        productId: r.product?.id ?? 0,
        productsServicesId: r.productsService?.id ?? 1,
        unitMeasureId: r.unitMeasure?.id ?? 1,
      }));
      await tx.saleDetail.createMany({ data: saleDetails });

      const warehouse = await this.inventoryService.resolveWarehouseForBranch(tx, branchOffice.id);
      const withdrawInventory = Number(dto.inventory ?? 1) === 1;
      const stockDetails = detailRows
        .filter((r) => r.product)
        .map((r) => ({ productId: r.product.id, quantity: toNum(r.detail.amount) }));
      if (withdrawInventory && warehouse && stockDetails.length) {
        await this.inventoryService.validateStockForSale(tx, stockDetails, warehouse.id);
        await this.inventoryService.withdrawForSale(tx, {
          warehouseId: warehouse.id,
          saleId: sale.id,
          reference: `NOTA VENTA #${saleNum}`,
          userId,
          details: stockDetails,
        });
      }

      return {
        sale,
        payment_method_type_code: paymentMethodTypeCode,
        message: 'Nota de venta registrada correctamente',
      };
    }, TX_OPTS);
  }

  /**
   * Anula una factura ante el SIAT y en la base de datos local.
   * Port de `SaleController::disable_invoice` y `EmisionSiatTrait::anulacionFactura`.
   */
  async anularFactura(dto: AnularFacturaDto, userId?: number) {
    const invoiceId = dto.invoice_id ?? dto.invoiceId;
    const reasonCancellationId = dto.reason_cancellation_id ?? dto.reasonCancellationId;

    if (!invoiceId) {
      throw new BadRequestException('El id de la factura es requerido.');
    }
    if (!reasonCancellationId) {
      throw new BadRequestException('El motivo de anulación es requerido.');
    }

    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: true,
        branchOffice: { include: { company: true } },
        pointSale: true,
        invoiceSales: { include: { sale: true } },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Factura #${invoiceId} no encontrada.`);
    }

    if (invoice.state === INVOICE_STATE_ANULADA) {
      throw new BadRequestException('La factura ya se encuentra anulada.');
    }

    if (!invoice.cuf) {
      throw new BadRequestException('La factura no tiene un CUF asociado para anular.');
    }

    const reason = await this.prisma.reasonCancellation.findUnique({
      where: { id: reasonCancellationId },
    });

    if (!reason) {
      throw new NotFoundException('Motivo de anulación no encontrado.');
    }

    // Actor resuelto antes de hablar con el SIAT: si después fallara la
    // transacción local, la factura quedaría anulada en el SIAT sin registro.
    const actorId = await this.resolveActor(this.prisma, userId);

    // 1. Obtener CUIS activo
    const cuis = await this.prisma.cuis.findFirst({
      where: {
        pointSaleId: invoice.pointSaleId,
        branchOfficeId: invoice.branchOfficeId,
        state: 1,
      },
      orderBy: { id: 'desc' },
    });

    if (!cuis) {
      throw new BadRequestException('No hay un CUIS activo para el punto de venta de la factura.');
    }

    // 2. Obtener CUFD activo actual para el punto de venta
    let cufd = await this.prisma.cufd.findFirst({
      where: {
        pointSaleId: invoice.pointSaleId,
        branchOfficeId: invoice.branchOfficeId,
        state: 1,
      },
      orderBy: { id: 'desc' },
    });

    if (!cufd) {
      cufd = await this.siatService.solicitarCufd({
        cuisId: cuis.id,
        pointSaleId: invoice.pointSaleId,
        branchOfficeId: invoice.branchOfficeId,
      });
    }

    // 3. Invocar SIAT para anulación
    const sectorCode = invoice.sectorDocumentCode ? Number(invoice.sectorDocumentCode) : 1;
    const typeInvoiceDocCode = invoice.typeInvoiceDocumentCode ? Number(invoice.typeInvoiceDocumentCode) : 1;
    const pointSaleCode = invoice.pointSaleCode != null ? Number(invoice.pointSaleCode) : Number(invoice.pointSale?.pointSaleCode ?? 0);
    const branchOfficeCode = invoice.branchOfficeCode != null ? Number(invoice.branchOfficeCode) : Number(invoice.branchOffice?.code ?? 0);

    const siatResult = await this.siatEmisionClient.anulacionFactura({
      cuf: invoice.cuf,
      codigoMotivo: Number(reason.classifierCode),
      codigoDocumentoSector: sectorCode,
      tipoFacturaDocumento: typeInvoiceDocCode,
      codigoEmision: 1, // ONLINE
      cufd: cufd.code,
      cuis: cuis.code,
      codigoPuntoVenta: pointSaleCode,
      codigoSucursal: branchOfficeCode,
    });

    if (!siatResult.transaccion || (siatResult.codigoEstado && siatResult.codigoEstado === 906)) {
      const msgs = Array.isArray(siatResult.errores)
        ? (siatResult.errores as any[]).map((e) => e?.descripcion ?? JSON.stringify(e)).join('; ')
        : '';
      const detalle = msgs || siatResult.codigoDescripcion || 'Rechazo del SIAT';
      throw new BadRequestException(`No se pudo anular la factura en el SIAT: ${detalle}`);
    }

    // 4. Actualizar base de datos en transacción
    await this.prisma.$transaction(async (tx) => {
      // Marcar factura como anulada
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          state: INVOICE_STATE_ANULADA,
          reasonCancellationCode: reason.classifierCode,
        },
      });

      // Anular venta asociada y revertir inventario
      for (const invSale of invoice.invoiceSales) {
        if (invSale.sale) {
          await tx.sale.update({
            where: { id: invSale.saleId },
            data: { state: 0 },
          });

          // Reversar salidas de inventario asociadas
          await this.inventoryService.annulSaleExit(tx, invSale.saleId, actorId);
        }
      }
    });

    // 5. Envío de notificación de anulación por correo en segundo plano
    if (this.mailService && invoice.customer?.email) {
      const companyName =
        (invoice.branchOffice as any)?.company?.nameCompany ??
        (invoice.branchOffice as any)?.company?.name ??
        'Sistema de Facturación';

      this.mailService
        .sendCancellationEmail({
          to: invoice.customer.email,
          customerName: invoice.customerName,
          invoiceNum: invoice.invoiceNum,
          total: Number(invoice.total),
          cuf: invoice.cuf,
          reasonDescription: reason.description,
          companyName,
        })
        .catch((err) => {
          this.logger.warn(`Error enviando notificación de anulación por email: ${err?.message}`);
        });
    }

    return {
      success: true,
      message: 'Factura anulada correctamente.',
      siat: siatResult,
    };
  }

  /**
   * Envía la factura emitida en PDF y XML firmado al cliente en segundo plano.
   * No bloquea la respuesta HTTP ni interrumpe la transacción si falla.
   */
  async sendInvoiceEmailBackground(
    invoiceId: number,
    overrideEmail?: string | null,
  ): Promise<void> {
    if (!this.mailService) return;

    try {
      const invoice = await this.prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          branchOffice: { include: { company: true } },
          customer: true,
        },
      });
      if (!invoice) return;

      const recipient = (overrideEmail ?? invoice.customer?.email ?? '').trim();
      if (!recipient || !recipient.includes('@')) {
        return;
      }

      const companyName =
        invoice.branchOffice?.company?.nameCompany ??
        invoice.branchOffice?.company?.name ??
        'Sistema de Facturación';

      // 1. Obtener XML si existe en disco
      let xmlContent: Buffer | undefined;
      if (invoice.urlXml) {
        const xmlFullPath = join(process.cwd(), 'public', invoice.urlXml);
        if (existsSync(xmlFullPath)) {
          try {
            xmlContent = readFileSync(xmlFullPath);
          } catch (err: any) {
            this.logger.warn(`No se pudo leer el archivo XML en ${xmlFullPath}: ${err.message}`);
          }
        }
      }

      // 2. Generar PDF si FacturasService está disponible
      let pdfBuffer: Buffer | undefined;
      if (this.facturasService) {
        try {
          pdfBuffer = await this.facturasService.generarPdf(invoice.id, 'carta');
        } catch (err: any) {
          this.logger.warn(`No se pudo generar el PDF de la factura ${invoice.id}: ${err.message}`);
        }
      }

      await this.mailService.sendInvoiceEmail({
        to: recipient,
        customerName: invoice.customerName,
        invoiceNum: invoice.invoiceNum,
        total: Number(invoice.total),
        cuf: invoice.cuf ?? '',
        companyName,
        pdfBuffer,
        xmlContent,
        pdfFilename: `Factura-${invoice.invoiceNum}.pdf`,
        xmlFilename: `Factura-${invoice.invoiceNum}.xml`,
      });
    } catch (err: any) {
      this.logger.error(`Error inesperado al enviar email para factura ${invoiceId}: ${err.message}`);
    }
  }

  /**
   * Reenvío manual o envío bajo demanda de factura por correo electrónico.
   */
  async sendInvoiceEmailManual(invoiceId: number, email?: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: true,
        branchOffice: { include: { company: true } },
      },
    });
    if (!invoice) throw new NotFoundException(`Factura #${invoiceId} no encontrada.`);

    const recipient = (email ?? invoice.customer?.email ?? '').trim();
    if (!recipient || !recipient.includes('@')) {
      throw new BadRequestException('El cliente no tiene un correo válido registrado ni se proporcionó uno.');
    }

    await this.sendInvoiceEmailBackground(invoice.id, recipient);
    return {
      success: true,
      message: `Factura enviada a ${recipient}`,
    };
  }
}
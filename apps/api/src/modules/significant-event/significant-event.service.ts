import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SiatEmisionClient } from '../siat/siat-emision.client';
import {
  EMISSION_OFFLINE, EMISSION_ONLINE, NO_CONTINGENCY, INVOICE_STATE_VALID, SYNC_NO, SYNC_YES,
  SECTOR_COMPRA_VENTA, DOCUMENT_SECTORS_TYPE_INVOICES,
} from '../../common/siat.constants';

@Injectable()
export class SignificantEventService {
  private readonly logger = new Logger(SignificantEventService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly siatEmision: SiatEmisionClient,
  ) {}

  async findAll() {
    return this.prisma.significantEvent.findMany({
      include: {
        reasonEvent: true,
        contingencies: { include: { contingency: true } },
        invoices: { include: { invoice: true } },
        packageReceptions: { include: { validations: true } },
      },
      orderBy: { id: 'desc' },
    });
  }

  async findById(id: number) {
    const event = await this.prisma.significantEvent.findUnique({
      where: { id },
      include: {
        reasonEvent: true,
        contingencies: { include: { contingency: true } },
        invoices: { include: { invoice: true } },
        packageReceptions: { include: { validations: true } },
      },
    });
    if (!event) throw new NotFoundException('Evento significativo no encontrado');
    return event;
  }

  async findEnabled() {
    return this.prisma.significantEvent.findMany({
      where: { state: 1 },
      include: {
        reasonEvent: true,
        contingencies: { include: { contingency: true } },
        invoices: { include: { invoice: true } },
        packageReceptions: { include: { validations: true } },
      },
      orderBy: { id: 'asc' },
    });
  }

  /**
   * Versión paginada de `findEnabled`.
   *
   * Se expone en un endpoint separado (`get_list_enabled_paginated`) porque
   * `get_list_enabled` sigue devolviendo un array para los catálogos de venta.
   */
  async findEnabledPaginated(opts: { page?: number; pageSize?: number } = {}) {
    const rawSize = Number(opts.pageSize);
    const pageSize =
      Number.isFinite(rawSize) && rawSize > 0 ? Math.min(Math.floor(rawSize), 500) : 20;
    const rawPage = Number(opts.page);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
    const where = { state: 1 };

    const [items, total] = await Promise.all([
      this.prisma.significantEvent.findMany({
        where,
        include: {
          reasonEvent: true,
          contingencies: { include: { contingency: true } },
          invoices: { include: { invoice: true } },
          packageReceptions: { include: { validations: true } },
        },
        orderBy: { id: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.significantEvent.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async getCufdsByDateRange(query: {
    startDate?: string;
    endDate?: string;
    pointSaleId?: number;
    branchOfficeId?: number;
  }) {
    const { startDate, endDate, pointSaleId, branchOfficeId } = query;

    const where: Prisma.CufdWhereInput = {
      state: 1,
    };

    if (pointSaleId !== undefined) {
      where.pointSaleId = pointSaleId;
    }
    if (branchOfficeId !== undefined) {
      where.branchOfficeId = branchOfficeId;
    }

    if (startDate) {
      const start = new Date(startDate);
      where.startDate = { lte: start };
      where.effectiveDate = { gte: start };
    }

    const cufds = await this.prisma.cufd.findMany({
      where,
      orderBy: { id: 'desc' },
      take: 20,
    });

    if (cufds.length === 0 && (pointSaleId !== undefined || branchOfficeId !== undefined)) {
      return this.prisma.cufd.findMany({
        where: {
          state: 1,
          ...(pointSaleId !== undefined && { pointSaleId }),
          ...(branchOfficeId !== undefined && { branchOfficeId }),
        },
        orderBy: { id: 'desc' },
        take: 10,
      });
    }

    return cufds;
  }

  async create(dto: CreateSignificantEventDto) {
    const { reasonEventId, startDate, endDate, cufdEvent, cufdId, cufdEventId, branchOfficeId, pointSaleId, sectorDocumentId, contingencyId } = dto;

    if (!reasonEventId) throw new BadRequestException('reasonEventId es requerido');
    if (!startDate || !endDate) throw new BadRequestException('startDate y endDate son requeridos');

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (start >= end) throw new BadRequestException('endDate debe ser posterior a startDate');

    const reasonEvent = await this.prisma.reasonEvent.findUnique({ where: { id: reasonEventId } });
    if (!reasonEvent) throw new BadRequestException('reasonEventId no existe');

    const branchOffice = await this.prisma.branchOffice.findUnique({ where: { id: branchOfficeId } });
    if (!branchOffice) throw new BadRequestException('branchOfficeId no existe');

    const pointSale = await this.prisma.pointSale.findFirst({
      where: { id: pointSaleId, branchOfficeId },
    }) || await this.prisma.pointSale.findFirst({
      where: { branchOfficeId, state: 1 },
    });
    if (!pointSale) throw new BadRequestException('Punto de venta no encontrado');

    if (contingencyId) {
      const contingency = await this.prisma.contingency.findUnique({ where: { id: contingencyId } });
      if (!contingency) throw new BadRequestException('contingencyId no existe');
    }

    // Validación de CUFD por fechas (siguiendo lógica SIAT / Laravel)
    let selectedCufd: any = null;
    const targetCufdId = cufdEventId || cufdId;
    if (targetCufdId) {
      selectedCufd = await this.prisma.cufd.findUnique({ where: { id: targetCufdId } });
    } else if (cufdEvent) {
      selectedCufd = await this.prisma.cufd.findFirst({ where: { code: cufdEvent } });
    }

    if (selectedCufd) {
      const cufdStart = new Date(selectedCufd.startDate);
      const cufdEnd = new Date(selectedCufd.effectiveDate);
      if (cufdStart > start) {
        throw new BadRequestException('Fecha Inicio debe ser superior o igual a la Fecha del Cufd');
      }
      if (end > cufdEnd) {
        throw new BadRequestException('Fecha Fin debe ser inferior o igual a la Fecha Fin del Cufd');
      }
    }

    const resolvedCufdEvent = selectedCufd ? selectedCufd.code : (cufdEvent ?? null);
    const resolvedCufdEventId = selectedCufd ? selectedCufd.id : (targetCufdId ?? null);

    const maxNumberResult = await this.prisma.significantEvent.findMany({
      where: { pointSaleId: pointSale.id },
      orderBy: { number: 'desc' },
      take: 1,
    });
    const maxNumber = maxNumberResult.length > 0 ? parseInt(maxNumberResult[0].number, 10) : 0;

    const significantEvent = await this.prisma.significantEvent.create({
      data: {
        number: String(maxNumber + 1),
        code: null,
        startDate: start,
        endDate: end,
        transaction: false,
        transactionReceipt: null,
        transactionValidation: null,
        cufdEvent: resolvedCufdEvent,
        cufd: null,
        reasonEventCode: reasonEvent.classifierCode,
        branchOfficeCode: String(branchOffice.code),
        pointSaleCode: String(pointSale.pointSaleCode),
        reasonEventId,
        cufdEventId: resolvedCufdEventId,
        branchOfficeId,
        pointSaleId: pointSale.id,
        sectorDocumentId: sectorDocumentId ?? null,
      },
    });

    if (contingencyId) {
      await this.prisma.significantEventContingency.create({
        data: {
          significantEventId: significantEvent.id,
          contingencyId,
        },
      });
    }

    return significantEvent;
  }

  async update(id: number, dto: UpdateSignificantEventDto) {
    const event = await this.findById(id);
    const { startDate, endDate, cufdEvent, cufdId, cufdEventId, sectorDocumentId } = dto;

    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (start >= end) throw new BadRequestException('endDate debe ser posterior a startDate');
    }

    let resolvedCufdEvent = cufdEvent;
    let resolvedCufdEventId = cufdEventId || cufdId;
    if (resolvedCufdEventId) {
      const cufd = await this.prisma.cufd.findUnique({ where: { id: resolvedCufdEventId } });
      if (cufd) {
        resolvedCufdEvent = cufd.code;
      }
    }

    const updated = await this.prisma.significantEvent.update({
      where: { id },
      data: {
        ...(startDate && { startDate: new Date(startDate) }),
        ...(endDate && { endDate: new Date(endDate) }),
        ...(resolvedCufdEvent !== undefined && { cufdEvent: resolvedCufdEvent }),
        ...(resolvedCufdEventId !== undefined && { cufdEventId: resolvedCufdEventId }),
        ...(sectorDocumentId !== undefined && { sectorDocumentId }),
      },
    });

    return updated;
  }

  async remove(id: number) {
    const event = await this.findById(id);
    await this.prisma.significantEvent.update({
      where: { id },
      data: { state: 0 },
    });
    return event;
  }

  async getActiveEvent(pointSaleId?: number) {
    const where: any = { state: 1, code: null, };
    if (pointSaleId) where.pointSaleId = pointSaleId;

    const event = await this.prisma.significantEvent.findFirst({
      where,
      include: {
        reasonEvent: true,
        contingencies: { include: { contingency: true } },
      },
      orderBy: { id: 'desc' },
    });
    return event ?? null;
  }

  async findOrCreateActiveEvent(
    dto: {
      reasonEventId: number;
      branchOfficeId: number;
      pointSaleId: number;
      sectorDocumentId?: number;
      nowDate?: Date;
      cufdEvent?: string;
    },
    // La venta corre en una transacción Serializable: crear el evento con el
    // cliente raíz lo dejaría fuera del snapshot y la FK fallaría.
    tx?: Prisma.TransactionClient,
  ) {
    const { reasonEventId, branchOfficeId, pointSaleId, sectorDocumentId, nowDate, cufdEvent } = dto;
    const db = tx ?? this.prisma;

    const existing = await db.significantEvent.findFirst({
      where: { state: 1, code:null, pointSaleId, reasonEventId },
      include: { reasonEvent: true },
    });
    if (existing) return existing;

    const reasonEvent = await db.reasonEvent.findUnique({ where: { id: reasonEventId } });
    if (!reasonEvent) throw new BadRequestException('reasonEventId no existe');

    const branchOffice = await db.branchOffice.findUnique({ where: { id: branchOfficeId } });
    if (!branchOffice) throw new BadRequestException('branchOfficeId no existe');

    const pointSale = await db.pointSale.findUnique({ where: { id: pointSaleId } });
    if (!pointSale) throw new BadRequestException('pointSaleId no existe');

    const maxNumberResult = await db.significantEvent.findMany({
      where: { pointSaleId },
      orderBy: { number: 'desc' },
      take: 1,
    });
    const maxNumber = maxNumberResult.length > 0 ? parseInt(maxNumberResult[0].number, 10) : 0;

    const now = new Date();
    const eventMoment = nowDate ?? now;

    // El SIAT valida que el evento caiga dentro de la vigencia del CUFD con el
    // que se registra (Laravel: `getCufdByStartDate` -> start_date <= inicio &&
    // effective_date >= inicio). Sin esto devuelve el error 984.
    let eventCufd = cufdEvent ?? null;
    let eventCufdId: number | null = null;
    if (!eventCufd) {
      const covering = await db.cufd.findFirst({
        where: {
          branchOfficeId,
          pointSaleId,
          state: 1,
          startDate: { lte: eventMoment },
          effectiveDate: { gte: eventMoment },
        },
        orderBy: { id: 'desc' },
      });
      if (!covering) {
        throw new BadRequestException(
          'No hay un CUFD vigente para la fecha del evento. Solicite un nuevo CUFD al SIAT.',
        );
      }
      eventCufd = covering.code;
      eventCufdId = covering.id;
    } else {
      // Laravel guarda también `cufd_event_id`; sirve para cerrar el evento
      // cuando ese CUFD caduca (SiatExpirationService).
      const knownCufd = await db.cufd.findFirst({ where: { code: eventCufd } });
      eventCufdId = knownCufd?.id ?? null;
    }

    return db.significantEvent.create({
      data: {
        number: String(maxNumber + 1),
        code: null,
        startDate: eventMoment,
        endDate: null,
        transaction: false,
        transactionReceipt: null,
        transactionValidation: null,
        cufdEvent: eventCufd,
        cufdEventId: eventCufdId,
        cufd: null,
        reasonEventCode: reasonEvent.classifierCode,
        branchOfficeCode: String(branchOffice.code),
        pointSaleCode: String(pointSale.pointSaleCode),
        reasonEventId,
        branchOfficeId,
        pointSaleId,
        sectorDocumentId: sectorDocumentId ?? null,
      },
      include: { reasonEvent: true },
    });
  }

  async getReasonEvents() {
    return this.prisma.reasonEvent.findMany({
      where: { 
        state: 1,
        classifierCode: {in: ['5', '6', '7']}, 
      },
      orderBy: { id: 'asc' },
    });
  }

  async getContingencies() {
    return this.prisma.contingency.findMany({
      where: { state: 1 },
      orderBy: { id: 'asc' },
    });
  }

  async getAvailableInvoices() {
    return this.prisma.invoice.findMany({
      where: { state: 'V' },
      orderBy: { id: 'desc' },
      take: 500,
    });
  }

  async linkInvoices(id: number, invoiceIds: number[]) {
    const event = await this.findById(id);
    if (!invoiceIds || invoiceIds.length === 0) {
      throw new BadRequestException('invoiceIds es requerido');
    }

    const existingInvoices = await this.prisma.invoice.findMany({
      where: { id: { in: invoiceIds } },
    });
    if (existingInvoices.length !== invoiceIds.length) {
      throw new BadRequestException('Una o más facturas no existen');
    }

    const results = await this.prisma.$transaction(
      invoiceIds.map((invoiceId) =>
        this.prisma.significantEventInvoice.upsert({
          where: { significantEventId_invoiceId: { significantEventId: id, invoiceId } },
          update: {},
          create: { significantEventId: id, invoiceId },
        }),
      ),
    );

    return { linked: results.length };
  }

  async unlinkInvoices(id: number, invoiceIds: number[]) {
    const event = await this.findById(id);
    if (!invoiceIds || invoiceIds.length === 0) {
      throw new BadRequestException('invoiceIds es requerido');
    }

    await this.prisma.significantEventInvoice.deleteMany({
      where: {
        significantEventId: id,
        invoiceId: { in: invoiceIds },
      },
    });

    return { unlinked: invoiceIds.length };
  }

  /**
   * CAFC vigente vinculado al evento significativo (Laravel:
   * `EmisionSiatTrait::getCAFC()` -> `significant_event->contingency` state=1).
   */
  private async resolveCafcForEvent(significantEventId: number): Promise<string | null> {
    const link = await this.prisma.significantEventContingency.findFirst({
      where: { significantEventId, contingency: { state: 1 } },
      include: { contingency: true },
      orderBy: { id: 'desc' },
    });
    return link?.contingency?.cafc ?? null;
  }

  /**
   * Lee el XML firmado de la factura desde `public/`. Si no se puede leer se
   * aborta el envío: mandar un XML vacío al SIAT invalida el paquete completo.
   */
  private readInvoiceXml(urlXml: string, invoiceLabel: string | number): string {
    try {
      const { readFileSync } = require('fs');
      const { join } = require('path');
      return readFileSync(join(process.cwd(), 'public', urlXml), 'utf-8');
    } catch (err) {
      this.logger.error(`No se pudo leer el XML de la factura ${invoiceLabel}: ${err}`);
      throw new BadRequestException(`No se pudo leer el XML de la factura ${invoiceLabel}`);
    }
  }

  async sendInvoiceSignificantEvent(id: number) {
    const event = await this.findById(id);
    const { reasonEventCode, branchOfficeCode, pointSaleCode, code: eventCode } = event;
    // CAFC del evento: SIAT lo exige para validar el paquete de facturas offline.
    const cafc = await this.resolveCafcForEvent(id);

    const cuisRec = await this.prisma.cuis.findFirst({
      where: { state: 1, branchOfficeId: event.branchOfficeId, pointSaleId: event.pointSaleId },
    });

    const currentCufdRec = await this.prisma.cufd.findFirst({
      where: { state: 1, branchOfficeId: event.branchOfficeId, pointSaleId: event.pointSaleId },
      orderBy: { id: 'desc' },
    });

    // 1. Registrar evento significativo si no está registrado
    if (!event.transaction || !eventCode) {
      const lastInvoiceLink = await this.prisma.significantEventInvoice.findFirst({
        where: { significantEventId: id },
        orderBy: { invoiceId: 'desc' },
      });
      if (!lastInvoiceLink) {
        throw new BadRequestException('No hay facturas vinculadas al evento');
      }

      const lastInvoice = await this.prisma.invoice.findUnique({ where: { id: lastInvoiceLink.invoiceId } });
      if (!lastInvoice) throw new BadRequestException('Factura no encontrada');

      // Laravel cierra el evento con la fecha de la última factura + 1 segundo
      // antes de registrarlo en el SIAT (`sendEventoSignificativosFCV`).
      if (!event.endDate) {
        const endDate = new Date(new Date(lastInvoice.invoiceDate).getTime() + 1000);
        await this.prisma.significantEvent.update({ where: { id }, data: { endDate } });
        event.endDate = endDate;
      }

      const motivoEvento = Number(reasonEventCode) || 1;

      const fmtSiatDate = (d: Date) => {
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.461`;
      };

      const fechaInicio = event.startDate instanceof Date ? fmtSiatDate(event.startDate) : fmtSiatDate(new Date(event.startDate));
      const eventEnd = event.endDate instanceof Date ? event.endDate : event.endDate ? new Date(event.endDate) : new Date();
      const fechaFin = fmtSiatDate(eventEnd);

      this.logger.debug(
        `Evento #${event.number}: inicio ${fechaInicio}, fin ${fechaFin}, motivo ${motivoEvento}`,
      );

      if (!currentCufdRec?.code) {
        throw new BadRequestException('Cufd caducado. Solicitar nuevo CUFD');
      }
      // Laravel envía el CUFD vigente aunque coincida con el usado al crear el
      // evento (la comprobación quedó comentada en sendEventoSignificativosFCV).
      if (currentCufdRec.code === event.cufdEvent) {
        this.logger.warn(
          `El CUFD del evento #${event.number} coincide con el CUFD vigente; se envía igual.`,
        );
      }

      const reasonEvent = await this.prisma.reasonEvent.findFirst({
        where: { classifierCode: String(motivoEvento) },
      });

      const result = await this.siatEmision.registroEventoSignificativo({
        codigoMotivoEvento: motivoEvento,
        cuis: cuisRec?.code ?? '0',
        cufd: currentCufdRec.code,
        cufdEvento: event.cufdEvent ?? '',
        descripcion: reasonEvent?.description ?? `Evento Significativo #${event.number}`,
        fechaHoraInicioEvento: fechaInicio,
        fechaHoraFinEvento: fechaFin,
        codigoPuntoVenta: Number(pointSaleCode) || undefined,
        codigoSucursal: Number(branchOfficeCode) || undefined,
      });

      if (!result.transaccion) {
        throw new BadRequestException(`Error al registrar evento significativo con SIAT: ${JSON.stringify(result)}`);
      }

      await this.prisma.significantEvent.update({
        where: { id },
        data: {
          code: result.codigoRecepcionEventoSignificativo,
          transaction: true,
          // Laravel guarda el CUFD vigente usado al registrar el evento.
          cufd: currentCufdRec.code,
        },
      });

      event.code = result.codigoRecepcionEventoSignificativo ?? null;
      event.transaction = true;
      event.cufd = currentCufdRec.code;
    }

    // 2. Enviar facturas en lotes de 500
    let totalSincronizadas = 0;
    const codigosEnvio: number[] = [];
    let hayPendientes = true;

    while (hayPendientes) {
      const links = await this.prisma.significantEventInvoice.findMany({
        where: {
          significantEventId: id,
          synchronizedSiat: SYNC_NO,
        },
        orderBy: { invoiceId: 'asc' },
        take: 500,
      });

      if (links.length === 0) {
        hayPendientes = false;
        break;
      }

      const invoiceIds = links.map((l) => l.invoiceId);
      const invoices = await this.prisma.invoice.findMany({
        where: { id: { in: invoiceIds } },
        orderBy: { id: 'asc' },
      });

      // Obtener XMLs de las facturas
      const xmls: string[] = [];
      for (const inv of invoices) {
        if (inv.urlXml) {
          xmls.push(this.readInvoiceXml(inv.urlXml, inv.invoiceNumFormat ?? inv.id));
        }
      }

      if (xmls.length === 0) {
        hayPendientes = false;
        break;
      }

      // Empaquetar y enviar
      const paquete = this.siatEmision.prepararPaqueteFacturas(xmls);
      const sectorCode = invoices.length > 0 ? (Number(invoices[0].sectorDocumentCode) || SECTOR_COMPRA_VENTA) : SECTOR_COMPRA_VENTA;
      const tipoFactura = DOCUMENT_SECTORS_TYPE_INVOICES[sectorCode] ?? 1;

      const fmtSiatNow = () => {
        const d = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.461`;
      };

      const fechaEnvio = fmtSiatNow();

      const receptionResult = await this.siatEmision.recepcionPaqueteFactura({
        archivo: paquete.archivo,
        fechaEnvio,
        hashArchivo: paquete.hashArchivo,
        cufd: currentCufdRec?.code ?? '',
        cuis: cuisRec?.code ?? '0',
        codigoDocumentoSector: sectorCode,
        codigoEmision: EMISSION_OFFLINE,
        tipoFacturaDocumento: tipoFactura,
        cafc,
        cantidadFacturas: paquete.cantidadFacturas,
        codigoEvento: event.code ?? '',
      });

      if (String(receptionResult.codigoEstado) === '902' || !receptionResult.transaccion) {
        this.logger.error(`Recepción de paquete rechazada: ${JSON.stringify(receptionResult)}`);
        throw new BadRequestException(
          `Error en recepción de paquete: ${receptionResult.codigoDescripcion ?? 'Error desconocido'} | errores: ${JSON.stringify(receptionResult.errores)}`,
        );
      }

      // 3. Guardar InvoicePackageReception
      const maxNumberResult = await this.prisma.invoicePackageReception.findMany({
        where: { significantEventId: id },
        orderBy: { number: 'desc' },
        take: 1,
      });
      const maxNumber = maxNumberResult.length > 0 ? maxNumberResult[0].number : 0;

      const packageReception = await this.prisma.invoicePackageReception.create({
        data: {
          number: maxNumber + 1,
          descriptionCode: receptionResult.codigoDescripcion ?? null,
          stateCode: String(receptionResult.codigoEstado ?? ''),
          receptionCode: receptionResult.codigoRecepcion ?? null,
          transaction: true,
          amount: xmls.length,
          significantEventId: id,
        },
      });

      // 4. Validar recepción del paquete
      const validationResult = await this.siatEmision.validacionRecepcionPaqueteFactura({
        cufd: currentCufdRec?.code ?? '',
        cuis: cuisRec?.code ?? '0',
        codigoDocumentoSector: sectorCode,
        codigoEmision: EMISSION_OFFLINE,
        tipoFacturaDocumento: tipoFactura,
        codigoRecepcion: receptionResult.codigoRecepcion ?? '',
      });

      if (String(validationResult.codigoEstado) === '902' || !validationResult.transaccion) {
        this.logger.error(`Validación de paquete rechazada: ${JSON.stringify(validationResult)}`);
        throw new BadRequestException(
          `El paquete no fue validado por el SIAT: ${validationResult.codigoDescripcion ?? 'Error desconocido'} | errores: ${JSON.stringify(validationResult.errores)}`,
        );
      }

      await this.prisma.validationInvoicePackageReception.create({
        data: {
          descriptionCode: validationResult.codigoDescripcion ?? null,
          stateCode: String(validationResult.codigoEstado ?? ''),
          receptionCode: validationResult.codigoRecepcion ?? null,
          transaction: true,
          significantEventId: id,
          receiptPackageInvoiceId: packageReception.id,
        },
      });

      // 5. Marcar facturas como sincronizadas solo si la validación fue exitosa
      await this.prisma.invoice.updateMany({
        where: { id: { in: invoiceIds } },
        data: { synchronizedSiat: SYNC_YES },
      });

      await this.prisma.significantEventInvoice.updateMany({
        where: { id: { in: links.map((l) => l.id) } },
        data: { synchronizedSiat: SYNC_YES },
      });

      totalSincronizadas += links.length;
      codigosEnvio.push(...invoiceIds);
    }

    return {
      transaccion: true,
      mensaje: totalSincronizadas > 0
        ? `${totalSincronizadas} facturas sincronizadas`
        : 'No hay facturas pendientes de sincronización',
      codigos: codigosEnvio,
    };
  }

  /**
   * Verifica en el SIAT el estado de cada factura vinculada al evento.
   *
   * Equivalente a `SignificantEventController::verifySignificanEventInvoice`
   * de Laravel: recorre las facturas del evento, consulta
   * `verificacionEstadoFactura` y actualiza `synchronized_siat`. Si ya no
   * quedan facturas pendientes, marca el evento con `transaction_receipt`.
   */
  async verifySignificantEventInvoice(id: number) {
    const event = await this.findById(id);
    const links = event.invoices ?? [];
    if (links.length === 0) {
      throw new BadRequestException('No hay facturas vinculadas al evento');
    }

    const cuisRec = await this.prisma.cuis.findFirst({
      where: { state: 1, branchOfficeId: event.branchOfficeId, pointSaleId: event.pointSaleId },
    });
    const cufdRec = await this.prisma.cufd.findFirst({
      where: { state: 1, branchOfficeId: event.branchOfficeId, pointSaleId: event.pointSaleId },
      orderBy: { id: 'desc' },
    });
    if (!cufdRec?.code) {
      throw new BadRequestException('Cufd caducado. Solicitar nuevo CUFD');
    }

    const toInt = (value: string | number | null | undefined): number | undefined => {
      if (value === null || value === undefined || value === '') return undefined;
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    };

    const results: Array<{
      invoiceId: number;
      invoiceNum: number | null;
      transaccion: boolean;
      codigoEstado?: number;
      codigoDescripcion?: string;
      synchronizedSiat: number;
      error?: string;
    }> = [];

    for (const link of links) {
      const invoice = link.invoice;
      const sectorCode = toInt(invoice.sectorDocumentCode) ?? SECTOR_COMPRA_VENTA;
      const tipoFacturaDoc =
        toInt(invoice.typeInvoiceDocumentCode) ?? (DOCUMENT_SECTORS_TYPE_INVOICES[sectorCode] ?? 1);

      if (!invoice.cuf) {
        results.push({
          invoiceId: invoice.id,
          invoiceNum: invoice.invoiceNum ?? null,
          transaccion: false,
          synchronizedSiat: link.synchronizedSiat,
          error: 'La factura no tiene CUF',
        });
        continue;
      }

      try {
        const r = await this.siatEmision.verificacionEstadoFactura({
          cuf: invoice.cuf,
          cufd: cufdRec.code,
          cuis: cuisRec?.code ?? '0',
          codigoDocumentoSector: sectorCode,
          // SIAT exige SIEMPRE emisión ONLINE (1) para verificar, aunque la
          // factura se haya emitido offline dentro del evento (error 916).
          codigoEmision: EMISSION_ONLINE,
          tipoFacturaDocumento: tipoFacturaDoc,
          codigoPuntoVenta: toInt(invoice.pointSaleCode) ?? toInt(event.pointSaleCode),
          codigoSucursal: toInt(invoice.branchOfficeCode) ?? toInt(event.branchOfficeCode),
        });

        let newSync = link.synchronizedSiat;
        if (r.transaccion) {
          // El SIAT confirma que la factura existe y es válida (código 690
          // "VALIDA"). Cualquier otro estado exitoso también implica que fue
          // aceptada; 902/RECHAZADA llega con transaccion=false.
          newSync = SYNC_YES;
        } else if (r.codigoEstado === 902) {
          newSync = SYNC_NO;
        }

        if (newSync !== link.synchronizedSiat) {
          await this.prisma.significantEventInvoice.updateMany({
            where: { id: { in: [link.id] } },
            data: { synchronizedSiat: newSync },
          });
          await this.prisma.invoice.updateMany({
            where: { id: { in: [invoice.id] } },
            data: { synchronizedSiat: newSync },
          });
          link.synchronizedSiat = newSync;
        }

        results.push({
          invoiceId: invoice.id,
          invoiceNum: invoice.invoiceNum ?? null,
          transaccion: r.transaccion,
          codigoEstado: r.codigoEstado,
          codigoDescripcion: r.codigoDescripcion,
          synchronizedSiat: newSync,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.warn(`No se pudo verificar la factura ${invoice.id}: ${message}`);
        results.push({
          invoiceId: invoice.id,
          invoiceNum: invoice.invoiceNum ?? null,
          transaccion: false,
          synchronizedSiat: link.synchronizedSiat,
          error: message,
        });
      }
    }

    const pendientes = await this.prisma.significantEventInvoice.findMany({
      where: { significantEventId: id, synchronizedSiat: SYNC_NO },
    });
    const transactionReceipt = pendientes.length === 0;
    if (transactionReceipt && event.transactionReceipt == null) {
      await this.prisma.significantEvent.update({
        where: { id },
        data: { transactionReceipt: '1' },
      });
    }

    return {
      message: 'success',
      eventId: id,
      verificadas: results.length,
      sincronizadas: results.filter((r) => r.synchronizedSiat === SYNC_YES).length,
      pendientes: pendientes.length,
      transactionReceipt,
      results,
    };
  }
}

interface CreateSignificantEventDto {
  reasonEventId: number;
  startDate: string;
  endDate: string;
  cufdEvent?: string;
  cufdId?: number;
  cufdEventId?: number;
  branchOfficeId: number;
  pointSaleId: number;
  sectorDocumentId?: number;
  contingencyId?: number;
}

interface UpdateSignificantEventDto {
  startDate?: string;
  endDate?: string;
  cufdEvent?: string;
  cufdId?: number;
  cufdEventId?: number;
  sectorDocumentId?: number;
}

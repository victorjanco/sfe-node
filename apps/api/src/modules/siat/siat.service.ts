import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SiatConfigService } from './siat-config.service';
import { SiatSoapClient } from './siat-soap.client';
import { DISABLE, ENABLE } from '../../common/siat.constants';

/**
 * Cliente de base de datos: el servicio global o la transacción en curso.
 * La venta corre en una transacción Serializable y debe crear el CUIS/CUFD
 * dentro de ella para que el resto de la operación los vea.
 */
type DbClient = Pick<PrismaService, 'cuis' | 'cufd' | 'pointSale' | 'branchOffice'>;

@Injectable()
export class SiatService {
  private readonly logger = new Logger(SiatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: SiatConfigService,
    private readonly soap: SiatSoapClient,
  ) {}

  /**
   * Solicita un CUIS al SIAT para sucursal + punto de venta.
   *
   * Port de `SiatController@solicitarCuis` (Laravel / endpoint `POST /siat/cuis`).
   * `reuseExisting` permite que la venta lo use como auto-solicitud: si ya hay
   * un CUIS vigente devuelve ese en vez de lanzar error.
   */
  async solicitarCuis(
    params: { pointSaleId: number; branchOfficeId: number; reuseExisting?: boolean },
    client?: DbClient,
  ) {
    const { pointSaleId, branchOfficeId, reuseExisting = false } = params;
    const db = client ?? this.prisma;

    const pointSale = await db.pointSale.findUnique({ where: { id: pointSaleId } });
    const branchOffice = await db.branchOffice.findUnique({ where: { id: branchOfficeId } });
    if (!pointSale || !branchOffice) {
      throw new BadRequestException('Punto de venta o sucursal no encontrados');
    }

    const dateNow = new Date();
    const existingCuis = await db.cuis.findFirst({
      where: {
        pointSaleId,
        branchOfficeId,
        state: ENABLE,
        effectiveDate: { gte: dateNow },
      },
    });
    if (existingCuis) {
      if (reuseExisting) return existingCuis;
      throw new BadRequestException('Existe un CUIS vigente para este punto de venta');
    }

    const cfg = await this.config.get();
    let code: string;
    let fechaVigencia = new Date(Date.now() + 365 * 24 * 3600 * 1000);
    let transaction = true;

    if (!cfg.enabled) {
      code = (Math.floor(Math.random() * 0x7fffffff) + 0x10000000)
        .toString(16)
        .toUpperCase()
        .slice(0, 8);
    } else {
      const resp = await this.soap.solicitudCuis(cfg, {
        codigoPuntoVenta: pointSale.pointSaleCode,
        codigoSucursal: branchOffice.code,
      });

      if (!resp.fechaVigencia) {
        throw new BadRequestException(`El SIAT no devolvió fechaVigencia: ${JSON.stringify(resp)}`);
      }
      if (!resp.codigo) {
        throw new BadRequestException(`El SIAT no devolvió código: ${JSON.stringify(resp)}`);
      }

      code = resp.codigo;
      fechaVigencia = new Date(resp.fechaVigencia);
      transaction = resp.transaccion || !!resp.codigo;
    }

    const cuis = await db.cuis.create({
      data: {
        code,
        startDate: new Date(),
        effectiveDate: fechaVigencia,
        transaction,
        state: ENABLE,
        pointSaleId,
        branchOfficeId,
      },
    });

    this.logger.log(`CUIS generado: ${code} (branch=${branchOfficeId}, pointSale=${pointSaleId})`);
    return cuis;
  }

  async solicitarCufd(
    params: {
      cuisId: number;
      pointSaleId: number;
      branchOfficeId: number;
    },
    client?: DbClient,
  ) {
    const { cuisId, pointSaleId, branchOfficeId } = params;
    const db = client ?? this.prisma;

    const cuis = await db.cuis.findUnique({ where: { id: cuisId } });
    if (!cuis) throw new NotFoundException('CUIS no encontrado');

    const pointSale = await db.pointSale.findUnique({ where: { id: pointSaleId } });
    const branchOffice = await db.branchOffice.findUnique({ where: { id: branchOfficeId } });
    if (!pointSale || !branchOffice) {
      throw new BadRequestException('Punto de venta o sucursal no encontrados');
    }

    await db.cufd.updateMany({
      where: { pointSaleId, branchOfficeId, state: ENABLE },
      data: { state: DISABLE, state2: DISABLE, state3: DISABLE },
    });

    const cfg = await this.config.get();
    let code: string;
    let controlCode = cuis.code;
    let address = '';
    let fechaVigencia = new Date(Date.now() + 24 * 3600 * 1000);
    let transaction = true;

    if (!cfg.enabled) {
      code = `CUF${Date.now().toString(16).toUpperCase()}`;
    } else {
      const resp = await this.soap.solicitudCufd(cfg, {
        codigoPuntoVenta: pointSale.pointSaleCode,
        codigoSucursal: branchOffice.code,
        cuis: cuis.code,
      });

      if (!resp.codigo && !resp.transaccion) {
        const errores = (resp.mensajes ?? [])
          .map((m) => `${m.codigo ?? ''} ${m.descripcion ?? ''}`.trim())
          .filter(Boolean)
          .join('; ');
        throw new BadRequestException(
          `El SIAT rechazó la solicitud de CUFD: ${errores}`,
        );
      }
      code = resp.codigo ?? '';
      controlCode = resp.codigoControl ?? cuis.code;
      address = resp.direccion ?? '';
      if (resp.fechaVigencia) fechaVigencia = new Date(resp.fechaVigencia);
      transaction = resp.transaccion || !!resp.codigo;
    }

    const carbonHour1 = new Date(fechaVigencia);
    carbonHour1.setDate(carbonHour1.getDate() - 1);

    const carbonHour2 = new Date(carbonHour1);
    carbonHour2.setHours(carbonHour2.getHours() + 72);

    const carbonHour3 = new Date(carbonHour1);
    carbonHour3.setDate(carbonHour3.getDate() + 15);

    const cufd = await db.cufd.create({
      data: {
        code,
        controlCode,
        address: (address || branchOffice?.address) ?? '',
        startDate: carbonHour1,
        effectiveDate: fechaVigencia,
        effectiveDate2: carbonHour2,
        effectiveDate3: carbonHour3,
        transaction,
        state: ENABLE,
        state2: ENABLE,
        state3: ENABLE,
        cuisId,
        pointSaleId,
        branchOfficeId,
      },
    });

    this.logger.log(`CUFD generado: ${code} (branch=${branchOfficeId}, pointSale=${pointSaleId})`);
    return cufd;
  }
}

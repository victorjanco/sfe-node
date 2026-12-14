import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DateTime } from 'luxon';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ContingencyService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.contingency.findMany({
      include: { activity: true, sectorDocument: true, branchOffice: true },
      orderBy: { id: 'desc' },
    });
  }

  async findById(id: number) {
    const item = await this.prisma.contingency.findUnique({
      where: { id },
      include: { activity: true, sectorDocument: true, branchOffice: true },
    });
    if (!item) throw new NotFoundException('Contingencia no encontrada');
    return item;
  }

  async findEnabled() {
    return this.prisma.contingency.findMany({
      where: { state: 1 },
      include: { activity: true, sectorDocument: true, branchOffice: true },
      orderBy: { id: 'desc' },
    });
  }

  /** Versión paginada de `findEnabled`; `get_list_enabled` sigue devolviendo un array. */
  async findEnabledPaginated(opts: { page?: number; pageSize?: number } = {}) {
    const rawSize = Number(opts.pageSize);
    const pageSize =
      Number.isFinite(rawSize) && rawSize > 0 ? Math.min(Math.floor(rawSize), 500) : 20;
    const rawPage = Number(opts.page);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
    const where = { state: 1 };

    const [items, total] = await Promise.all([
      this.prisma.contingency.findMany({
        where,
        include: { activity: true, sectorDocument: true, branchOffice: true },
        orderBy: { id: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.contingency.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async create(dto: CreateContingencyDto) {
    const {
      cafc,
      amount,
      quantityInit,
      quantityFinish,
      effectiveDate,
      activityId,
      sectorDocumentId,
      branchOfficeId,
    } = dto;

    if (!cafc) throw new BadRequestException('cafc es requerido');
    if (!effectiveDate) throw new BadRequestException('effectiveDate es requerido');
    if (!activityId) throw new BadRequestException('activityId es requerido');
    if (!sectorDocumentId) throw new BadRequestException('sectorDocumentId es requerido');
    if (!branchOfficeId) throw new BadRequestException('branchOfficeId es requerido');

    const range = this.validateRange(quantityInit, quantityFinish);
    if (amount !== undefined && Number(amount) !== range.size) {
      throw new BadRequestException(
        `amount (${amount}) debe coincidir con el rango autorizado (${range.size})`,
      );
    }

    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } });
    if (!activity) throw new BadRequestException('activityId no existe');

    const sectorDocument = await this.prisma.sectorDocument.findUnique({ where: { id: sectorDocumentId } });
    if (!sectorDocument) throw new BadRequestException('sectorDocumentId no existe');

    const branchOffice = await this.prisma.branchOffice.findUnique({ where: { id: branchOfficeId } });
    if (!branchOffice) throw new BadRequestException('branchOfficeId no existe');

    // Laravel: solo un CAFC vigente por sucursal + documento sector.
    const today = new Date();
    const active = await this.prisma.contingency.findFirst({
      where: {
        branchOfficeId,
        sectorDocumentId,
        state: 1,
        effectiveDate: { gte: today },
      },
    });
    if (active) {
      throw new BadRequestException('Existe un CAFC vigente para este Documento Sector');
    }

    const maxNumberResult = await this.prisma.contingency.findMany({
      where: { branchOfficeId },
      orderBy: { number: 'desc' },
      take: 1,
    });
    const maxNumber = maxNumberResult.length > 0 ? maxNumberResult[0].number : 0;

    return this.prisma.contingency.create({
      data: {
        number: maxNumber + 1,
        cafc,
        amount: range.size,
        quantityInit: range.init,
        quantityFinish: range.finish,
        effectiveDate: this.parseEffectiveDate(effectiveDate),
        activityId,
        sectorDocumentId,
        branchOfficeId,
      },
    });
  }

  async update(id: number, dto: UpdateContingencyDto) {
    const current = await this.findById(id);
    const {
      cafc,
      amount,
      quantityInit,
      quantityFinish,
      effectiveDate,
      activityId,
      sectorDocumentId,
      branchOfficeId,
    } = dto;

    const init = quantityInit ?? current.quantityInit;
    const finish = quantityFinish ?? current.quantityFinish;
    const range = this.validateRange(init, finish);

    return this.prisma.contingency.update({
      where: { id },
      data: {
        ...(cafc !== undefined && { cafc }),
        ...(amount !== undefined && { amount: Number(amount) }),
        ...(quantityInit !== undefined && { quantityInit: range.init }),
        ...(quantityFinish !== undefined && { quantityFinish: range.finish }),
        ...(effectiveDate !== undefined && { effectiveDate: this.parseEffectiveDate(effectiveDate) }),
        ...(activityId !== undefined && { activityId }),
        ...(sectorDocumentId !== undefined && { sectorDocumentId }),
        ...(branchOfficeId !== undefined && { branchOfficeId }),
      },
    });
  }

  /**
   * El formulario manda una fecha `YYYY-MM-DD`; se interpreta como el final de
   * ese día en hora de Bolivia para que el CAFC siga vigente hasta la medianoche.
   */
  private parseEffectiveDate(value: string): Date {
    const raw = String(value).trim();
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
    const parsed = DateTime.fromISO(
      raw,
      dateOnly ? { zone: 'America/La_Paz' } : undefined,
    );
    if (!parsed.isValid) throw new BadRequestException('effectiveDate inválida');
    return (dateOnly ? parsed.endOf('day') : parsed).toJSDate();
  }

  /** Valida y normaliza el rango autorizado del CAFC. */
  private validateRange(quantityInit?: number, quantityFinish?: number) {
    const init = Number(quantityInit);
    const finish = Number(quantityFinish);
    if (!Number.isInteger(init) || init < 1) {
      throw new BadRequestException('quantityInit debe ser un entero mayor a 0');
    }
    if (!Number.isInteger(finish) || finish < 1) {
      throw new BadRequestException('quantityFinish debe ser un entero mayor a 0');
    }
    if (finish < init) {
      throw new BadRequestException('quantityFinish no puede ser menor que quantityInit');
    }
    return { init, finish, size: finish - init + 1 };
  }

  async remove(id: number) {
    await this.findById(id);
    await this.prisma.contingency.update({
      where: { id },
      data: { state: 0 },
    });
    return { message: 'Contingencia deshabilitada' };
  }
}

interface CreateContingencyDto {
  cafc: string;
  amount?: number;
  quantityInit: number;
  quantityFinish: number;
  effectiveDate: string;
  activityId: number;
  sectorDocumentId: number;
  branchOfficeId: number;
}

interface UpdateContingencyDto {
  cafc?: string;
  amount?: number;
  quantityInit?: number;
  quantityFinish?: number;
  effectiveDate?: string;
  activityId?: number;
  sectorDocumentId?: number;
  branchOfficeId?: number;
}

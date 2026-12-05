import { describe, expect, it } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SignificantEventService } from './significant-event.service';

type FakeSignificantEvent = {
  id: number;
  number: string;
  code: string | null;
  startDate: string;
  endDate: string | null;
  transaction: boolean;
  transactionReceipt: string | null;
  transactionValidation: string | null;
  cufdEvent: string | null;
  cufd: string | null;
  reasonEventCode: string | null;
  branchOfficeCode: string;
  pointSaleCode: string;
  reasonEventId: number;
  branchOfficeId: number;
  pointSaleId: number;
  sectorDocumentId: number | null;
  state: number;
  reasonEvent?: { id: number; classifierCode: string; description: string; state: number } | null;
};

type FakeInvoice = {
  id: number;
  invoiceNum?: number | null;
  invoiceDate: string;
  reasonEventCode: string | null;
  state: string;
  synchronizedSiat: number;
  urlXml?: string | null;
  cuf?: string | null;
  emissionType?: number;
  sectorDocumentCode?: string | null;
  typeInvoiceDocumentCode?: string;
  pointSaleCode?: string | null;
  branchOfficeCode?: string | null;
};

type DbState = {
  significantEvents: FakeSignificantEvent[];
  reasonEvents: { id: number; classifierCode: string; description: string; state: number }[];
  branchOffices: { id: number; code: number; name: string }[];
  pointSales: { id: number; branchOfficeId: number; pointSaleCode: number; pointSaleName: string; state: number }[];
  invoices: FakeInvoice[];
  contingencies: { id: number; cafc: string; state: number }[];
  significantEventContingencies: { id: number; significantEventId: number; contingencyId: number }[];
  significantEventInvoices: { id: number; state: number; synchronizedSiat: number; significantEventId: number; invoiceId: number }[];
  invoicePackageReceptions: { id: number; number: number; descriptionCode: string | null; stateCode: string | null; receptionCode: string | null; transaction: boolean; amount: number | null; state: number; significantEventId: number }[];
  validations: { id: number; descriptionCode: string | null; stateCode: string | null; receptionCode: string | null; transaction: boolean; state: number; significantEventId: number; receiptPackageInvoiceId: number }[];
  cuis: { id: number; code: string; state: number; branchOfficeId: number; pointSaleId: number }[];
  cufd: { id: number; code: string; state: number; branchOfficeId: number; pointSaleId: number; startDate?: Date; effectiveDate?: Date }[];
  nextId: number;
  txInvoiceUpdates: { where: any; data: any }[];
  txSignificantEventInvoiceUpdates: { where: any; data: any }[];
};

function createFakeDb(): DbState {
  return {
    significantEvents: [],
    reasonEvents: [
      { id: 1, classifierCode: '9', description: 'CORTE DEL SERVICIO DE INTERNET', state: 1 },
      { id: 2, classifierCode: '1', description: 'VENTA EN LUGARES SIN INTERNET', state: 1 },
      { id: 3, classifierCode: '99', description: 'EVENTO DESHABILITADO', state: 0 },
    ],
    branchOffices: [
      { id: 1, code: 1, name: 'SUCURSAL PRINCIPAL' },
      { id: 2, code: 2, name: 'SUCURSAL SECUNDARIA' },
    ],
    pointSales: [
      { id: 1, branchOfficeId: 1, pointSaleCode: 1, pointSaleName: 'PV PRINCIPAL', state: 1 },
      { id: 2, branchOfficeId: 2, pointSaleCode: 1, pointSaleName: 'PV SECUNDARIO', state: 1 },
    ],
    invoices: [
      { id: 100, invoiceNum: 100, invoiceDate: '2025-01-15T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 2, cuf: 'CUF-100', emissionType: 2, sectorDocumentCode: '1', typeInvoiceDocumentCode: '1', pointSaleCode: '1', branchOfficeCode: '1' },
      { id: 101, invoiceNum: 101, invoiceDate: '2025-01-16T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 2, cuf: 'CUF-101', emissionType: 2, sectorDocumentCode: '1', typeInvoiceDocumentCode: '1', pointSaleCode: '1', branchOfficeCode: '1' },
      { id: 102, invoiceNum: 102, invoiceDate: '2025-01-17T10:00:00', reasonEventCode: '1', state: 'V', synchronizedSiat: 1, cuf: 'CUF-102', emissionType: 2, sectorDocumentCode: '1', typeInvoiceDocumentCode: '1', pointSaleCode: '1', branchOfficeCode: '1' },
    ],
    contingencies: [
      { id: 1, cafc: 'ABC123DEF456G', state: 1 },
      { id: 2, cafc: 'XYZ789ABC012D', state: 1 },
    ],
    significantEventContingencies: [],
    significantEventInvoices: [],
    invoicePackageReceptions: [],
    validations: [],
    cuis: [
      { id: 1, code: 'CUIS-001', state: 1, branchOfficeId: 1, pointSaleId: 1 },
    ],
    cufd: [
      {
        id: 1,
        code: 'CUFD-NEW',
        state: 1,
        branchOfficeId: 1,
        pointSaleId: 1,
        startDate: new Date('2024-01-01T00:00:00'),
        effectiveDate: new Date('2030-01-01T00:00:00'),
      },
    ],
    nextId: 10,
    txInvoiceUpdates: [],
    txSignificantEventInvoiceUpdates: [],
  };
}

function buildPrisma(db: DbState) {
  return {
    significantEvent: {
      findMany: async ({ where, orderBy, take, include }: any) => {
        let items = [...db.significantEvents];
        if (where?.state !== undefined) items = items.filter((e) => e.state === where.state);
        if (where?.pointSaleId !== undefined) items = items.filter((e) => e.pointSaleId === where.pointSaleId);
        if (orderBy?.id === 'asc') items.reverse();
        if (orderBy?.number === 'desc') items.sort((a, b) => Number(b.number) - Number(a.number));
        if (take) items = items.slice(0, take);
        return items.map((e) => ({
          ...e,
          reasonEvent: db.reasonEvents.find((r) => r.id === e.reasonEventId) ?? null,
          invoices: include?.invoices
            ? db.significantEventInvoices
                .filter((sei) => sei.significantEventId === e.id)
                .map((sei) => ({
                  ...sei,
                  invoice: db.invoices.find((i) => i.id === sei.invoiceId) ?? null,
                }))
            : undefined,
          packageReceptions: include?.packageReceptions
            ? db.invoicePackageReceptions
                .filter((p) => p.significantEventId === e.id)
                .map((p) => ({
                  ...p,
                  validations: [],
                }))
            : undefined,
        }));
      },
      findFirst: async ({ where, include }: any) => {
        let items = [...db.significantEvents];
        if (where?.state !== undefined) items = items.filter((e) => e.state === where.state);
        if (where?.pointSaleId !== undefined) items = items.filter((e) => e.pointSaleId === where.pointSaleId);
        if (where?.reasonEventId !== undefined) items = items.filter((e) => e.reasonEventId === where.reasonEventId);
        const event = items[0];
        if (!event) return null;
        return {
          ...event,
          reasonEvent: db.reasonEvents.find((r) => r.id === event.reasonEventId) ?? null,
        };
      },
      findUnique: async ({ where, include }: any) => {
        const event = db.significantEvents.find((e) => e.id === where.id);
        if (!event) return null;
        return {
          ...event,
          reasonEvent: db.reasonEvents.find((r) => r.id === event.reasonEventId) ?? null,
          invoices: include?.invoices
            ? db.significantEventInvoices
                .filter((sei) => sei.significantEventId === event.id)
                .map((sei) => ({
                  ...sei,
                  invoice: db.invoices.find((i) => i.id === sei.invoiceId) ?? null,
                }))
            : undefined,
          packageReceptions: include?.packageReceptions
            ? db.invoicePackageReceptions
                .filter((p) => p.significantEventId === event.id)
                .map((p) => ({
                  ...p,
                  validations: [],
                }))
            : undefined,
        };
      },
      create: async ({ data }: any) => {
        const event: FakeSignificantEvent = { id: db.nextId++, ...data, state: 1 };
        db.significantEvents.push(event);
        return event;
      },
      update: async ({ where, data }: any) => {
        const idx = db.significantEvents.findIndex((e) => e.id === where.id);
        if (idx === -1) throw new Error('significantEvent not found');
        db.significantEvents[idx] = { ...db.significantEvents[idx], ...data };
        return db.significantEvents[idx];
      },
    },
    reasonEvent: {
      findUnique: async ({ where }: any) => db.reasonEvents.find((r) => r.id === where.id) ?? null,
      findFirst: async ({ where }: any) => db.reasonEvents.find((r) => where.classifierCode != null ? r.classifierCode === where.classifierCode : true) ?? null,
      findMany: async ({ where }: any) => {
        let items = [...db.reasonEvents];
        if (where?.state !== undefined) items = items.filter((r) => r.state === where.state);
        return items;
      },
    },
    branchOffice: {
      findUnique: async ({ where }: any) => db.branchOffices.find((b) => b.id === where.id) ?? null,
    },
    pointSale: {
      findFirst: async ({ where }: any) =>
        db.pointSales.find((p) => p.branchOfficeId === where.branchOfficeId && p.state === (where.state ?? 1)) ?? null,
      findUnique: async ({ where }: any) => db.pointSales.find((p) => p.id === where.id) ?? null,
    },
    invoice: {
      findMany: async ({ where }: any) => {
        let items = [...db.invoices];
        if (where?.id?.in) items = items.filter((i) => where.id.in.includes(i.id));
        return items;
      },
      findUnique: async ({ where }: any) => db.invoices.find((i) => i.id === where.id) ?? null,
      updateMany: async ({ where, data }: any) => {
        const ids = where.id?.in ?? [];
        let count = 0;
        for (const inv of db.invoices) {
          if (ids.includes(inv.id)) {
            Object.assign(inv, data);
            count++;
          }
        }
        db.txInvoiceUpdates.push({ where, data });
        return { count };
      },
    },
    contingency: {
      findUnique: async ({ where }: any) => db.contingencies.find((c) => c.id === where.id) ?? null,
      findMany: async ({ where }: any) => {
        let items = [...db.contingencies];
        if (where?.state !== undefined) items = items.filter((c) => c.state === where.state);
        return items;
      },
    },
    significantEventContingency: {
      findFirst: async ({ where }: any) => {
        const item = db.significantEventContingencies.find(
          (c) => c.significantEventId === where?.significantEventId,
        );
        if (!item) return null;
        // `contingency` se incluye para resolveCafcForEvent.
        const contingency = db.contingencies?.find((c) => c.id === item.contingencyId) ?? null;
        return { ...item, contingency };
      },
      create: async ({ data }: any) => {
        const record = { id: db.nextId++, ...data };
        db.significantEventContingencies.push(record);
        return record;
      },
    },
    significantEventInvoice: {
      findMany: async ({ where, orderBy, take }: any) => {
        let items = [...db.significantEventInvoices];
        if (where?.significantEventId !== undefined) items = items.filter((i) => i.significantEventId === where.significantEventId);
        if (where?.synchronizedSiat !== undefined) items = items.filter((i) => i.synchronizedSiat === where.synchronizedSiat);
        if (where?.id?.in) items = items.filter((i) => where.id.in.includes(i.id));
        if (orderBy?.invoiceId === 'asc') items.sort((a, b) => a.invoiceId - b.invoiceId);
        if (orderBy?.invoiceId === 'desc') items.sort((a, b) => b.invoiceId - a.invoiceId);
        if (take) items = items.slice(0, take);
        return items;
      },
      findFirst: async ({ where, orderBy }: any) => {
        let items = [...db.significantEventInvoices];
        if (where?.significantEventId !== undefined) items = items.filter((i) => i.significantEventId === where.significantEventId);
        if (orderBy?.invoiceId === 'desc') items.sort((a, b) => b.invoiceId - a.invoiceId);
        return items[0] ?? null;
      },
      upsert: async ({ where, create }: any) => {
        const existing = db.significantEventInvoices.find(
          (i) => i.significantEventId === where.significantEventId_invoiceId.significantEventId
            && i.invoiceId === where.significantEventId_invoiceId.invoiceId,
        );
        if (existing) return existing;
        const record = { id: db.nextId++, state: 1, synchronizedSiat: 2, ...create };
        db.significantEventInvoices.push(record);
        return record;
      },
      deleteMany: async ({ where }: any) => {
        const before = db.significantEventInvoices.length;
        db.significantEventInvoices = db.significantEventInvoices.filter(
          (i) => !(i.significantEventId === where.significantEventId && where.invoiceId.in.includes(i.invoiceId)),
        );
        return { count: before - db.significantEventInvoices.length };
      },
      updateMany: async ({ where, data }: any) => {
        const ids = where.id?.in ?? [];
        let count = 0;
        for (const link of db.significantEventInvoices) {
          if (ids.includes(link.id)) {
            Object.assign(link, data);
            count++;
          }
        }
        db.txSignificantEventInvoiceUpdates.push({ where, data });
        return { count };
      },
    },
    invoicePackageReception: {
      findMany: async ({ where, orderBy, take }: any) => {
        let items = [...db.invoicePackageReceptions];
        if (where?.significantEventId !== undefined) items = items.filter((r) => r.significantEventId === where.significantEventId);
        if (orderBy?.number === 'desc') items.sort((a, b) => b.number - a.number);
        if (take) items = items.slice(0, take);
        return items;
      },
      create: async ({ data }: any) => {
        const record = { id: db.nextId++, ...data, state: data.state ?? 1 };
        db.invoicePackageReceptions.push(record);
        return record;
      },
    },
    validationInvoicePackageReception: {
      create: async ({ data }: any) => {
        const record = { id: db.nextId++, ...data, state: data.state ?? 1 };
        db.validations.push(record);
        return record;
      },
    },
    cuis: {
      findFirst: async ({ where }: any) => {
        return db.cuis.find((c) => c.state === (where.state ?? 1) && c.branchOfficeId === where.branchOfficeId && c.pointSaleId === where.pointSaleId) ?? null;
      },
    },
    cufd: {
      findFirst: async ({ where, orderBy }: any) => {
        let items = [...db.cufd];
        if (where?.state !== undefined) items = items.filter((c) => c.state === where.state);
        if (where?.branchOfficeId !== undefined) items = items.filter((c) => c.branchOfficeId === where.branchOfficeId);
        if (where?.pointSaleId !== undefined) items = items.filter((c) => c.pointSaleId === where.pointSaleId);
        if (where?.code !== undefined) items = items.filter((c) => c.code === where.code);
        if (where?.startDate?.lte) items = items.filter((c) => !c.startDate || c.startDate <= where.startDate.lte);
        if (where?.effectiveDate?.gte) items = items.filter((c) => !c.effectiveDate || c.effectiveDate >= where.effectiveDate.gte);
        if (where?.state2 !== undefined) items = items.filter((c) => c.state === where.state2);
        if (where?.state3 !== undefined) items = items.filter((c) => c.state === where.state3);
        if (orderBy?.id === 'desc') items.sort((a, b) => b.id - a.id);
        return items[0] ?? null;
      },
      findMany: async ({ where, orderBy, take }: any) => {
        let items = [...db.cufd];
        if (where?.state !== undefined) items = items.filter((c) => c.state === where.state);
        if (where?.branchOfficeId !== undefined) items = items.filter((c) => c.branchOfficeId === where.branchOfficeId);
        if (where?.pointSaleId !== undefined) items = items.filter((c) => c.pointSaleId === where.pointSaleId);
        if (where?.code !== undefined) items = items.filter((c) => c.code === where.code);
        if (where?.startDate?.lte) items = items.filter((c) => !c.startDate || c.startDate <= where.startDate.lte);
        if (where?.effectiveDate?.gte) items = items.filter((c) => !c.effectiveDate || c.effectiveDate >= where.effectiveDate.gte);
        if (orderBy?.id === 'desc') items.sort((a, b) => b.id - a.id);
        if (take) items = items.slice(0, take);
        return items;
      },
      findUnique: async ({ where }: any) => {
        return db.cufd.find((c) => c.id === where.id) ?? null;
      },
    },
    $transaction: async (fnOrArray: any) => {
      if (Array.isArray(fnOrArray)) {
        return Promise.all(fnOrArray);
      }
      return fnOrArray(buildPrisma(db));
    },
  };
}

function makeService(db: DbState): SignificantEventService {
  const prisma = buildPrisma(db) as never;
  const mockSiatEmision = {
    registroEventoSignificativo: async () => ({ transaccion: true, codigoRecepcionEventoSignificativo: 'EVT-001' }),
    recepcionPaqueteFactura: async () => ({ transaccion: true, codigoEstado: 906, codigoRecepcion: 'REC-001' }),
    validacionRecepcionPaqueteFactura: async () => ({ transaccion: true, codigoEstado: 907, codigoRecepcion: 'VAL-001' }),
    verificacionEstadoFactura: async () => ({ transaccion: true, codigoEstado: 690, codigoDescripcion: 'VALIDA' }),
    prepararPaqueteFacturas: (xmls: string[]) => ({
      archivo: 'base64data',
      hashArchivo: 'sha256hash',
      cantidadFacturas: xmls.length,
    }),
  } as never;
  const service = new SignificantEventService(prisma, mockSiatEmision);
  // Los tests no escriben XMLs reales en disco; el paquete usa stubs.
  (service as unknown as { readInvoiceXml: (url: string, label: string | number) => string }).readInvoiceXml =
    () => '<factura/>';
  return service;
}

describe('SignificantEventService', () => {
  describe('findAll', () => {
    it('retorna todos los eventos con su reasonEvent', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      const result = await service.findAll();
      expect(result).toHaveLength(1);
      expect(result[0].reasonEvent?.description).toBe('CORTE DEL SERVICIO DE INTERNET');
    });

    it('incluye facturas vinculadas', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
        { id: 2, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 101 },
      ];
      const service = makeService(db);
      const result = await service.findAll();
      expect(result[0].invoices).toHaveLength(2);
    });
  });

  describe('findById', () => {
    it('retorna evento por id', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 5, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      const result = await service.findById(5);
      expect(result.id).toBe(5);
    });

    it('lanza NotFoundException si no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.findById(999)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('findEnabled', () => {
    it('solo retorna eventos con state=1', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
        { id: 2, number: '2', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 0 },
      ];
      const service = makeService(db);
      const result = await service.findEnabled();
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(1);
    });
  });

  describe('findOrCreateActiveEvent', () => {
    it('crea el evento con el CUFD de evento recibido', async () => {
      const db = createFakeDb();
      const service = makeService(db);

      const result = await service.findOrCreateActiveEvent({
        reasonEventId: 2,
        branchOfficeId: 1,
        pointSaleId: 1,
        sectorDocumentId: 1,
        nowDate: new Date('2025-06-01T10:00:00Z'),
        cufdEvent: 'CUFD-EVENTO-001',
      });

      expect(result.cufdEvent).toBe('CUFD-EVENTO-001');
      expect(result.reasonEventCode).toBe('1');
      expect(result.startDate).toEqual(new Date('2025-06-01T10:00:00Z'));
      expect(result.endDate).toBeNull();
      expect(result.number).toBe('1');
    });

    it('elige el CUFD que cubre la fecha del evento si no se recibe uno', async () => {
      const db = createFakeDb();
      db.cufd = [
        {
          id: 3,
          code: 'CUFD-CUBRE',
          state: 1,
          branchOfficeId: 1,
          pointSaleId: 1,
          startDate: new Date('2025-05-31T00:00:00Z'),
          effectiveDate: new Date('2025-06-02T00:00:00Z'),
        },
      ];
      const service = makeService(db);

      const result = await service.findOrCreateActiveEvent({
        reasonEventId: 2,
        branchOfficeId: 1,
        pointSaleId: 1,
        sectorDocumentId: 1,
        nowDate: new Date('2025-06-01T10:00:00Z'),
      });

      expect(result.cufdEvent).toBe('CUFD-CUBRE');
    });

    it('falla si ningún CUFD cubre la fecha del evento', async () => {
      const db = createFakeDb();
      db.cufd = [
        {
          id: 3,
          code: 'CUFD-VIEJO',
          state: 1,
          branchOfficeId: 1,
          pointSaleId: 1,
          startDate: new Date('2025-01-01T00:00:00Z'),
          effectiveDate: new Date('2025-01-02T00:00:00Z'),
        },
      ];
      const service = makeService(db);

      await expect(
        service.findOrCreateActiveEvent({
          reasonEventId: 2,
          branchOfficeId: 1,
          pointSaleId: 1,
          sectorDocumentId: 1,
          nowDate: new Date('2025-06-01T10:00:00Z'),
        }),
      ).rejects.toThrow(/No hay un CUFD vigente para la fecha del evento/);
    });

    it('reutiliza el evento activo sin sobrescribir su CUFD', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 7, number: '3', code: null, startDate: '2025-05-01', endDate: null, transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-ORIGINAL', cufd: null, reasonEventCode: '1', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 2, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: 1, state: 1 },
      ];
      const service = makeService(db);

      const result = await service.findOrCreateActiveEvent({
        reasonEventId: 2,
        branchOfficeId: 1,
        pointSaleId: 1,
        cufdEvent: 'CUFD-NUEVO',
      });

      expect(result.id).toBe(7);
      expect(result.cufdEvent).toBe('CUFD-ORIGINAL');
      expect(db.significantEvents).toHaveLength(1);
    });
  });

  describe('create', () => {
    it('crea un evento con cufdId válido y asigna cufdEvent y cufdEventId', async () => {
      const db = createFakeDb();
      db.cufd = [
        {
          id: 5,
          code: 'CUFD-VIGENTE-123',
          state: 1,
          branchOfficeId: 1,
          pointSaleId: 1,
          startDate: new Date('2025-06-01T00:00:00'),
          effectiveDate: new Date('2025-06-02T00:00:00'),
        },
      ];
      const service = makeService(db);
      const result = await service.create({
        reasonEventId: 1,
        startDate: '2025-06-01T08:00:00',
        endDate: '2025-06-01T12:00:00',
        branchOfficeId: 1,
        pointSaleId: 1,
        cufdId: 5,
      });
      expect(result.cufdEvent).toBe('CUFD-VIGENTE-123');
      expect((result as any).cufdEventId).toBe(5);
    });

    it('rechaza si la fecha de inicio es anterior a la fecha de inicio del CUFD', async () => {
      const db = createFakeDb();
      db.cufd = [
        {
          id: 5,
          code: 'CUFD-VIGENTE-123',
          state: 1,
          branchOfficeId: 1,
          pointSaleId: 1,
          startDate: new Date('2025-06-01T10:00:00'),
          effectiveDate: new Date('2025-06-02T00:00:00'),
        },
      ];
      const service = makeService(db);
      await expect(
        service.create({
          reasonEventId: 1,
          startDate: '2025-06-01T08:00:00',
          endDate: '2025-06-01T12:00:00',
          branchOfficeId: 1,
          pointSaleId: 1,
          cufdId: 5,
        }),
      ).rejects.toThrow('Fecha Inicio debe ser superior o igual a la Fecha del Cufd');
    });

    it('rechaza si la fecha fin es posterior a la fecha fin del CUFD', async () => {
      const db = createFakeDb();
      db.cufd = [
        {
          id: 5,
          code: 'CUFD-VIGENTE-123',
          state: 1,
          branchOfficeId: 1,
          pointSaleId: 1,
          startDate: new Date('2025-06-01T00:00:00'),
          effectiveDate: new Date('2025-06-01T10:00:00'),
        },
      ];
      const service = makeService(db);
      await expect(
        service.create({
          reasonEventId: 1,
          startDate: '2025-06-01T08:00:00',
          endDate: '2025-06-01T12:00:00',
          branchOfficeId: 1,
          pointSaleId: 1,
          cufdId: 5,
        }),
      ).rejects.toThrow('Fecha Fin debe ser inferior o igual a la Fecha Fin del Cufd');
    });

    it('incrementa el número del evento', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '5', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      const result = await service.create({
        reasonEventId: 1,
        startDate: '2025-06-01T00:00:00',
        endDate: '2025-06-30T23:59:59',
        branchOfficeId: 1,
        pointSaleId: 1,
      });
      expect(result.number).toBe('6');
    });

    it('lanza error si reasonEventId falta', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(
        service.create({ reasonEventId: 0, startDate: '2025-06-01', endDate: '2025-06-30', branchOfficeId: 1, pointSaleId: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si fechas faltan', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(
        service.create({ reasonEventId: 1, startDate: '', endDate: '2025-06-30', branchOfficeId: 1, pointSaleId: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si endDate <= startDate', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(
        service.create({ reasonEventId: 1, startDate: '2025-06-30', endDate: '2025-06-01', branchOfficeId: 1, pointSaleId: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si reasonEvent no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(
        service.create({ reasonEventId: 999, startDate: '2025-06-01', endDate: '2025-06-30', branchOfficeId: 1, pointSaleId: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si branchOffice no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(
        service.create({ reasonEventId: 1, startDate: '2025-06-01', endDate: '2025-06-30', branchOfficeId: 999, pointSaleId: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si punto de venta no encontrado para la sucursal', async () => {
      const db = createFakeDb();
      db.pointSales = [];
      const service = makeService(db);
      await expect(
        service.create({ reasonEventId: 1, startDate: '2025-06-01', endDate: '2025-06-30', branchOfficeId: 1, pointSaleId: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('crea evento con contingencyId y vincula', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      const result = await service.create({
        reasonEventId: 1,
        startDate: '2025-06-01T00:00:00',
        endDate: '2025-06-30T23:59:59',
        branchOfficeId: 1,
        pointSaleId: 1,
        contingencyId: 1,
      });
      expect(result.id).toBeDefined();
      expect(db.significantEventContingencies).toHaveLength(1);
      expect(db.significantEventContingencies[0].contingencyId).toBe(1);
    });

    it('lanza error si contingencyId no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(
        service.create({ reasonEventId: 1, startDate: '2025-06-01', endDate: '2025-06-30', branchOfficeId: 1, pointSaleId: 1, contingencyId: 999 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('crea evento sin contingencyId', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      const result = await service.create({
        reasonEventId: 1,
        startDate: '2025-06-01T00:00:00',
        endDate: '2025-06-30T23:59:59',
        branchOfficeId: 1,
        pointSaleId: 1,
      });
      expect(result.id).toBeDefined();
      expect(db.significantEventContingencies).toHaveLength(0);
    });
  });

  describe('update', () => {
    it('actualiza fechas y cufdEvent', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      const result = await service.update(1, {
        startDate: '2025-07-01',
        endDate: '2025-07-31',
        cufdEvent: 'CUFD-001',
      });
      expect(new Date(result.startDate).toISOString().slice(0, 10)).toBe('2025-07-01');
      expect(new Date(result.endDate as unknown as string).toISOString().slice(0, 10)).toBe('2025-07-31');
      expect(result.cufdEvent).toBe('CUFD-001');
    });

    it('lanza error si endDate <= startDate en actualización', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      await expect(
        service.update(1, { startDate: '2025-07-31', endDate: '2025-07-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si evento no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.update(999, { startDate: '2025-07-01' })).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('marca evento como inactivo (soft delete)', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      await service.remove(1);
      expect(db.significantEvents[0].state).toBe(0);
    });

    it('lanza error si evento no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.remove(999)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getCufdsByDateRange', () => {
    it('retorna CUFDs vigentes en el rango de fecha para un punto de venta', async () => {
      const db = createFakeDb();
      db.cufd = [
        {
          id: 1,
          code: 'CUFD-MATCH',
          state: 1,
          branchOfficeId: 1,
          pointSaleId: 1,
          startDate: new Date('2025-06-01T00:00:00'),
          effectiveDate: new Date('2025-06-02T00:00:00'),
        },
        {
          id: 2,
          code: 'CUFD-OTHER-PS',
          state: 1,
          branchOfficeId: 1,
          pointSaleId: 2,
          startDate: new Date('2025-06-01T00:00:00'),
          effectiveDate: new Date('2025-06-02T00:00:00'),
        },
      ];
      const service = makeService(db);
      const result = await service.getCufdsByDateRange({
        startDate: '2025-06-01T15:00:00',
        pointSaleId: 1,
        branchOfficeId: 1,
      });
      expect(result).toHaveLength(1);
      expect(result[0].code).toBe('CUFD-MATCH');
    });
  });

  describe('getReasonEvents', () => {
    it('retorna solo reasonEvents habilitados', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      const result = await service.getReasonEvents();
      expect(result).toHaveLength(2);
      expect(result.every((r) => r.state === 1)).toBe(true);
    });
  });

  describe('getContingencies', () => {
    it('retorna solo contingencies habilitadas', async () => {
      const db = createFakeDb();
      db.contingencies = [
        { id: 1, cafc: 'ABC123', state: 1 },
        { id: 2, cafc: 'XYZ789', state: 0 },
      ];
      const service = makeService(db);
      const result = await service.getContingencies();
      expect(result).toHaveLength(1);
      expect(result[0].cafc).toBe('ABC123');
    });
  });

  describe('linkInvoices', () => {
    it('vincula facturas a un evento', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      const result = await service.linkInvoices(1, [100, 101]);
      expect(result.linked).toBe(2);
      expect(db.significantEventInvoices).toHaveLength(2);
    });

    it('lanza error si invoiceIds vacío', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      await expect(service.linkInvoices(1, [])).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si factura no existe', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      await expect(service.linkInvoices(1, [999])).rejects.toBeInstanceOf(BadRequestException);
    });

    it('no duplica vinculación existente (upsert)', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
      ];
      const service = makeService(db);
      const result = await service.linkInvoices(1, [100]);
      expect(result.linked).toBe(1);
      expect(db.significantEventInvoices).toHaveLength(1);
    });
  });

  describe('unlinkInvoices', () => {
    it('desvincula facturas de un evento', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
        { id: 2, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 101 },
      ];
      const service = makeService(db);
      const result = await service.unlinkInvoices(1, [100]);
      expect(result.unlinked).toBe(1);
      expect(db.significantEventInvoices).toHaveLength(1);
      expect(db.significantEventInvoices[0].invoiceId).toBe(101);
    });

    it('lanza error si invoiceIds vacío', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: null, cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      await expect(service.unlinkInvoices(1, [])).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('sendInvoiceSignificantEvent', () => {
    it('marca facturas pendientes del pivot como sincronizadas', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: 'EVT-001', startDate: '2025-01-01', endDate: '2025-01-31', transaction: true, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-001', cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
        { id: 2, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 101 },
        { id: 3, state: 1, synchronizedSiat: 1, significantEventId: 1, invoiceId: 102 },
      ];
      db.invoices = [
        { id: 100, invoiceDate: '2025-01-15T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 2, urlXml: 'facturas/1/100' },
        { id: 101, invoiceDate: '2025-01-16T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 2, urlXml: 'facturas/1/101' },
        { id: 102, invoiceDate: '2025-01-17T10:00:00', reasonEventCode: '1', state: 'V', synchronizedSiat: 1, urlXml: 'facturas/1/102' },
      ];
      const service = makeService(db);
      const result = await service.sendInvoiceSignificantEvent(1);
      expect(result.transaccion).toBe(true);
      expect(result.mensaje).toContain('2 facturas sincronizadas');
      expect(result.codigos).toEqual([100, 101]);
    });

    it('retorna mensaje si no hay facturas pendientes en el pivot', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: 'EVT-001', startDate: '2025-01-01', endDate: '2025-01-31', transaction: true, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-001', cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 1, significantEventId: 1, invoiceId: 100 },
      ];
      db.invoices = [
        { id: 100, invoiceDate: '2025-01-15T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 1 },
      ];
      const service = makeService(db);
      const result = await service.sendInvoiceSignificantEvent(1);
      expect(result.transaccion).toBe(true);
      expect(result.mensaje).toBe('No hay facturas pendientes de sincronización');
    });

    it('lanza error si evento no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.sendInvoiceSignificantEvent(999)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('actualiza synchronizedSiat en invoices y en el pivot', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: 'EVT-001', startDate: '2025-01-01', endDate: '2025-01-31', transaction: true, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-001', cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
      ];
      db.invoices = [
        { id: 100, invoiceDate: '2025-01-15T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 2, urlXml: 'facturas/1/100' },
      ];
      const service = makeService(db);
      await service.sendInvoiceSignificantEvent(1);
      expect(db.invoices[0].synchronizedSiat).toBe(1);
      expect(db.significantEventInvoices[0].synchronizedSiat).toBe(1);
    });

    it('registra evento si no está registrado', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: '2025-01-31', transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-001', cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
      ];
      db.invoices = [
        { id: 100, invoiceDate: '2025-01-15T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 2, urlXml: 'facturas/1/100' },
      ];
      const service = makeService(db);
      const result = await service.sendInvoiceSignificantEvent(1);
      expect(result.transaccion).toBe(true);
      expect(db.significantEvents[0].transaction).toBe(true);
      expect(db.significantEvents[0].code).toBe('EVT-001');
    });

    it('cierra el evento con la última factura + 1s y guarda el CUFD usado', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: null, startDate: '2025-01-01', endDate: null, transaction: false, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-EVENTO', cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
      ];
      db.invoices = [
        { id: 100, invoiceDate: '2025-01-15T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 2, urlXml: 'facturas/1/100' },
      ];

      let registro: Record<string, unknown> | undefined;
      const service = makeService(db);
      (service as unknown as { siatEmision: Record<string, unknown> }).siatEmision =
        {
          registroEventoSignificativo: async (params: Record<string, unknown>) => {
            registro = params;
            return { transaccion: true, codigoRecepcionEventoSignificativo: 'EVT-001' };
          },
          recepcionPaqueteFactura: async () => ({ transaccion: true, codigoEstado: 906, codigoRecepcion: 'REC-001' }),
          validacionRecepcionPaqueteFactura: async () => ({ transaccion: true, codigoEstado: 907, codigoRecepcion: 'VAL-001' }),
          prepararPaqueteFacturas: (xmls: string[]) => ({ archivo: 'x', hashArchivo: 'y', cantidadFacturas: xmls.length }),
        };

      await service.sendInvoiceSignificantEvent(1);

      expect(db.significantEvents[0].endDate).toEqual(new Date('2025-01-15T10:00:01'));
      expect(db.significantEvents[0].cufd).toBe('CUFD-NEW');
      expect(registro?.fechaHoraFinEvento).toBe('2025-01-15T10:00:01.461');
      expect(registro?.cufdEvento).toBe('CUFD-EVENTO');
    });

    it('envía el CAFC vinculado al evento en la recepción del paquete', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: 'EVT-001', startDate: '2025-01-01', endDate: '2025-01-31', transaction: true, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-001', cufd: null, reasonEventCode: '5', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
      ];
      db.invoices = [
        { id: 100, invoiceDate: '2025-01-15T10:00:00', reasonEventCode: '5', state: 'V', synchronizedSiat: 2, urlXml: 'facturas/1/100' },
      ];
      db.contingencies = [{ id: 1, cafc: 'ABC123DEF456G', state: 1 }];
      db.significantEventContingencies = [{ id: 1, significantEventId: 1, contingencyId: 1 }];

      let recepcion: Record<string, unknown> | undefined;
      const service = makeService(db);
      const siat = (service as unknown as { siatEmision: Record<string, any> }).siatEmision;
      siat.recepcionPaqueteFactura = async (params: Record<string, unknown>) => {
        recepcion = params;
        return { transaccion: true, codigoEstado: 906, codigoRecepcion: 'REC-001' };
      };

      await service.sendInvoiceSignificantEvent(1);
      expect(recepcion?.cafc).toBe('ABC123DEF456G');
    });

    it('crea InvoicePackageReception y validación', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: 'EVT-001', startDate: '2025-01-01', endDate: '2025-01-31', transaction: true, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-001', cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
      ];
      db.invoices = [
        { id: 100, invoiceDate: '2025-01-15T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 2, urlXml: 'facturas/1/100' },
      ];
      db.invoicePackageReceptions = [];
      db.validations = [];
      const service = makeService(db);
      await service.sendInvoiceSignificantEvent(1);
      expect(db.invoicePackageReceptions).toHaveLength(1);
      expect(db.invoicePackageReceptions[0].transaction).toBe(true);
      expect(db.invoicePackageReceptions[0].receptionCode).toBe('REC-001');
      expect(db.validations).toHaveLength(1);
      expect(db.validations[0].transaction).toBe(true);
    });

    it('no marca las facturas como sincronizadas si la validación falla', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: 'EVT-001', startDate: '2025-01-01', endDate: '2025-01-31', transaction: true, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-001', cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: 2, significantEventId: 1, invoiceId: 100 },
      ];
      db.invoices = [
        { id: 100, invoiceDate: '2025-01-15T10:00:00', reasonEventCode: '9', state: 'V', synchronizedSiat: 2, urlXml: 'facturas/1/100' },
      ];

      const service = makeService(db);
      const siat = (service as unknown as { siatEmision: Record<string, any> }).siatEmision;
      siat.validacionRecepcionPaqueteFactura = async () => ({
        transaccion: false,
        codigoEstado: 902,
        codigoDescripcion: 'RECHAZADA',
      });

      await expect(service.sendInvoiceSignificantEvent(1)).rejects.toThrow(/no fue validado/);
      expect(db.invoices[0].synchronizedSiat).toBe(2);
      expect(db.significantEventInvoices[0].synchronizedSiat).toBe(2);
      expect(db.validations).toHaveLength(0);
    });
  });

  describe('verifySignificantEventInvoice', () => {
    const eventWithInvoice = (sync = 2) => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: 'EVT-001', startDate: '2025-01-01', endDate: '2025-01-31', transaction: true, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-001', cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      db.significantEventInvoices = [
        { id: 1, state: 1, synchronizedSiat: sync, significantEventId: 1, invoiceId: 100 },
      ];
      db.invoices[0].synchronizedSiat = sync;
      return db;
    };

    it('marca factura y pivote como sincronizadas cuando el SIAT responde 690 (VALIDA)', async () => {
      const db = eventWithInvoice(2);
      const service = makeService(db);

      const result = await service.verifySignificantEventInvoice(1);

      expect(result.verificadas).toBe(1);
      expect(result.sincronizadas).toBe(1);
      expect(result.pendientes).toBe(0);
      expect(result.transactionReceipt).toBe(true);
      expect(db.invoices[0].synchronizedSiat).toBe(1);
      expect(db.significantEventInvoices[0].synchronizedSiat).toBe(1);
      expect(db.significantEvents[0].transactionReceipt).toBe('1');
    });

    it('deja la factura pendiente y no cierra la recepción si el SIAT la rechaza', async () => {
      const db = eventWithInvoice(2);
      const service = makeService(db);
      const siat = (service as unknown as { siatEmision: Record<string, any> }).siatEmision;
      siat.verificacionEstadoFactura = async () => ({
        transaccion: false,
        codigoEstado: 902,
        codigoDescripcion: 'RECHAZADA',
      });

      const result = await service.verifySignificantEventInvoice(1);

      expect(result.sincronizadas).toBe(0);
      expect(result.pendientes).toBe(1);
      expect(result.transactionReceipt).toBe(false);
      expect(db.invoices[0].synchronizedSiat).toBe(2);
      expect(db.significantEventInvoices[0].synchronizedSiat).toBe(2);
      expect(db.significantEvents[0].transactionReceipt).toBeNull();
    });

    it('envía al SIAT los datos de la factura y el CUFD/CUIS vigentes', async () => {
      const db = eventWithInvoice(2);
      const service = makeService(db);
      let captured: Record<string, unknown> | undefined;
      const siat = (service as unknown as { siatEmision: Record<string, any> }).siatEmision;
      siat.verificacionEstadoFactura = async (params: Record<string, unknown>) => {
        captured = params;
        return { transaccion: true, codigoEstado: 690, codigoDescripcion: 'VALIDA' };
      };

      await service.verifySignificantEventInvoice(1);

      expect(captured?.cuf).toBe('CUF-100');
      expect(captured?.cufd).toBe('CUFD-NEW');
      expect(captured?.cuis).toBe('CUIS-001');
      expect(captured?.codigoDocumentoSector).toBe(1);
      expect(captured?.codigoEmision).toBe(1);
      expect(captured?.tipoFacturaDocumento).toBe(1);
      expect(captured?.codigoPuntoVenta).toBe(1);
      expect(captured?.codigoSucursal).toBe(1);
    });

    it('mantiene el estado si la consulta al SIAT falla (error de red)', async () => {
      const db = eventWithInvoice(1);
      const service = makeService(db);
      const siat = (service as unknown as { siatEmision: Record<string, any> }).siatEmision;
      siat.verificacionEstadoFactura = async () => {
        throw new Error('SIAT sin conexión');
      };

      const result = await service.verifySignificantEventInvoice(1);

      expect(result.results[0].error).toContain('sin conexión');
      expect(db.invoices[0].synchronizedSiat).toBe(1);
      expect(db.significantEventInvoices[0].synchronizedSiat).toBe(1);
    });

    it('lanza error si el evento no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.verifySignificantEventInvoice(999)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lanza error si el evento no tiene facturas vinculadas', async () => {
      const db = createFakeDb();
      db.significantEvents = [
        { id: 1, number: '1', code: 'EVT-001', startDate: '2025-01-01', endDate: '2025-01-31', transaction: true, transactionReceipt: null, transactionValidation: null, cufdEvent: 'CUFD-001', cufd: null, reasonEventCode: '9', branchOfficeCode: '1', pointSaleCode: '1', reasonEventId: 1, branchOfficeId: 1, pointSaleId: 1, sectorDocumentId: null, state: 1 },
      ];
      const service = makeService(db);
      await expect(service.verifySignificantEventInvoice(1)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si no hay CUFD vigente', async () => {
      const db = eventWithInvoice(2);
      db.cufd = [];
      const service = makeService(db);
      await expect(service.verifySignificantEventInvoice(1)).rejects.toThrow(/Cufd caducado/);
    });
  });
});

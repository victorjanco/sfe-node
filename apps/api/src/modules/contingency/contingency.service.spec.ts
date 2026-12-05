import { describe, expect, it } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ContingencyService } from './contingency.service';

type FakeContingency = {
  id: number;
  number: number;
  cafc: string;
  amount: number;
  quantityInit: number;
  quantityFinish: number;
  effectiveDate: Date;
  state: number;
  activityId: number;
  sectorDocumentId: number;
  branchOfficeId: number;
};

type DbState = {
  contingencies: FakeContingency[];
  activities: { id: number; description: string; caebCode: string; state: number }[];
  sectorDocuments: { id: number; classifierCode: string; description: string; state: number }[];
  branchOffices: { id: number; code: number; name: string; nit: string }[];
  nextId: number;
};

function createFakeDb(): DbState {
  return {
    contingencies: [],
    activities: [
      { id: 1, description: 'VENTA AL POR MENOR', caebCode: '47890', state: 1 },
      { id: 2, description: 'SERVICIOS DE CONSULTORIA', caebCode: '70200', state: 1 },
    ],
    sectorDocuments: [
      { id: 1, classifierCode: '1', description: 'FACTURA COMPRA VENTA', state: 1 },
      { id: 2, classifierCode: '2', description: 'FACTURA SERVICIOS', state: 1 },
    ],
    branchOffices: [
      { id: 1, code: 1, name: 'SUCURSAL PRINCIPAL', nit: '123456789' },
      { id: 2, code: 2, name: 'SUCURSAL SECUNDARIA', nit: '987654321' },
    ],
    nextId: 10,
  };
}

function matchesWhere(item: FakeContingency, where: any = {}): boolean {
  if (where.state !== undefined && item.state !== where.state) return false;
  if (where.branchOfficeId !== undefined && item.branchOfficeId !== where.branchOfficeId) return false;
  if (where.sectorDocumentId !== undefined && item.sectorDocumentId !== where.sectorDocumentId) return false;
  if (where.effectiveDate?.gte && item.effectiveDate < where.effectiveDate.gte) return false;
  if (where.effectiveDate?.lt && item.effectiveDate >= where.effectiveDate.lt) return false;
  return true;
}

function withRelations(db: DbState, item: FakeContingency) {
  return {
    ...item,
    activity: db.activities.find((a) => a.id === item.activityId) ?? null,
    sectorDocument: db.sectorDocuments.find((s) => s.id === item.sectorDocumentId) ?? null,
    branchOffice: db.branchOffices.find((b) => b.id === item.branchOfficeId) ?? null,
  };
}

function buildPrisma(db: DbState) {
  const findMany = async ({ where, orderBy, take, include }: any) => {
    let items = db.contingencies.filter((c) => matchesWhere(c, where));
    if (orderBy?.id === 'desc') items.sort((a, b) => b.id - a.id);
    if (orderBy?.number === 'desc') items.sort((a, b) => b.number - a.number);
    if (take) items = items.slice(0, take);
    return include ? items.map((c) => withRelations(db, c)) : items;
  };

  return {
    contingency: {
      findMany,
      findFirst: async ({ where, include }: any) => {
        const item = db.contingencies.find((c) => matchesWhere(c, where));
        if (!item) return null;
        return include ? withRelations(db, item) : item;
      },
      findUnique: async ({ where, include }: any) => {
        const item = db.contingencies.find((c) => c.id === where.id);
        if (!item) return null;
        return include ? withRelations(db, item) : item;
      },
      create: async ({ data }: any) => {
        const item: FakeContingency = { id: db.nextId++, ...data, state: 1 };
        db.contingencies.push(item);
        return item;
      },
      update: async ({ where, data }: any) => {
        const idx = db.contingencies.findIndex((c) => c.id === where.id);
        if (idx === -1) throw new Error('contingency not found');
        db.contingencies[idx] = { ...db.contingencies[idx], ...data };
        return db.contingencies[idx];
      },
    },
    activity: {
      findUnique: async ({ where }: any) => db.activities.find((a) => a.id === where.id) ?? null,
    },
    sectorDocument: {
      findUnique: async ({ where }: any) => db.sectorDocuments.find((s) => s.id === where.id) ?? null,
    },
    branchOffice: {
      findUnique: async ({ where }: any) => db.branchOffices.find((b) => b.id === where.id) ?? null,
    },
  };
}

function makeService(db: DbState): ContingencyService {
  const prisma = buildPrisma(db) as never;
  return new ContingencyService(prisma);
}

const baseCreate = {
  cafc: '10144DB5E5C1E',
  quantityInit: 2001,
  quantityFinish: 3000,
  effectiveDate: '2026-12-15',
  activityId: 1,
  sectorDocumentId: 1,
  branchOfficeId: 1,
};

describe('ContingencyService', () => {
  describe('findAll', () => {
    it('retorna todas las contingencias con relaciones', async () => {
      const db = createFakeDb();
      db.contingencies = [
        { id: 1, number: 1, cafc: 'ABC-123', amount: 500, quantityInit: 1, quantityFinish: 500, effectiveDate: new Date('2025-12-31'), state: 1, activityId: 1, sectorDocumentId: 1, branchOfficeId: 1 },
      ];
      const service = makeService(db);
      const result = await service.findAll();
      expect(result).toHaveLength(1);
      expect(result[0].activity?.description).toBe('VENTA AL POR MENOR');
      expect(result[0].branchOffice?.name).toBe('SUCURSAL PRINCIPAL');
    });
  });

  describe('findById', () => {
    it('retorna contingencia por id', async () => {
      const db = createFakeDb();
      db.contingencies = [
        { id: 5, number: 1, cafc: 'XYZ-789', amount: 1000, quantityInit: 2001, quantityFinish: 3000, effectiveDate: new Date('2025-12-31'), state: 1, activityId: 1, sectorDocumentId: 1, branchOfficeId: 1 },
      ];
      const service = makeService(db);
      const result = await service.findById(5);
      expect(result.id).toBe(5);
      expect(result.cafc).toBe('XYZ-789');
    });

    it('lanza NotFoundException si no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.findById(999)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('findEnabled', () => {
    it('solo retorna contingencias con state=1', async () => {
      const db = createFakeDb();
      db.contingencies = [
        { id: 1, number: 1, cafc: 'A', amount: 100, quantityInit: 1, quantityFinish: 100, effectiveDate: new Date(), state: 1, activityId: 1, sectorDocumentId: 1, branchOfficeId: 1 },
        { id: 2, number: 2, cafc: 'B', amount: 200, quantityInit: 101, quantityFinish: 300, effectiveDate: new Date(), state: 0, activityId: 1, sectorDocumentId: 1, branchOfficeId: 1 },
      ];
      const service = makeService(db);
      const result = await service.findEnabled();
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(1);
    });
  });

  describe('create', () => {
    it('crea la contingencia y deriva amount del rango', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      const result = await service.create({ ...baseCreate });
      expect(result.id).toBeDefined();
      expect(result.number).toBe(1);
      expect(result.cafc).toBe('10144DB5E5C1E');
      expect(result.quantityInit).toBe(2001);
      expect(result.quantityFinish).toBe(3000);
      expect(result.amount).toBe(1000);
      expect(result.state).toBe(1);
    });

    it('incrementa el número por sucursal', async () => {
      const db = createFakeDb();
      db.contingencies = [
        { id: 1, number: 5, cafc: 'A', amount: 100, quantityInit: 1, quantityFinish: 100, effectiveDate: new Date(), state: 1, activityId: 1, sectorDocumentId: 2, branchOfficeId: 1 },
      ];
      const service = makeService(db);
      const result = await service.create({ ...baseCreate, cafc: 'CAFC-002', quantityInit: 3001, quantityFinish: 3100 });
      expect(result.number).toBe(6);
    });

    it('rechaza cafc vacío', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.create({ ...baseCreate, cafc: '' })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza effectiveDate vacío', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.create({ ...baseCreate, effectiveDate: '' })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza un rango invertido', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(
        service.create({ ...baseCreate, quantityInit: 3000, quantityFinish: 2001 }),
      ).rejects.toThrow('quantityFinish no puede ser menor que quantityInit');
    });

    it('rechaza amount que no coincide con el rango', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.create({ ...baseCreate, amount: 500 })).rejects.toThrow(
        'amount (500) debe coincidir con el rango autorizado (1000)',
      );
    });

    it('rechaza un segundo CAFC vigente para el mismo documento sector', async () => {
      const db = createFakeDb();
      db.contingencies = [
        { id: 1, number: 1, cafc: 'VIGENTE', amount: 100, quantityInit: 1, quantityFinish: 100, effectiveDate: new Date('2099-01-01'), state: 1, activityId: 1, sectorDocumentId: 1, branchOfficeId: 1 },
      ];
      const service = makeService(db);
      await expect(service.create({ ...baseCreate })).rejects.toThrow(
        'Existe un CAFC vigente para este Documento Sector',
      );
    });

    it('lanza error si activity no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.create({ ...baseCreate, activityId: 999 })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si sectorDocument no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.create({ ...baseCreate, sectorDocumentId: 999 })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanza error si branchOffice no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.create({ ...baseCreate, branchOfficeId: 999 })).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('update', () => {
    it('actualiza cafc, amount y rango', async () => {
      const db = createFakeDb();
      db.contingencies = [
        { id: 1, number: 1, cafc: 'OLD', amount: 100, quantityInit: 1, quantityFinish: 100, effectiveDate: new Date('2025-01-01'), state: 1, activityId: 1, sectorDocumentId: 1, branchOfficeId: 1 },
      ];
      const service = makeService(db);
      const result = await service.update(1, { cafc: 'NEW', amount: 999, quantityInit: 2001, quantityFinish: 3000 });
      expect(result.cafc).toBe('NEW');
      expect(result.amount).toBe(999);
      expect(result.quantityInit).toBe(2001);
      expect(result.quantityFinish).toBe(3000);
    });

    it('rechaza un rango inválido', async () => {
      const db = createFakeDb();
      db.contingencies = [
        { id: 1, number: 1, cafc: 'A', amount: 100, quantityInit: 1, quantityFinish: 100, effectiveDate: new Date('2025-01-01'), state: 1, activityId: 1, sectorDocumentId: 1, branchOfficeId: 1 },
      ];
      const service = makeService(db);
      await expect(service.update(1, { quantityInit: 50, quantityFinish: 10 })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('lanza NotFoundException si no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.update(999, { cafc: 'X' })).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('marca contingencia como inactiva (soft delete)', async () => {
      const db = createFakeDb();
      db.contingencies = [
        { id: 1, number: 1, cafc: 'A', amount: 100, quantityInit: 1, quantityFinish: 100, effectiveDate: new Date(), state: 1, activityId: 1, sectorDocumentId: 1, branchOfficeId: 1 },
      ];
      const service = makeService(db);
      const result = await service.remove(1);
      expect(result.message).toBe('Contingencia deshabilitada');
      expect(db.contingencies[0].state).toBe(0);
    });

    it('lanza NotFoundException si no existe', async () => {
      const db = createFakeDb();
      const service = makeService(db);
      await expect(service.remove(999)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});

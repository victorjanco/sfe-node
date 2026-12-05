import { describe, expect, it, vi } from 'vitest';
import { SiatService } from './siat.service';

function makeService(opts: {
  existing?: Record<string, unknown> | null;
  enabled?: boolean;
  resp?: Record<string, unknown>;
} = {}) {
  const prisma: any = {
    pointSale: { findUnique: async () => ({ id: 1, pointSaleCode: 0 }) },
    branchOffice: { findUnique: async () => ({ id: 1, code: 0, address: 'Calle 1' }) },
    cuis: {
      findFirst: async () => opts.existing ?? null,
      create: vi.fn(async ({ data }: any) => ({ id: 10, ...data })),
    },
  };
  const config = { get: async () => ({ enabled: opts.enabled ?? false }) };
  const soap = { solicitudCuis: vi.fn(async () => opts.resp ?? {}) };
  const service = new SiatService(prisma, config as never, soap as never);
  return { service, prisma, soap };
}

describe('SiatService · solicitarCuis', () => {
  it('devuelve el CUIS vigente cuando se permite reutilizarlo', async () => {
    const existing = { id: 3, code: 'CUIS-OK' };
    const { service, prisma, soap } = makeService({ existing });
    const create = vi.spyOn(prisma.cuis, 'create');

    const result = await service.solicitarCuis({
      pointSaleId: 1,
      branchOfficeId: 1,
      reuseExisting: true,
    });

    expect(result).toBe(existing);
    expect(soap.solicitudCuis).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('rechaza la solicitud manual si ya existe un CUIS vigente', async () => {
    const { service, soap } = makeService({ existing: { id: 3, code: 'CUIS-OK' } });

    await expect(
      service.solicitarCuis({ pointSaleId: 1, branchOfficeId: 1 }),
    ).rejects.toThrow(/Existe un CUIS vigente/);
    expect(soap.solicitudCuis).not.toHaveBeenCalled();
  });

  it('genera un CUIS local cuando el SIAT está deshabilitado', async () => {
    const { service } = makeService({ enabled: false });

    const result = await service.solicitarCuis({ pointSaleId: 1, branchOfficeId: 1 });

    expect(result.code).toMatch(/^[0-9A-F]{8}$/);
    expect(result.state).toBe(1);
    expect(result.transaction).toBe(true);
    expect(result.effectiveDate.getTime()).toBeGreaterThan(Date.now() + 300 * 24 * 3600 * 1000);
  });

  it('persiste la vigencia devuelta por el SIAT', async () => {
    const fechaVigencia = '2027-12-31T23:59:59.000-04:00';
    const { service, soap } = makeService({
      enabled: true,
      resp: { codigo: 'ABC12345', fechaVigencia, transaccion: true },
    });

    const result = await service.solicitarCuis({ pointSaleId: 1, branchOfficeId: 1 });

    expect(soap.solicitudCuis).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: true }),
      { codigoPuntoVenta: 0, codigoSucursal: 0 },
    );
    expect(result.code).toBe('ABC12345');
    expect(result.effectiveDate).toEqual(new Date(fechaVigencia));
  });

  it('falla si el SIAT no devuelve código o vigencia', async () => {
    const missingCode = makeService({ enabled: true, resp: { fechaVigencia: '2027-12-31T00:00:00Z' } });
    await expect(
      missingCode.service.solicitarCuis({ pointSaleId: 1, branchOfficeId: 1 }),
    ).rejects.toThrow(/no devolvió código/);

    const missingDate = makeService({ enabled: true, resp: { codigo: 'ABC12345' } });
    await expect(
      missingDate.service.solicitarCuis({ pointSaleId: 1, branchOfficeId: 1 }),
    ).rejects.toThrow(/no devolvió fechaVigencia/);
  });

  it('usa el cliente transaccional para leer y crear', async () => {
    const client: any = {
      pointSale: { findUnique: vi.fn(async () => ({ id: 1, pointSaleCode: 0 })) },
      branchOffice: { findUnique: vi.fn(async () => ({ id: 1, code: 0, address: 'X' })) },
      cuis: {
        findFirst: vi.fn(async () => null),
        create: vi.fn(async ({ data }: any) => ({ id: 20, ...data })),
      },
    };
    const { service, prisma } = makeService({ enabled: false });

    const result = await service.solicitarCuis(
      { pointSaleId: 1, branchOfficeId: 1, reuseExisting: true },
      client,
    );

    expect(result.id).toBe(20);
    expect(client.cuis.create).toHaveBeenCalled();
    expect(prisma.cuis.create).not.toHaveBeenCalled();
  });
});

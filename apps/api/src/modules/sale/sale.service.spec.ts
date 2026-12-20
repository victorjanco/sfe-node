import { describe, expect, it, vi } from 'vitest';
import { DateTime } from 'luxon';
import { SaleService } from './sale.service';
import {
  EMISSION_OFFLINE,
  EMISSION_ONLINE,
  REASON_EVENT_INACCESIBILIDAD_SIAT,
} from '../../common/siat.constants';

function makeService(verificarComunicacion: () => Promise<unknown>): {
  service: SaleService;
  verificar: ReturnType<typeof vi.fn>;
} {
  const verificar = vi.fn(verificarComunicacion);
  const service = new SaleService(
    null as never,
    { verificarComunicacion: verificar } as never,
    null as never,
    null as never,
    null as never,
    null as never,
  );
  return { service, verificar };
}

/** `applyOfflineFailover` es privado; se prueba por su contrato observable. */
function failover(service: SaleService, emissionType: number, reasonEventCode: string | null) {
  return (service as unknown as {
    applyOfflineFailover: (
      emissionType: number,
      reasonEventCode: string | null,
    ) => Promise<{ emissionType: number; reasonEventCode: string | null }>;
  }).applyOfflineFailover(emissionType, reasonEventCode);
}

describe('SaleService · failover ONLINE → OFFLINE', () => {
  it('mantiene la emisión online cuando el SIAT responde', async () => {
    const { service, verificar } = makeService(async () => ({ transaccion: true }));

    const result = await failover(service, EMISSION_ONLINE, null);

    expect(result).toEqual({ emissionType: EMISSION_ONLINE, reasonEventCode: null });
    expect(verificar).toHaveBeenCalledTimes(1);
  });

  it('conmuta a offline con motivo 2 cuando el SIAT no responde', async () => {
    const { service } = makeService(async () => ({ transaccion: false }));

    const result = await failover(service, EMISSION_ONLINE, null);

    expect(result).toEqual({
      emissionType: EMISSION_OFFLINE,
      reasonEventCode: REASON_EVENT_INACCESIBILIDAD_SIAT,
    });
    expect(REASON_EVENT_INACCESIBILIDAD_SIAT).toBe('2');
  });

  it('conmuta a offline cuando la verificación lanza error de red', async () => {
    const { service } = makeService(async () => {
      throw new Error('SOAP-ERROR: no connection');
    });

    const result = await failover(service, EMISSION_ONLINE, null);

    expect(result.emissionType).toBe(EMISSION_OFFLINE);
    expect(result.reasonEventCode).toBe(REASON_EVENT_INACCESIBILIDAD_SIAT);
  });

  it('no consulta al SIAT ni pisa el motivo cuando ya es offline', async () => {
    const { service, verificar } = makeService(async () => ({ transaccion: true }));

    const result = await failover(service, EMISSION_OFFLINE, '5');

    expect(result).toEqual({ emissionType: EMISSION_OFFLINE, reasonEventCode: '5' });
    expect(verificar).not.toHaveBeenCalled();
  });
});

interface FakePaymentMethod {
  id: number;
  classifierCode: string;
  description: string;
  state: number;
}

/** Filas reales del catálogo SIAT (ids de la BD Laravel). */
const PAYMENT_CATALOG: FakePaymentMethod[] = [
  { id: 68, classifierCode: '1', description: 'EFECTIVO', state: 1 },
  { id: 70, classifierCode: '2', description: 'TARJETA', state: 1 },
  { id: 30, classifierCode: '27', description: 'GIFT-CARD', state: 1 },
  { id: 11, classifierCode: '10', description: 'EFECTIVO-TARJETA', state: 1 },
  { id: 39, classifierCode: '35', description: 'EFECTIVO – GIFT CARD', state: 1 },
  { id: 44, classifierCode: '40', description: 'TARJETA – GIFT', state: 1 },
  { id: 95, classifierCode: '86', description: 'EFECTIVO - TARJETA - GIFT-CARD', state: 1 },
  { id: 200, classifierCode: '7', description: 'TRANSFERENCIA BANCARIA', state: 1 },
];

function fakeTx(catalog: FakePaymentMethod[] = PAYMENT_CATALOG): never {
  return {
    paymentMethodType: {
      findFirst: async ({ where }: { where: { classifierCode?: string; state?: number } }) =>
        catalog.find(
          (m) =>
            (where.classifierCode == null || m.classifierCode === where.classifierCode) &&
            (where.state == null || m.state === where.state),
        ) ?? null,
      findUnique: async ({ where }: { where: { id: number } }) =>
        catalog.find((m) => m.id === where.id) ?? null,
    },
  } as never;
}

function resolveMethod(service: SaleService, tx: never, dto: Record<string, unknown>) {
  return (
    service as unknown as {
      resolvePaymentMethod: (
        tx: never,
        dto: Record<string, unknown>,
      ) => Promise<{ id: number; code: string }>;
    }
  ).resolvePaymentMethod(tx, dto);
}

describe('SaleService · métodos de pago combinados', () => {
  const service = makeService(async () => ({ transaccion: true })).service;

  const combos: Array<[string, Record<string, unknown>, number, string]> = [
    ['EFECTIVO', { check_efectivo: true }, 68, '1'],
    [
      'EFECTIVO-TARJETA',
      { check_efectivo: true, check_tarjeta: true, card_number: '4111111111111111' },
      11,
      '10',
    ],
    ['GIFT-CARD', { check_gift_card: true, gift_card_amount: 50 }, 30, '27'],
    [
      'EFECTIVO – GIFT CARD',
      { check_efectivo: true, check_gift_card: true, gift_card_amount: 50 },
      39,
      '35',
    ],
    [
      'TARJETA – GIFT',
      { check_tarjeta: true, check_gift_card: true, card_number: '4111', gift_card_amount: 50 },
      44,
      '40',
    ],
    [
      'EFECTIVO - TARJETA - GIFT-CARD',
      {
        check_efectivo: true,
        check_tarjeta: true,
        check_gift_card: true,
        card_number: '4111',
        gift_card_amount: 50,
      },
      95,
      '86',
    ],
  ];

  it.each(combos)('resuelve %s', async (_label, dto, id, code) => {
    await expect(resolveMethod(service, fakeTx(), dto)).resolves.toMatchObject({ id, code });
  });

  it('TARJETA sola con número de tarjeta', async () => {
    await expect(
      resolveMethod(service, fakeTx(), { check_tarjeta: true, card_number: '4111111111111111' }),
    ).resolves.toEqual({
      id: 70,
      code: '2',
      cardNumber: '4111111111111111',
      giftCardAmount: 0,
    });
  });

  it('descarta tarjeta/gift card cuando el método no los usa', async () => {
    await expect(
      resolveMethod(service, fakeTx(), {
        check_efectivo: true,
        card_number: '4111',
        gift_card_amount: 50,
      }),
    ).resolves.toEqual({ id: 68, code: '1', cardNumber: null, giftCardAmount: 0 });
  });

  it('OTROS usa el método elegido del catálogo', async () => {
    await expect(
      resolveMethod(service, fakeTx(), { check_otros: true, payment_method_type_id: 200 }),
    ).resolves.toMatchObject({ id: 200, code: '7' });
  });

  it('rechaza tarjeta sin número', async () => {
    await expect(
      resolveMethod(service, fakeTx(), { check_tarjeta: true }),
    ).rejects.toThrow('Debe proporcionar el número de tarjeta');
  });

  it('rechaza gift card sin monto', async () => {
    await expect(
      resolveMethod(service, fakeTx(), { check_gift_card: true }),
    ).rejects.toThrow('Debe proporcionar el monto de la gift card');
  });

  it('rechaza venta sin ningún método de pago', async () => {
    await expect(resolveMethod(service, fakeTx(), {})).rejects.toThrow(
      'Debe seleccionar un método de pago',
    );
  });

  it('rechaza OTROS sin método seleccionado', async () => {
    await expect(
      resolveMethod(service, fakeTx(), { check_otros: true }),
    ).rejects.toThrow('Debe seleccionar un método de pago');
  });

  it('falla con mensaje claro si el catálogo no está sembrado', async () => {
    await expect(
      resolveMethod(service, fakeTx([]), { check_efectivo: true }),
    ).rejects.toThrow(/no configurado/);
  });
});

describe('SaleService · fecha de emisión en contingencia', () => {
  const service = makeService(async () => ({ transaccion: true })).service;
  const nowDate = DateTime.fromISO('2026-11-15T10:30:45.123', { zone: 'America/La_Paz' });
  const fmt = "yyyy-MM-dd'T'HH:mm:ss.SSS";

  function invoiceMoment(saleDate: unknown, reasonEventCode: string | null) {
    return (
      service as unknown as {
        resolveInvoiceMoment: (
          now: DateTime,
          dto: Record<string, unknown>,
          reason: string | null,
        ) => DateTime;
      }
    ).resolveInvoiceMoment(nowDate, { sale_date: saleDate }, reasonEventCode);
  }

  it('usa sale_date con los segundos actuales en los motivos 5, 6 y 7', () => {
    for (const reason of ['5', '6', '7']) {
      expect(invoiceMoment('2026-11-14T08:15', reason).toFormat(fmt)).toBe(
        '2026-11-14T08:15:45.123',
      );
    }
  });

  it('acepta el formato datetime-local con espacio', () => {
    expect(invoiceMoment('2026-11-14 08:15', '5').toFormat(fmt)).toBe(
      '2026-11-14T08:15:45.123',
    );
  });

  it('ignora sale_date en línea o con motivos que no son de contingencia', () => {
    for (const reason of [null, '1', '2', '3', '4']) {
      expect(invoiceMoment('2026-11-14T08:15', reason).equals(nowDate)).toBe(true);
    }
  });

  it('ignora fechas inválidas o futuras', () => {
    expect(invoiceMoment('no-es-fecha', '5').equals(nowDate)).toBe(true);
    expect(invoiceMoment('2026-11-16T08:15', '5').equals(nowDate)).toBe(true);
    expect(invoiceMoment(undefined, '5').equals(nowDate)).toBe(true);
  });
});

describe('SaleService · CAFC y numeración de contingencia', () => {
  const service = makeService(async () => ({ transaccion: true })).service;

  const contingency = {
    id: 1,
    cafc: '10144DB5E5C1E',
    quantityInit: 2001,
    quantityFinish: 3000,
    state: 1,
    branchOfficeId: 1,
    sectorDocumentId: 35,
  };

  function fakeCafcTx(opts: {
    linked?: any;
    active?: any;
    lastInvoiceNum?: number | null;
  } = {}): any {
    return {
      significantEventContingency: {
        findFirst: async () => opts.linked ?? null,
      },
      contingency: {
        findFirst: async () => opts.active ?? null,
      },
      invoice: {
        findFirst: async () =>
          opts.lastInvoiceNum == null ? null : { invoiceNum: opts.lastInvoiceNum },
      },
    };
  }

  function resolveContingency(tx: any, event: any, reason: string | null) {
    return (service as unknown as {
      resolveContingency: (
        tx: any,
        event: any,
        reason: string | null,
        branchOfficeId: number,
        sectorDocumentId: number,
      ) => Promise<any>;
    }).resolveContingency(tx, event, reason, 1, 35);
  }

  function nextNum(tx: any, data = contingency) {
    return (service as unknown as {
      nextContingencyInvoiceNum: (tx: any, pointSaleId: number, c: any) => Promise<number>;
    }).nextContingencyInvoiceNum(tx, 1, data);
  }

  it('no usa CAFC en los motivos 1-4 (offline sin rango)', async () => {
    for (const reason of [null, '1', '2', '3', '4']) {
      expect(await resolveContingency(fakeCafcTx({ active: contingency }), null, reason)).toBeNull();
    }
  });

  it('toma el CAFC vinculado al evento significativo', async () => {
    const linked = { id: 9, contingencyId: 1, contingency };
    const active = { ...contingency, id: 2, cafc: 'OTRO' };
    const result = await resolveContingency(
      fakeCafcTx({ linked, active }),
      { id: 7 },
      '5',
    );
    expect(result.cafc).toBe('10144DB5E5C1E');
  });

  it('busca el CAFC vigente de la sucursal si el evento aún no lo tiene', async () => {
    const result = await resolveContingency(fakeCafcTx({ active: contingency }), { id: 7 }, '6');
    expect(result.id).toBe(1);
  });

  it('falla si el motivo 5/6/7 no tiene CAFC vigente', async () => {
    await expect(resolveContingency(fakeCafcTx(), { id: 7 }, '5')).rejects.toThrow(
      /CAFC caducado/,
    );
  });

  it('numera desde quantityInit y valida el fin del rango', async () => {
    expect(await nextNum(fakeCafcTx())).toBe(2001);
    expect(await nextNum(fakeCafcTx({ lastInvoiceNum: 2005 }))).toBe(2006);
    await expect(nextNum(fakeCafcTx({ lastInvoiceNum: 3000 }))).rejects.toThrow(
      /Rango del CAFC agotado/,
    );
  });
});

describe('SaleService · anularFactura', () => {
  it('falla si no se proporciona invoice_id o reason_cancellation_id', async () => {
    const service = new SaleService(
      null as never,
      null as never,
      null as never,
      null as never,
      null as never,
      null as never,
    );
    await expect(service.anularFactura({} as any)).rejects.toThrow('El id de la factura es requerido');
    await expect(service.anularFactura({ invoiceId: 1 } as any)).rejects.toThrow('El motivo de anulación es requerido');
  });

  it('anula la factura exitosamente contra el SIAT y actualiza base de datos', async () => {
    const fakeInvoice = {
      id: 10,
      cuf: 'CUF-VALIDO',
      state: 'V',
      sectorDocumentCode: '1',
      typeInvoiceDocumentCode: '1',
      pointSaleId: 1,
      branchOfficeId: 1,
      pointSaleCode: '0',
      branchOfficeCode: '0',
      pointSale: { pointSaleCode: 0 },
      branchOffice: { code: 0 },
      invoiceSales: [{ saleId: 20, sale: { id: 20 } }],
    };

    const prismaMock: any = {
      invoice: {
        findUnique: vi.fn().mockResolvedValue(fakeInvoice),
        update: vi.fn().mockResolvedValue({ ...fakeInvoice, state: 'A' }),
      },
      reasonCancellation: {
        findUnique: vi.fn().mockResolvedValue({ id: 1, classifierCode: '1', description: 'FACTURA MAL EMITIDA' }),
      },
      cuis: {
        findFirst: vi.fn().mockResolvedValue({ id: 1, code: 'CUIS-123' }),
      },
      cufd: {
        findFirst: vi.fn().mockResolvedValue({ id: 2, code: 'CUFD-456' }),
      },
      sale: {
        update: vi.fn().mockResolvedValue({ id: 20, state: 0 }),
      },
      user: {
        findFirst: vi.fn().mockResolvedValue({ id: 1 }),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => cb(prismaMock)),
    };

    const siatEmisionClientMock: any = {
      anulacionFactura: vi.fn().mockResolvedValue({
        transaccion: true,
        codigoEstado: 905,
        codigoDescripcion: 'ANULADA',
      }),
    };

    const inventoryMock: any = {
      annulSaleExit: vi.fn().mockResolvedValue(undefined),
    };

    const service = new SaleService(
      prismaMock,
      siatEmisionClientMock,
      inventoryMock,
      null as never,
      null as never,
      null as never,
    );

    const res = await service.anularFactura({ invoiceId: 10, reasonCancellationId: 1 });

    expect(res.success).toBe(true);
    expect(siatEmisionClientMock.anulacionFactura).toHaveBeenCalledWith(
      expect.objectContaining({
        cuf: 'CUF-VALIDO',
        codigoMotivo: 1,
        codigoDocumentoSector: 1,
      }),
    );
    expect(prismaMock.invoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 10 },
        data: { state: 'A', reasonCancellationCode: '1' },
      }),
    );
    expect(prismaMock.sale.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 20 },
        data: { state: 0 },
      }),
    );
    expect(inventoryMock.annulSaleExit).toHaveBeenCalledWith(prismaMock, 20, 1);
  });
});

describe('SaleService · CUIS/CUFD automáticos', () => {
  function serviceWithSiat(siatService: Record<string, unknown>): SaleService {
    return new SaleService(
      null as never,
      null as never,
      null as never,
      null as never,
      null as never,
      siatService as never,
    );
  }

  function resolveCuis(service: SaleService, tx: any, moment?: Date) {
    return (
      service as unknown as {
        resolveCuisForSale: (
          tx: any,
          params: { pointSaleId: number; branchOfficeId: number; moment?: Date },
        ) => Promise<any>;
      }
    ).resolveCuisForSale(tx, { pointSaleId: 1, branchOfficeId: 1, moment });
  }

  function resolveCufd(service: SaleService, tx: any, overrides: Record<string, unknown> = {}) {
    return (
      service as unknown as {
        resolveCufdForEvent: (tx: any, params: Record<string, unknown>) => Promise<any>;
      }
    ).resolveCufdForEvent(tx, {
      cuisId: 1,
      pointSaleId: 1,
      branchOfficeId: 1,
      reasonEventCode: null,
      significantEvent: null,
      emissionType: EMISSION_ONLINE,
      moment: new Date('2026-11-19T12:00:00Z'),
      ...overrides,
    });
  }

  it('reutiliza el CUIS vigente sin consultar al SIAT', async () => {
    const solicitarCuis = vi.fn();
    const service = serviceWithSiat({ solicitarCuis });
    let where: any;
    const tx = {
      cuis: {
        findFirst: async (args: any) => {
          where = args.where;
          return { id: 1, code: 'CUIS-OK' };
        },
      },
    };

    const moment = new Date('2026-11-19T12:00:00Z');
    const result = await resolveCuis(service, tx, moment);

    expect(result.code).toBe('CUIS-OK');
    expect(where.effectiveDate.gte).toEqual(moment);
    expect(solicitarCuis).not.toHaveBeenCalled();
  });

  it('solicita un CUIS nuevo cuando no hay uno vigente', async () => {
    const solicitarCuis = vi.fn(async () => ({ id: 9, code: 'CUIS-NEW' }));
    const service = serviceWithSiat({ solicitarCuis });
    const tx = { cuis: { findFirst: async () => null } };

    const result = await resolveCuis(service, tx);

    expect(result).toEqual({ id: 9, code: 'CUIS-NEW' });
    expect(solicitarCuis).toHaveBeenCalledWith(
      { pointSaleId: 1, branchOfficeId: 1, reuseExisting: true },
      tx,
    );
  });

  it('usa el CUFD vigente que cubre el momento de emisión', async () => {
    const solicitarCufd = vi.fn();
    const service = serviceWithSiat({ solicitarCufd });
    const moment = new Date('2026-11-19T12:00:00Z');
    let where: any;
    const tx = {
      cufd: {
        findFirst: async (args: any) => {
          where = args.where;
          return { id: 3, code: 'CUFD-OK' };
        },
      },
    };

    const result = await resolveCufd(service, tx, { moment });

    expect(result.code).toBe('CUFD-OK');
    expect(where.startDate.lte).toEqual(moment);
    expect(where.effectiveDate.gte).toEqual(moment);
    expect(solicitarCufd).not.toHaveBeenCalled();
  });

  it('solicita un CUFD cuando no hay uno vigente', async () => {
    const solicitarCufd = vi.fn(async () => ({ id: 5, code: 'CUFD-NEW' }));
    const service = serviceWithSiat({ solicitarCufd });
    const tx = { cufd: { findFirst: async () => null } };

    const result = await resolveCufd(service, tx);

    expect(result).toEqual({ id: 5, code: 'CUFD-NEW' });
    expect(solicitarCufd).toHaveBeenCalledWith(
      { cuisId: 1, pointSaleId: 1, branchOfficeId: 1 },
      tx,
    );
  });

  it('en offline usa el CUFD del evento significativo', async () => {
    const solicitarCufd = vi.fn();
    const service = serviceWithSiat({ solicitarCufd });
    const tx = {
      cufd: {
        findFirst: async ({ where }: any) =>
          where.code === 'CUFD-EVENTO' ? { id: 7, code: 'CUFD-EVENTO' } : null,
      },
    };

    const result = await resolveCufd(service, tx, {
      emissionType: EMISSION_OFFLINE,
      reasonEventCode: '5',
      significantEvent: { cufdEvent: 'CUFD-EVENTO' },
    });

    expect(result.code).toBe('CUFD-EVENTO');
    expect(solicitarCufd).not.toHaveBeenCalled();
  });
});

describe('SaleService · Envío de correos', () => {
  it('sendInvoiceEmailBackground invoca mailService con datos de la factura', async () => {
    const findUnique = vi.fn().mockResolvedValue({
      id: 10,
      invoiceNum: 105,
      total: 300,
      cuf: 'CUF-TEST-99',
      customerName: 'Cliente Test',
      customer: { email: 'cliente@test.com' },
      branchOffice: { company: { nameCompany: 'Test Corp' } },
      urlXml: null,
    });
    const prisma = { invoice: { findUnique } } as any;
    const sendInvoiceEmail = vi.fn().mockResolvedValue({ sent: true });
    const mailService = { sendInvoiceEmail } as any;

    const service = new SaleService(
      prisma,
      null as never,
      null as never,
      null as never,
      null as never,
      null as never,
      mailService,
    );

    await service.sendInvoiceEmailBackground(10);

    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 10 },
      include: {
        branchOffice: { include: { company: true } },
        customer: true,
      },
    });
    expect(sendInvoiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'cliente@test.com',
        customerName: 'Cliente Test',
        invoiceNum: 105,
        total: 300,
        cuf: 'CUF-TEST-99',
        companyName: 'Test Corp',
      }),
    );
  });

  it('sendInvoiceEmailManual valida que el cliente tenga correo o se pase uno', async () => {
    const prisma = {
      invoice: {
        findUnique: vi.fn().mockResolvedValue({
          id: 11,
          customer: { email: null },
          branchOffice: { company: {} },
        }),
      },
    } as any;

    const service = new SaleService(
      prisma,
      null as never,
      null as never,
      null as never,
      null as never,
      null as never,
    );

    await expect(service.sendInvoiceEmailManual(11, '')).rejects.toThrow(
      'El cliente no tiene un correo válido',
    );
  });
});

describe('SaleService · contexto de sesión (userId / sucursal / punto de venta)', () => {
  function service(): SaleService {
    return new SaleService(
      null as never,
      null as never,
      null as never,
      null as never,
      null as never,
      null as never,
    );
  }

  function call<T>(target: SaleService, method: string, ...args: unknown[]): Promise<T> {
    return (target as unknown as Record<string, (...a: unknown[]) => Promise<T>>)[method](...args);
  }

  function userClient(user: unknown) {
    return { user: { findFirst: async () => user } };
  }

  it('usa el userId de la sesión sin consultar la base', async () => {
    const findFirst = vi.fn();
    const id = await call<number>(
      service(),
      'resolveActor',
      { user: { findFirst } },
      7,
    );

    expect(id).toBe(7);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('cae al primer usuario activo cuando no hay sesión (CLI/E2E)', async () => {
    const id = await call<number>(service(), 'resolveActor', userClient({ id: 1 }), undefined);
    expect(id).toBe(1);
  });

  it('falla si no hay ningún usuario activo', async () => {
    await expect(
      call(service(), 'resolveActor', userClient(null), undefined),
    ).rejects.toThrow(/usuario activo/);
  });

  it('la sucursal de la sesión manda sobre la del DTO', async () => {
    const findFirst = vi.fn(async ({ where }: any) => ({ id: where.id, state: where.state }));
    const branch = await call<{ id: number }>(
      service(),
      'resolveBranchOffice',
      { branchOffice: { findFirst } },
      { branchOfficeId: 2 },
      9,
    );

    expect(branch.id).toBe(2);
    expect(findFirst).toHaveBeenCalledWith({ where: { id: 2, state: 1 } });
  });

  it('rechaza una sucursal de sesión inactiva o inexistente', async () => {
    await expect(
      call(
        service(),
        'resolveBranchOffice',
        { branchOffice: { findFirst: async () => null } },
        { branchOfficeId: 2 },
        undefined,
      ),
    ).rejects.toThrow(/sucursal de la sesión/);
  });

  it('usa el punto de venta de la sesión validando su sucursal', async () => {
    const findFirst = vi.fn(async ({ where }: any) => ({
      id: where.id,
      branchOfficeId: where.branchOfficeId,
    }));
    const pos = await call<{ id: number }>(
      service(),
      'resolvePointSale',
      { pointSale: { findFirst } },
      3,
      { pointSaleId: 4 },
      8,
    );

    expect(pos.id).toBe(4);
    expect(findFirst).toHaveBeenCalledWith({ where: { id: 4, branchOfficeId: 3, state: 1 } });
  });

  it('rechaza un punto de venta de sesión de otra sucursal', async () => {
    await expect(
      call(
        service(),
        'resolvePointSale',
        { pointSale: { findFirst: async () => null } },
        3,
        { pointSaleId: 4 },
        undefined,
      ),
    ).rejects.toThrow(/no pertenece a la sucursal/);
  });

  it('sin sesión ni DTO usa el primer punto de venta activo de la sucursal', async () => {
    const findFirst = vi.fn(async ({ orderBy }: any) => (orderBy ? { id: 1 } : null));
    const pos = await call<{ id: number }>(
      service(),
      'resolvePointSale',
      { pointSale: { findFirst } },
      3,
      {},
      undefined,
    );

    expect(pos.id).toBe(1);
  });
});


describe('SaleService · ventas menores del díaa (99003)', () => {
  function serviceWithPrisma(prisma: any): SaleService {
    return new SaleService(
      prisma,
      null as never,
      null as never,
      null as never,
      null as never,
      null as never,
    );
  }

  it('lista ventas < 5 Bs de la sucursal que aún no tienen factura', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 21,
        saleNum: 11,
        saleType: 'NOTA VENTA',
        saleDate: new Date('2026-11-21T15:00:00-04:00'),
        subtotal: '2.50',
        discount: '0',
        total: '2.50',
        customer: { id: 6, nit: 'CONSUMIDOR FINAL', invoiceName: 'CONSUMIDOR FINAL' },
        saleDetails: [
          {
            id: 31,
            productId: 3,
            description: 'Gaseosa',
            amount: '1',
            costPrice: '1',
            sellingPrice: '2.50',
            subtotal: '2.50',
            discount: '0',
            total: '2.50',
            productCode: 'P003',
            unitMeasureId: 7,
          },
        ],
      },
      {
        id: 22,
        saleNum: 12,
        saleType: 'NOTA VENTA',
        saleDate: new Date('2026-11-21T16:00:00-04:00'),
        subtotal: '3.75',
        discount: '0.25',
        total: '3.50',
        customer: { id: 6, nit: 'CONSUMIDOR FINAL', invoiceName: 'CONSUMIDOR FINAL' },
        saleDetails: [],
      },
    ]);
    const prisma = {
      branchOffice: { findFirst: vi.fn().mockResolvedValue({ id: 1 }) },
      sale: { findMany },
      unitMeasure: {
        findMany: vi.fn().mockResolvedValue([
          { id: 7, classifierCode: '57', description: 'UNIDAD (BIENES)' },
        ]),
      },
    };
    const service = serviceWithPrisma(prisma);

    const result = await service.minorSales({}, { branchOfficeId: 1 });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          total: { lt: 5 },
          state: 1,
          branchOfficeId: 1,
          invoiceSales: { none: {} },
        }),
      }),
    );
    expect(result.items).toHaveLength(2);
    expect(result.items[0].saleDetails[0].unitMeasure).toMatchObject({ id: 7 });
    expect(result.summary).toEqual({
      count: 2,
      subtotal: 6.25,
      discount: 0.25,
      total: 6,
    });
  });

  it('la sucursal de la sesión manda sobre la de la query', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const prisma = {
      branchOffice: { findFirst: vi.fn() },
      sale: { findMany },
      unitMeasure: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const service = serviceWithPrisma(prisma);

    await service.minorSales({ branch_office_id: '9' }, { branchOfficeId: 1 });

    expect(prisma.branchOffice.findFirst).not.toHaveBeenCalled();
    expect(findMany.mock.calls[0][0].where.branchOfficeId).toBe(1);
  });

  it('sin fechas devuelve todas las pendientes (no solo las del día)', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const prisma = {
      branchOffice: { findFirst: vi.fn().mockResolvedValue({ id: 1 }) },
      sale: { findMany },
      unitMeasure: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const service = serviceWithPrisma(prisma);

    const result = await service.minorSales({}, { branchOfficeId: 1 });

    expect(findMany.mock.calls[0][0].where.saleDate).toBeUndefined();
    expect(result.date_from).toBeNull();
    expect(result.date_to).toBeNull();
  });

  it('usa el rango de fechas solicitado', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const prisma = {
      branchOffice: { findFirst: vi.fn() },
      sale: { findMany },
      unitMeasure: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const service = serviceWithPrisma(prisma);

    const result = await service.minorSales(
      { date_from: '2026-11-20', date_to: '2026-11-20', branch_office_id: '1' },
      {},
    );

    const where = findMany.mock.calls[0][0].where;
    expect(where.saleDate.gte).toEqual(new Date('2026-11-20T04:00:00.000Z'));
    expect(where.saleDate.lte).toEqual(new Date('2026-11-21T03:59:59.999Z'));
    expect(result.date_from).toBe('2026-11-20');
    expect(result.date_to).toBe('2026-11-20');
  });
});

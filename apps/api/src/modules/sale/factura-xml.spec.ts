import { describe, expect, it } from 'vitest';
import { buildFacturaXml, toSiatExceptionCode, type XmlCabeceraParams } from './factura-xml';
import { EMISSION_ONLINE, SECTOR_COMPRA_VENTA } from '../../common/siat.constants';

function cabecera(overrides: Partial<XmlCabeceraParams> = {}): XmlCabeceraParams {
  return {
    nitEmisor: '2947679018',
    razonSocialEmisor: 'EMPRESA DEMO',
    municipio: 'La Paz',
    telefono: '77777777',
    numeroFactura: 1,
    cuf: 'ABC123',
    cufd: 'CUFD',
    codigoSucursal: 0,
    direccion: 'Calle 1',
    codigoPuntoVenta: 0,
    fechaEmision: '2026-11-30T12:00:00.000-04:00',
    nombreRazonSocial: 'CLIENTE',
    codigoTipoDocumentoIdentidad: '1',
    numeroDocumento: '99003',
    complemento: null,
    codigoCliente: 1,
    codigoMetodoPago: '1',
    numeroTarjeta: null,
    montoTotal: 10.25,
    montoTotalSujetoIva: 10.25,
    codigoMoneda: '1',
    tipoCambio: 1,
    montoTotalMoneda: 10.25,
    montoGiftCard: 0,
    descuentoAdicional: 0,
    codigoExcepcion: 0,
    cafc: null,
    leyenda: 'Leyenda',
    usuario: 'USUARIO DEMO',
    codigoDocumentoSector: String(SECTOR_COMPRA_VENTA),
    ...overrides,
  };
}

describe('factura-xml · codigoExcepcion', () => {
  it('mapea cualquier excepción interna a 1 (XSD maxInclusive 1)', () => {
    expect(toSiatExceptionCode(0)).toBe(0);
    expect(toSiatExceptionCode(1)).toBe(1);
    expect(toSiatExceptionCode(2)).toBe(1);
    expect(toSiatExceptionCode(3)).toBe(1);
  });

  it('emite el valor binario en el XML de ventas menores (id interno 2)', () => {
    const xml = buildFacturaXml(
      EMISSION_ONLINE,
      SECTOR_COMPRA_VENTA,
      cabecera({ codigoExcepcion: 2 }),
      [],
    );
    expect(xml).toContain('<codigoExcepcion>1</codigoExcepcion>');
  });

  it('emite 0 cuando la factura no tiene excepción', () => {
    const xml = buildFacturaXml(
      EMISSION_ONLINE,
      SECTOR_COMPRA_VENTA,
      cabecera({ codigoExcepcion: 0 }),
      [],
    );
    expect(xml).toContain('<codigoExcepcion>0</codigoExcepcion>');
  });
});

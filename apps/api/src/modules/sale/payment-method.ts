/**
 * Métodos de pago (incluidas las combinaciones) — port de
 * `MethodSiatTrait::update_payment_method_type` del sistema Laravel.
 *
 * SIAT acepta un único `codigoMetodoPago` por factura, por lo que las
 * combinaciones de efectivo / tarjeta / gift-card se resuelven a una fila de
 * `payment_method_type`. Se busca por `classifier_code` (no por descripción),
 * porque la sincronización de paramétricas con SIAT puede reescribir las
 * descripciones (guiones, espacios, mayúsculas) y romper la búsqueda.
 */

/** Códigos de la paramétrica SIAT `tipoMetodoPago` (`classifier_code`). */
export const PAYMENT_METHOD_CODE = {
  EFECTIVO: '1',
  TARJETA: '2',
  GIFT_CARD: '27',
  EFECTIVO_TARJETA: '10',
  EFECTIVO_GIFT_CARD: '35',
  TARJETA_GIFT_CARD: '40',
  EFECTIVO_TARJETA_GIFT_CARD: '86',
} as const;

export interface PaymentChecks {
  efectivo: boolean;
  tarjeta: boolean;
  giftCard: boolean;
  otros: boolean;
}

export interface PaymentChecksInput {
  check_efectivo?: boolean | number | string;
  check_tarjeta?: boolean | number | string;
  check_gift_card?: boolean | number | string;
  check_otros?: boolean | number | string;
}

/** Interpreta los checks del request (`true`, `1`, `'1'`, `'true'`). */
export function toBool(v: boolean | number | string | undefined): boolean {
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    return s === '1' || s === 'true';
  }
  return Boolean(v);
}

export function paymentChecksFromDto(dto: PaymentChecksInput): PaymentChecks {
  return {
    efectivo: toBool(dto.check_efectivo),
    tarjeta: toBool(dto.check_tarjeta),
    giftCard: toBool(dto.check_gift_card),
    otros: toBool(dto.check_otros),
  };
}

/**
 * Devuelve el `codigoMetodoPago` a usar.
 *
 * - Combinaciones en el mismo orden de precedencia que Laravel.
 * - `null` cuando no hay checks de efectivo/tarjeta/gift-card: el llamador debe
 *   resolverlo con `check_otros` + `payment_method_type_id`.
 */
export function resolvePaymentMethodCode(checks: PaymentChecks): string | null {
  const { efectivo, tarjeta, giftCard } = checks;

  if (efectivo && tarjeta && giftCard) return PAYMENT_METHOD_CODE.EFECTIVO_TARJETA_GIFT_CARD;
  if (efectivo && tarjeta) return PAYMENT_METHOD_CODE.EFECTIVO_TARJETA;
  if (efectivo && giftCard) return PAYMENT_METHOD_CODE.EFECTIVO_GIFT_CARD;
  if (tarjeta && giftCard) return PAYMENT_METHOD_CODE.TARJETA_GIFT_CARD;
  if (efectivo) return PAYMENT_METHOD_CODE.EFECTIVO;
  if (tarjeta) return PAYMENT_METHOD_CODE.TARJETA;
  if (giftCard) return PAYMENT_METHOD_CODE.GIFT_CARD;

  return null;
}

/** SIAT exige `numeroTarjeta` cuando el método incluye tarjeta. */
export function requiresCardNumber(description: string): boolean {
  return description.toUpperCase().includes('TARJETA');
}

/** SIAT exige `montoGiftCard` cuando el método incluye gift card. */
export function requiresGiftCardAmount(description: string): boolean {
  return description.toUpperCase().includes('GIFT');
}

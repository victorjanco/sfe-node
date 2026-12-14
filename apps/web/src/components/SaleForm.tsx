import { useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { valorEnLetras } from '@sfe/core';
import { useSaleCatalogs } from '../hooks/useSaleCatalogs';
import { CustomerSearch } from './CustomerSearch';
import { ProductSearch } from './ProductSearch';
import { SaleResult } from './SaleResult';
import { apiGet, apiPost } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EXCEPTIONS, EXCEPTION_LABELS, InvoiceResult, MinorSaleIndexResponse, MinorSaleItem, Product, ReasonEvent, SaleDetailItem, SaleStorePayload, SignificantEvent, UnitMeasure } from '../types';
import { factor, formatDateTimeStamp, formatNumber, nowLocalDatetime, roundFormat } from '../utils/format';
import { DOCUMENT_SECTORS_CODES_TYPE_INVOICES, IDENTITY_DOCUMENT, SECTOR_DOCUMENTS } from '../utils/constants';
import { Alert, Badge, Button, ComponentCard } from './ui';
import { cn } from '../utils/cn';

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:disabled:bg-gray-800';

const tableInputClass =
  'w-24 rounded-md border border-gray-300 bg-white px-2 py-1 text-right text-sm text-gray-800 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:disabled:bg-gray-800';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

const sectionTitleClass =
  'text-sm font-semibold text-gray-800 dark:text-white/90';

function Field({
  label,
  hint,
  children,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className={labelClass}>{label}</span>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </div>
  );
}

interface SaleFormProps {
  onSuccess?: () => void;
}

interface DraftProduct {
  product_id?: number;
  product_code?: string;
  product_name: string;
  description: string;
  cost_price: number;
  selling_price: number;
  amount: number;
  discount: number;
  subtotal: number;
  products_services_id?: number;
  unit_measure_id?: number;
  unit_measure?: UnitMeasure | null;
}

const emptyDraft: DraftProduct = {
  product_name: '',
  description: '',
  cost_price: 0,
  selling_price: 0,
  amount: 1,
  discount: 0,
  subtotal: 0,
  unit_measure: null,
};

export function SaleForm({ onSuccess }: SaleFormProps) {
  const catalogs = useSaleCatalogs();
  const decimals = catalogs.decimals;
  // Sucursal y punto de venta elegidos en el login: el backend los toma del
  // JWT, asÃ­ que el formulario solo los muestra y los envÃ­a como respaldo.
  const { branchOfficeId: sessionBranchOfficeId, pointSaleId: sessionPointSaleId } = useAuth();

  const [activityId, setActivityId] = useState<number>(0);
  const [sectorDocumentId, setSectorDocumentId] = useState<number>(0);
  const [identityDocumentTypeId, setIdentityDocumentTypeId] = useState<number>(0);
  const [typeInvoiceDocumentId, setTypeInvoiceDocumentId] = useState<number>(0);
  const [paymentMethodTypeId, setPaymentMethodTypeId] = useState<number>(0);
  const [branchOfficeId, setBranchOfficeId] = useState<number>(sessionBranchOfficeId ?? 0);

  const [exception, setException] = useState<number>(EXCEPTIONS.NONE);
  const [nitCustomer, setNitCustomer] = useState('');
  const [nameCustomer, setNameCustomer] = useState('');
  const [complement, setComplement] = useState('');
  const [emailCustomer, setEmailCustomer] = useState('');
  const [customerId, setCustomerId] = useState<number | undefined>(undefined);

  const [saleDate, setSaleDate] = useState(nowLocalDatetime());
  const [money, setMoney] = useState('Bs');
  const [changeType, setChangeType] = useState<number>(1);

  const [checkEfectivo, setCheckEfectivo] = useState(false);
  const [checkTarjeta, setCheckTarjeta] = useState(false);
  const [checkGiftCard, setCheckGiftCard] = useState(false);
  const [checkOtros, setCheckOtros] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [giftCardAmount, setGiftCardAmount] = useState<number>(0);
  const [withdrawInventory, setWithdrawInventory] = useState(true);
  const [reasonEventId, setReasonEventId] = useState<number>(0);
  const [significantEventId, setSignificantEventId] = useState<number>(0);

  const [discount, setDiscount] = useState<number>(0);
  const [details, setDetails] = useState<SaleDetailItem[]>([]);
  const [draft, setDraft] = useState<DraftProduct>(emptyDraft);

  // Ventas menores del dÃ­a (factura 99003): se cargan desde la tabla `sale`.
  const [minorSales, setMinorSales] = useState<MinorSaleItem[]>([]);
  const [minorSaleIds, setMinorSaleIds] = useState<number[]>([]);
  const [minorLoading, setMinorLoading] = useState(false);
  const [minorError, setMinorError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InvoiceResult | null>(null);

  useEffect(() => {
    if (activityId === 0 && catalogs.activities.length > 0) setActivityId(catalogs.activities[0].id);
    if (sectorDocumentId === 0 && catalogs.sectorDocuments.length > 0) setSectorDocumentId(catalogs.sectorDocuments.find((d) => d.classifierCode === String(SECTOR_DOCUMENTS['FacturaCompraVenta']))?.id || catalogs.sectorDocuments[0].id);
    if (identityDocumentTypeId === 0 && catalogs.identityDocumentTypes.length > 0) {
      const nit = catalogs.identityDocumentTypes.find((d) => d.classifierCode === '4' || d.description.toLowerCase().includes('nit'));
      setIdentityDocumentTypeId((nit ?? catalogs.identityDocumentTypes[0]).id);
    }
    if (typeInvoiceDocumentId === 0 && catalogs.typeInvoiceDocuments.length > 0) {
      setTypeInvoiceDocumentId(catalogs.typeInvoiceDocuments.find((d) => d.classifierCode === String(DOCUMENT_SECTORS_CODES_TYPE_INVOICES[SECTOR_DOCUMENTS['FacturaCompraVenta']]))?.id || catalogs.typeInvoiceDocuments[0].id);
    }
    if (branchOfficeId === 0 && catalogs.branchOffices.length > 0) {
      setBranchOfficeId(sessionBranchOfficeId ?? catalogs.branchOffices[0].id);
    }
    if (sessionBranchOfficeId && branchOfficeId !== sessionBranchOfficeId) {
      setBranchOfficeId(sessionBranchOfficeId);
    }
    if (catalogs.activeSignificantEvent) {
      setSignificantEventId(catalogs.activeSignificantEvent.id);
      setReasonEventId(catalogs.activeSignificantEvent.reasonEventId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogs.loading, sessionBranchOfficeId]);

  const subtotal = useMemo(
    () => roundFormat(details.reduce((acc, d) => acc + factor(d.subtotal), 0), decimals.total),
    [details, decimals.total],
  );
  const total = useMemo(() => roundFormat(subtotal - factor(discount), decimals.total), [subtotal, discount, decimals.total]);
  const totalToPay = useMemo(
    () => roundFormat(total - factor(giftCardAmount), decimals.total),
    [total, giftCardAmount, decimals.total],
  );
  const taxCreditBase = totalToPay;
  const totalLiteral = useMemo(() => valorEnLetras(total, 'Bolivianos'), [total]);

  const isMinorSales = exception === EXCEPTIONS.MINOR_SALES;
  const minorSaleNumById = useMemo(
    () => new Map(minorSales.map((s) => [s.id, s.saleNum])),
    [minorSales],
  );

  const activity = catalogs.activities.find((a) => a.id === activityId) ?? catalogs.activities[0];

  // El SIAT solo permite fecha de emisiÃ³n retroactiva en las facturas de
  // contingencia (motivos 5, 6 y 7). Laravel: show_label_contingency().
  const activeReasonCode =
    catalogs.activeSignificantEvent?.reasonEvent?.classifierCode ??
    catalogs.activeSignificantEvent?.reasonEventCode ??
    catalogs.reasonEvents.find((r: ReasonEvent) => r.id === reasonEventId)?.classifierCode ??
    '';
  const canBackdateInvoice = ['5', '6', '7'].includes(String(activeReasonCode));

  /**
   * Carga las ventas pendientes con total < 5 Bs y las vuelca en el detalle de
   * la factura (99003). Laravel: `getMinorSaleDayDetail` â†’ `addMinorSaleDayDetail`.
   */
  async function loadMinorSales(): Promise<void> {
    setMinorLoading(true);
    setMinorError(null);
    try {
      // Sin fechas: el backend devuelve todas las ventas pendientes con total < 5 Bs.
      const data = await apiGet<MinorSaleIndexResponse>('/sale/minor_sales', {
        branch_office_id: sessionBranchOfficeId ?? (branchOfficeId || undefined),
      });

      const mapped: SaleDetailItem[] = data.items.flatMap((sale) =>
        sale.saleDetails.map((d) => ({
          id: d.productId,
          product_id: d.productId,
          product_code: d.productCode,
          product_name: d.description,
          description: d.description,
          cost_price: factor(d.costPrice),
          selling_price: factor(d.sellingPrice),
          amount: factor(d.amount),
          subtotal: factor(d.subtotal),
          discount: factor(d.discount),
          total: d.total == null ? undefined : factor(d.total),
          products_services_id: d.productsServicesId,
          unit_measure_id: d.unitMeasureId,
          unit_measure: d.unitMeasure ?? null,
          serial_number: d.serialNumber,
          imei_number: d.imeiNumber,
          locked: true,
          minor_sale_id: sale.id,
        })),
      );

      setMinorSales(data.items);
      setMinorSaleIds(data.items.map((s) => s.id));
      setDetails(mapped);
      // El descuento global de las ventas se refleja en el pie del detalle.
      setDiscount(
        roundFormat(
          data.items.reduce((acc, s) => acc + factor(s.discount), 0),
          decimals.total,
        ),
      );

      // Alinear la actividad econÃ³mica con la primera venta agrupada.
      const detailActivityCode = data.items[0]?.saleDetails[0]?.activityCode;
      const activityMatch = catalogs.activities.find((a) => a.caebCode === detailActivityCode);
      if (activityMatch) setActivityId(activityMatch.id);

      // Venta menor: por defecto efectivo (Laravel permite elegir el mÃ©todo).
      setCheckEfectivo(true);
      setCheckTarjeta(false);
      setCheckGiftCard(false);
      setCheckOtros(false);
      setGiftCardAmount(0);
      setCardNumber('');
    } catch (e) {
      setMinorError(e instanceof Error ? e.message : 'No se pudieron cargar las ventas menores');
      setMinorSales([]);
      setMinorSaleIds([]);
      setDetails([]);
      setDiscount(0);
    } finally {
      setMinorLoading(false);
    }
  }

  function recalcDraft(): void {
    setDraft((d) => ({
      ...d,
      subtotal: roundFormat(factor(d.amount) * factor(d.selling_price) - factor(d.discount), decimals.price),
    }));
  }

  function selectProduct(p: Product): void {
    setDraft({
      product_id: p.id,
      product_code: p.code,
      product_name: p.tradename,
      description: p.tradename,
      cost_price: factor(p.costPrice),
      selling_price: factor(p.sellingPrice),
      amount: 1,
      discount: 0,
      subtotal: factor(p.sellingPrice),
      products_services_id: p.productsServicesId,
      unit_measure_id: p.unitMeasureId,
      unit_measure: p.unitMeasure ?? null,
    });
  }

  function addDetail(): void {
    if (!draft.product_name.trim()) {
      setError('Seleccione un producto para agregar al detalle');
      return;
    }
    if (factor(draft.amount) <= 0 || factor(draft.selling_price) <= 0) {
      setError('Cantidad y precio deben ser mayores a 0');
      return;
    }
    setDetails((prev) => [
      ...prev,
      {
        id: draft.product_id,
        product_id: draft.product_id,
        product_code: draft.product_code,
        product_name: draft.product_name,
        description: draft.description,
        cost_price: draft.cost_price,
        selling_price: draft.selling_price,
        amount: draft.amount,
        discount: draft.discount,
        subtotal: roundFormat(factor(draft.amount) * factor(draft.selling_price) - factor(draft.discount), decimals.price),
        products_services_id: draft.products_services_id,
        unit_measure_id: draft.unit_measure_id,
        unit_measure: draft.unit_measure ?? null,
      },
    ]);
    setDraft(emptyDraft);
    setError(null);
  }

  function updateDetail(index: number, patch: Partial<SaleDetailItem>): void {
    setDetails((prev) => {
      if (prev[index]?.locked) return prev;
      const next = prev.map((d, i) => (i === index ? { ...d, ...patch } : d));
      const row = next[index];
      row.subtotal = roundFormat(factor(row.amount) * factor(row.selling_price) - factor(row.discount), decimals.price);
      return next;
    });
  }

  function removeDetail(index: number): void {
    setDetails((prev) => (prev[index]?.locked ? prev : prev.filter((_, i) => i !== index)));
  }

  function toggleEfectivo(): void {
    setCheckEfectivo((v) => !v);
    setCheckOtros(false);
  }
  function toggleTarjeta(): void {
    setCheckTarjeta((v) => !v);
    setCheckOtros(false);
  }
  function toggleGiftCard(): void {
    setCheckGiftCard((v) => !v);
    setCheckOtros(false);
  }
  function toggleOtros(): void {
    // "OTROS" elige un mÃ©todo concreto del catÃ¡logo y no se combina.
    if (!checkOtros) {
      setCheckEfectivo(false);
      setCheckTarjeta(false);
      setCheckGiftCard(false);
    }
    setCheckOtros((v) => !v);
  }

  function selectException(code: number): void {
    const leavingMinor = exception === EXCEPTIONS.MINOR_SALES && code !== EXCEPTIONS.MINOR_SALES;
    if (leavingMinor) {
      setDetails([]);
      setMinorSales([]);
      setMinorSaleIds([]);
      setDiscount(0);
    }

    setException(code);
    if (code !== EXCEPTIONS.NONE) setCustomerId(undefined);

    if (code === EXCEPTIONS.MINOR_SALES) {
      // Laravel limpia el detalle y lo llena con las ventas menores pendientes.
      setDetails([]);
      setMinorSales([]);
      setMinorSaleIds([]);
      setDiscount(0);
      void loadMinorSales();
    }
  }

  function resetForm(): void {
    catalogs.reload();
    setDetails([]);
    setDraft(emptyDraft);
    setMinorSales([]);
    setMinorSaleIds([]);
    setMinorError(null);
    setMinorLoading(false);
    setDiscount(0);
    setGiftCardAmount(0);
    setCardNumber('');
    setCheckEfectivo(false);
    setCheckTarjeta(false);
    setCheckGiftCard(false);
    setCheckOtros(false);
    setError(null);
    setResult(null);
    setNitCustomer('');
    setNameCustomer('');
    setComplement('');
    setEmailCustomer('');
    setCustomerId(undefined);
    setException(EXCEPTIONS.NONE);
    setWithdrawInventory(true);
    setReasonEventId(0);
    setSignificantEventId(0);
  }

  async function submit(): Promise<void> {
    setError(null);
    if (isMinorSales) {
      if (minorSaleIds.length === 0) {
        setError('No hay ventas menores del dÃ­a pendientes de facturar');
        return;
      }
    } else if (details.length === 0) {
      setError('Agregue al menos un producto al detalle');
      return;
    }
    if (!(total > 0)) {
      setError('Total debe ser Mayor a 0.00');
      return;
    }
    if (exception === EXCEPTIONS.NONE && !nitCustomer.trim() && !nameCustomer.trim()) {
      setError('Consignar datos del cliente (NIT o nombre)');
      return;
    }
    if (exception === EXCEPTIONS.FOREING && !nameCustomer.trim()) {
      setError('Consignar el nombre del cliente');
      return;
    }
    if (!activity) {
      setError('Seleccione una actividad econÃ³mica');
      return;
    }

    let finalException = exception;
    //VERIFICAR SI EL TIPO DOCUMENTO IDENTIDAD ES NIT
    let identityDocumentCode= catalogs.identityDocumentTypes.find((d) => d.id === identityDocumentTypeId)?.classifierCode;

    if (identityDocumentCode === String(IDENTITY_DOCUMENT.NIT) && exception === EXCEPTIONS.NONE && nitCustomer.trim()) {
      try {
        const check = await apiGet<{ valido: boolean; mensaje?: string }>('/siat/verificar_nit', {
          nit: nitCustomer.trim(),
        });
        if (!check.valido) {
          const continuar = window.confirm(
            `El NIT ${nitCustomer.trim()} no es vÃ¡lido ante el SIAT.\n\n${check.mensaje ?? ''}\n\nÂ¿Desea continuar la factura con la excepciÃ³n "${EXCEPTION_LABELS[EXCEPTIONS.FOREING]}" (cÃ³digo 1)?`,
          );
          if (!continuar) {
            setError(`El NIT ${nitCustomer.trim()} no es vÃ¡lido ante el SIAT. Factura no emitida.`);
            return;
          }
          finalException = EXCEPTIONS.FOREING;
        }
      } catch (e) {
        setError(
          e instanceof Error
            ? `No se pudo verificar el NIT: ${e.message}`
            : 'No se pudo verificar el NIT',
        );
        return;
      }
    }

    const payload: SaleStorePayload = {
      id: 0,
      invoice_num: 0,
      sale_type: 'FACTURA',
      subtotal,
      discount: factor(discount),
      total,
      total_to_pay: totalToPay,
      tax_credit_base_amount: taxCreditBase,
      customer_id: isMinorSales ? undefined : customerId,
      nit_customer: isMinorSales ? '' : nitCustomer.trim(),
      name_customer: isMinorSales ? '' : nameCustomer.trim(),
      email_customer: isMinorSales ? '' : emailCustomer.trim(),
      complement: isMinorSales ? '' : complement.trim(),
      sale_date: canBackdateInvoice ? saleDate : nowLocalDatetime(),
      change_type: changeType,
      money,
      card_number: cardNumber.replace(/-/g, ''),
      gift_card_amount: factor(giftCardAmount),
      check_efectivo: checkEfectivo,
      check_tarjeta: checkTarjeta,
      check_gift_card: checkGiftCard,
      check_otros: checkOtros,
      exception_code: finalException,
      type_exception: String(finalException),
      // Las notas menores ya descontaron inventario: no volver a descontarlo.
      inventory: isMinorSales ? 0 : withdrawInventory ? 1 : 0,
      minor_sale_ids: isMinorSales ? minorSaleIds : undefined,
      array_detalle: details.map((d) => ({
        ...d,
        unit_measure:
          typeof d.unit_measure === 'object' && d.unit_measure
            ? d.unit_measure.description
            : d.unit_measure ?? '',
        product_name: d.product_name,
        description: d.description || d.product_name,
      })),
      branch_office_id: sessionBranchOfficeId ?? (branchOfficeId || catalogs.branchOffices[0]?.id),
      point_sale_id: sessionPointSaleId ?? undefined,
      activity_id: activity.id,
      sector_document_id: sectorDocumentId || catalogs.sectorDocuments[0]?.id,
      payment_method_type_id: checkOtros && paymentMethodTypeId ? paymentMethodTypeId : undefined,
      identity_document_type_id: identityDocumentTypeId || catalogs.identityDocumentTypes[0]?.id,
      type_invoice_document_id: typeInvoiceDocumentId || catalogs.typeInvoiceDocuments[0]?.id,
      reason_event_id: reasonEventId || undefined,
      significant_event_id: significantEventId || undefined,
    };

    setSubmitting(true);
    try {
      const data = await apiPost<InvoiceResult>('/sale/store', payload);
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al registrar la factura');
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return <SaleResult result={result} onReset={resetForm} onSuccess={onSuccess} />;
  }

  if (catalogs.loading) {
    return (
      <ComponentCard title="Registrar Venta â€” Factura Compra Venta">
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando catÃ¡logosâ€¦
        </div>
      </ComponentCard>
    );
  }
  if (catalogs.error) {
    return (
      <ComponentCard title="Registrar Venta â€” Factura Compra Venta">
        <div className="space-y-4">
          <Alert variant="error" message={catalogs.error} />
          <Button
            variant="outline"
            size="sm"
            startIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void catalogs.reload()}
          >
            Reintentar
          </Button>
        </div>
      </ComponentCard>
    );
  }

  const showCustomer = exception === EXCEPTIONS.NONE || exception === EXCEPTIONS.FOREING;
  const checkPill = (active: boolean) =>
    cn(
      'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
      active
        ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
        : 'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300',
    );

  return (
    <ComponentCard
      title="Registrar Venta â€” Factura Compra Venta"
      headerRight={<Badge color="primary" size="md">{money}</Badge>}
    >
      <div className="space-y-6">
        <section className="space-y-4">
          <h4 className={sectionTitleClass}>Datos de la factura</h4>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Actividad econÃ³mica (SIAT)">
              <select
                className={inputClass}
                value={activityId}
                onChange={(e) => setActivityId(Number(e.target.value))}
              >
                {catalogs.activities.length === 0 && <option value={0}>Sin actividades activas</option>}
                {catalogs.activities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.description}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`Sucursal ${sessionBranchOfficeId ? '(sesiÃ³n)' : ''}`}>
              <select
                className={inputClass}
                value={branchOfficeId}
                onChange={(e) => setBranchOfficeId(Number(e.target.value))}
                disabled={!!sessionBranchOfficeId}
              >
                {catalogs.branchOffices.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Tipo documento (SIAT)">
              <select
                className={inputClass}
                value={identityDocumentTypeId}
                onChange={(e) => setIdentityDocumentTypeId(Number(e.target.value))}
              >
                {catalogs.identityDocumentTypes.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.description}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tipo de factura (SIAT)">
              <select
                className={inputClass}
                value={typeInvoiceDocumentId}
                onChange={(e) => setTypeInvoiceDocumentId(Number(e.target.value))}
              >
                {catalogs.typeInvoiceDocuments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.description}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Documento sector (SIAT)">
              <select
                className={inputClass}
                value={sectorDocumentId}
                onChange={(e) => setSectorDocumentId(Number(e.target.value))}
              >
                {catalogs.sectorDocuments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.description}
                  </option>
                ))}
              </select>
            </Field>
            {catalogs.activeSignificantEvent ? (
              <Field label="Evento significativo activo (SIAT)">
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
                  EVENTO #{catalogs.activeSignificantEvent.number} â€”{' '}
                  {catalogs.activeSignificantEvent.reasonEvent?.description ??
                    catalogs.activeSignificantEvent.reasonEventCode}
                </div>
              </Field>
            ) : (
              <>
                <Field label="Motivo evento (SIAT)">
                  <select
                    className={inputClass}
                    value={reasonEventId}
                    onChange={(e) => setReasonEventId(Number(e.target.value))}
                  >
                    <option value={0}>NINGUNO</option>
                    {catalogs.reasonEvents.map((r: ReasonEvent) => (
                      <option key={r.id} value={r.id}>
                        {r.description}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Evento significativo (SIAT)">
                  <select
                    className={inputClass}
                    value={significantEventId}
                    onChange={(e) => setSignificantEventId(Number(e.target.value))}
                  >
                    <option value={0}>NINGUNO</option>
                    {catalogs.significantEvents.map((s: SignificantEvent) => (
                      <option key={s.id} value={s.id}>
                        #{s.number} - {s.reasonEvent?.description ?? s.reasonEventCode}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Fecha de emisiÃ³n (contingencia)"
              hint={
                canBackdateInvoice
                  ? 'Evento de contingencia: puede registrar la fecha real de la venta.'
                  : 'Se usa la fecha y hora actual.'
              }
            >
              <input
                className={inputClass}
                type="datetime-local"
                value={canBackdateInvoice ? saleDate : nowLocalDatetime()}
                max={nowLocalDatetime()}
                disabled={!canBackdateInvoice}
                onChange={(e) => setSaleDate(e.target.value)}
              />
            </Field>
            <Field label="Moneda">
              <select className={inputClass} value={money} onChange={(e) => setMoney(e.target.value)}>
                <option value="Bs">Bolivianos (Bs)</option>
                <option value="Sus">DÃ³lares (Sus)</option>
              </select>
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className={sectionTitleClass}>Tipo de excepciÃ³n</h4>
          <div className="flex flex-wrap gap-2">
            {Object.values(EXCEPTIONS).map((code) => (
              <label key={code} className={checkPill(exception === code)}>
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                  checked={exception === code}
                  onChange={() => selectException(code)}
                />
                {EXCEPTION_LABELS[code]}
              </label>
            ))}
          </div>
        </section>

        {isMinorSales && (
          <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-gray-700 dark:text-gray-300">
                <strong>Ventas menores pendientes (total &lt; 5 Bs)</strong>{' '}
                {minorLoading ? (
                  <span>Cargandoâ€¦</span>
                ) : minorError ? (
                  <span className="text-red-600 dark:text-red-400">{minorError}</span>
                ) : (
                  <span>
                    â€” {minorSales.length} venta(s),{' '}
                    {formatNumber(
                      minorSales.reduce((acc, s) => acc + factor(s.total), 0),
                      decimals.total,
                    )}{' '}
                    Bs
                  </span>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                startIcon={<RefreshCw className="h-4 w-4" />}
                onClick={() => void loadMinorSales()}
                disabled={minorLoading}
              >
                Recargar
              </Button>
            </div>

            {!minorLoading && !minorError && minorSales.length === 0 && (
              <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                No hay ventas pendientes con total menor a 5 Bs.
              </p>
            )}

            {minorSales.length > 0 && (
              <div className="mt-3 overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
                <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                  <thead className="bg-white/60 dark:bg-white/[0.03]">
                    <tr>
                      {['Venta', 'Tipo', 'Fecha', 'Cliente', 'Detalles', 'Total'].map((h) => (
                        <th
                          key={h}
                          className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {minorSales.map((s) => (
                      <tr key={s.id}>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-300">#{s.saleNum}</td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{s.saleType}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-gray-700 dark:text-gray-300">
                          {formatDateTimeStamp(s.saleDate)}
                        </td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-300">
                          {s.customer?.invoiceName ?? s.customer?.nit ?? 'â€”'}
                        </td>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{s.saleDetails.length}</td>
                        <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-300">
                          {formatNumber(s.total, decimals.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {showCustomer ? (
          <section className="space-y-4">
            <h4 className={sectionTitleClass}>Cliente</h4>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field label="Buscar cliente">
                <CustomerSearch
                  onSelect={(c) => {
                    setCustomerId(c.id);
                    setNitCustomer(c.nit);
                    setNameCustomer(c.invoiceName || c.name || '');
                    setComplement(c.complement ?? '');
                    setEmailCustomer(c.email ?? '');
                    if (c.identityDocumentTypeId) setIdentityDocumentTypeId(c.identityDocumentTypeId);
                  }}
                />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="NIT">
                  <input
                    className={inputClass}
                    value={nitCustomer}
                    onChange={(e) => setNitCustomer(e.target.value)}
                    placeholder="NIT del cliente"
                  />
                </Field>
                <Field label="Nombre / RazÃ³n social">
                  <input
                    className={inputClass}
                    value={nameCustomer}
                    onChange={(e) => setNameCustomer(e.target.value)}
                    placeholder="Nombre del cliente"
                  />
                </Field>
                <Field label="Complemento">
                  <input className={inputClass} value={complement} onChange={(e) => setComplement(e.target.value)} />
                </Field>
                <Field label="Correo">
                  <input className={inputClass} value={emailCustomer} onChange={(e) => setEmailCustomer(e.target.value)} />
                </Field>
              </div>
            </div>
          </section>
        ) : (
          <Alert
            variant="info"
            message={`Venta sin cliente (excepciÃ³n SIAT: ${EXCEPTION_LABELS[exception]}).`}
          />
        )}

        <section className="space-y-3">
          <h4 className={sectionTitleClass}>Detalle de venta</h4>
          {isMinorSales && details.length > 0 && (
            <Alert
              variant="info"
              message={`Detalles cargados automÃ¡ticamente desde ${minorSales.length} venta(s) menor(es) pendiente(s). No se editan aquÃ­ porque la factura se genera con los datos registrados en la venta.`}
            />
          )}
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  {['OpciÃ³n', 'CÃ³digo / DescripciÃ³n', 'Cantidad', 'U. Medida', 'Precio Unitario', 'Desc. Producto', 'Subtotal'].map((h) => (
                    <th
                      key={h}
                      className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                {details.map((d, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2">
                      {d.locked ? (
                        <Badge color="neutral" size="sm">
                          Venta #{minorSaleNumById.get(d.minor_sale_id ?? 0) ?? 'â€”'}
                        </Badge>
                      ) : (
                        <Button
                          variant="danger"
                          size="sm"
                          startIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => removeDetail(i)}
                        >
                          Eliminar
                        </Button>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {d.product_code && (
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-600 dark:bg-white/10 dark:text-gray-300">
                            {d.product_code}
                          </span>
                        )}
                        <span className="text-gray-800 dark:text-gray-200">{d.product_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        className={tableInputClass}
                        min={0}
                        step="0.01"
                        value={d.amount}
                        disabled={d.locked}
                        onChange={(e) => updateDetail(i, { amount: factor(e.target.value) })}
                      />
                    </td>
                    <td className="px-3 py-2 text-gray-700 dark:text-gray-300">
                      {typeof d.unit_measure === 'object' && d.unit_measure
                        ? d.unit_measure.description
                        : d.unit_measure || 'â€”'}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        className={tableInputClass}
                        min={0}
                        step="0.01"
                        value={d.selling_price}
                        disabled={d.locked}
                        onChange={(e) => updateDetail(i, { selling_price: factor(e.target.value) })}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        className={tableInputClass}
                        min={0}
                        step="0.01"
                        value={d.discount}
                        disabled={d.locked}
                        onChange={(e) => updateDetail(i, { discount: factor(e.target.value) })}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">
                      {formatNumber(d.subtotal, decimals.price)}
                    </td>
                  </tr>
                ))}

                {!isMinorSales && (
                  <tr className="bg-gray-50/60 dark:bg-white/[0.02]">
                    <td className="px-3 py-2">
                      <Button
                        variant="success"
                        size="sm"
                        startIcon={<Plus className="h-3.5 w-3.5" />}
                        onClick={addDetail}
                      >
                        Agregar
                      </Button>
                    </td>
                    <td className="px-3 py-2">
                      <ProductSearch onSelect={selectProduct} />
                      <input
                        type="text"
                        className={`${inputClass} mt-1`}
                        value={draft.description}
                        onChange={(e) => setDraft({ ...draft, description: e.target.value, product_name: e.target.value })}
                        placeholder="DescripciÃ³n"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        className={tableInputClass}
                        min={0}
                        step="0.01"
                        value={draft.amount}
                        onChange={(e) => setDraft({ ...draft, amount: factor(e.target.value) })}
                        onBlur={recalcDraft}
                      />
                    </td>
                    <td className="px-3 py-2 text-gray-700 dark:text-gray-300">
                      {typeof draft.unit_measure === 'object' && draft.unit_measure
                        ? draft.unit_measure.description
                        : draft.unit_measure || 'â€”'}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        className={tableInputClass}
                        min={0}
                        step="0.01"
                        value={draft.selling_price}
                        onChange={(e) => setDraft({ ...draft, selling_price: factor(e.target.value) })}
                        onBlur={recalcDraft}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        className={tableInputClass}
                        min={0}
                        step="0.01"
                        value={draft.discount}
                        onChange={(e) => setDraft({ ...draft, discount: factor(e.target.value) })}
                        onBlur={recalcDraft}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">
                      {formatNumber(draft.subtotal, decimals.price)}
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-gray-50/60 dark:bg-white/[0.02]">
                <tr>
                  <td colSpan={6} className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                    Sub Total ({money})
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">
                    {formatNumber(subtotal, decimals.total)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={6} className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                    Descuento ({money})
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      className={tableInputClass}
                      min={0}
                      step="0.01"
                      value={discount}
                      disabled={isMinorSales}
                      onChange={(e) => setDiscount(factor(e.target.value))}
                    />
                  </td>
                </tr>
                <tr>
                  <td colSpan={6} className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                    Total ({money})
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">
                    {formatNumber(total, decimals.total)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={6} className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                    Monto Gift Card ({money})
                  </td>
                  <td className="px-3 py-2 text-right text-gray-900 dark:text-white">
                    {checkGiftCard ? (
                      <input
                        type="number"
                        className={tableInputClass}
                        min={0}
                        step="0.01"
                        value={giftCardAmount}
                        onChange={(e) => setGiftCardAmount(factor(e.target.value))}
                      />
                    ) : (
                      formatNumber(0, decimals.total)
                    )}
                  </td>
                </tr>
                <tr>
                  <td colSpan={6} className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                    Monto a Pagar ({money})
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">
                    {formatNumber(totalToPay, decimals.total)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={6} className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                    Importe Base CrÃ©dito Fiscal (Bs)
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">
                    {formatNumber(taxCreditBase, decimals.total)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={6} className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                    Total en letras
                  </td>
                  <td className="px-3 py-2 text-right text-xs font-medium text-gray-700 dark:text-gray-300">
                    {totalLiteral}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className={sectionTitleClass}>Inventario</h4>
          <label className={checkPill(!isMinorSales && withdrawInventory)}>
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
              checked={!isMinorSales && withdrawInventory}
              disabled={isMinorSales}
              onChange={() => setWithdrawInventory((v) => !v)}
            />
            {isMinorSales
              ? 'Sin descuento de inventario (las ventas menores ya lo descontaron)'
              : 'Descontar inventario (1: descuento de inventario / 0: sin descuento)'}
          </label>
        </section>

        <section className="space-y-3">
          <h4 className={sectionTitleClass}>MÃ©todos de Pago</h4>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className={checkPill(checkEfectivo)}>
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                checked={checkEfectivo}
                onChange={toggleEfectivo}
              />
              EFECTIVO
            </label>
            <label className={`${checkPill(checkTarjeta)} flex-wrap`}>
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                checked={checkTarjeta}
                onChange={toggleTarjeta}
              />
              <span>TARJETA</span>
              {checkTarjeta && (
                <input
                  type="text"
                  className={`${inputClass} mt-1 w-full`}
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="NÃºmero de tarjeta"
                  maxLength={19}
                />
              )}
            </label>
            <label className={checkPill(checkGiftCard)}>
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                checked={checkGiftCard}
                onChange={toggleGiftCard}
              />
              GIFT CARD
            </label>
            <label className={`${checkPill(checkOtros)} flex-wrap`}>
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                checked={checkOtros}
                onChange={toggleOtros}
              />
              <span>OTROS</span>
              {checkOtros && (
                <select
                  className={`${inputClass} mt-1 w-full`}
                  value={paymentMethodTypeId}
                  onChange={(e) => setPaymentMethodTypeId(Number(e.target.value))}
                >
                  <option value={0}>Seleccionar mÃ©todo</option>
                  {catalogs.paymentMethodTypes.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.description}
                    </option>
                  ))}
                </select>
              )}
            </label>
          </div>
        </section>

        {error && <Alert variant="error" message={error} onClose={() => setError(null)} />}

        <div className="flex flex-wrap justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
          <Button variant="outline" onClick={resetForm} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={submitting}>
            {submitting ? 'Facturandoâ€¦' : 'Facturar'}
          </Button>
        </div>
      </div>
    </ComponentCard>
  );
}

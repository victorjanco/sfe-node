import { useState } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { apiPost } from '../api/client';
import { CustomerSearch } from './CustomerSearch';
import { ProductSearch } from './ProductSearch';
import { PdfViewer } from './PdfViewer';
import { Customer, Product, SaleDetailItem, SaleStorePayload } from '../types';
import { factor, formatNumber, nowLocalDatetime } from '../utils/format';
import { Alert, Badge, Button, ComponentCard } from './ui';
import { cn } from '../utils/cn';

interface NoteSaleFormProps {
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
}

const emptyDraft: DraftProduct = {
  product_name: '',
  description: '',
  cost_price: 0,
  selling_price: 0,
  amount: 1,
  discount: 0,
  subtotal: 0,
};

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

const smallNumInputClass =
  'w-24 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-right text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

export function NoteSaleForm({ onSuccess }: NoteSaleFormProps): JSX.Element {
  const [details, setDetails] = useState<SaleDetailItem[]>([]);
  const [draft, setDraft] = useState<DraftProduct>(emptyDraft);
  const [customerId, setCustomerId] = useState<number | undefined>(undefined);
  const [nitCustomer, setNitCustomer] = useState('');
  const [nameCustomer, setNameCustomer] = useState('');
  const [complement, setComplement] = useState('');
  const [emailCustomer, setEmailCustomer] = useState('');
  const [saleDate] = useState(nowLocalDatetime());
  const [discount, setDiscount] = useState(0);
  const [checkEfectivo, setCheckEfectivo] = useState(true);
  const [checkTarjeta, setCheckTarjeta] = useState(false);
  const [checkGiftCard, setCheckGiftCard] = useState(false);
  const [checkOtros, setCheckOtros] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [giftCardAmount, setGiftCardAmount] = useState(0);
  const [withdrawInventory, setWithdrawInventory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ saleId: number; saleNum: number; total: number } | null>(
    null,
  );
  const [showPdf, setShowPdf] = useState(false);

  const subtotal = details.reduce((acc, d) => acc + factor(d.subtotal), 0);
  const total = subtotal - discount;
  const totalToPay = total - giftCardAmount;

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
    });
  }

  function recalcDraft(): void {
    setDraft((d) => ({
      ...d,
      subtotal: factor(d.amount) * factor(d.selling_price) - factor(d.discount),
    }));
  }

  function addDetail(): void {
    if (!draft.product_name.trim()) return;
    const item: SaleDetailItem = {
      product_id: draft.product_id,
      product_code: draft.product_code,
      product_name: draft.product_name,
      description: draft.description,
      cost_price: factor(draft.cost_price),
      selling_price: factor(draft.selling_price),
      amount: factor(draft.amount),
      discount: factor(draft.discount),
      subtotal: factor(draft.subtotal),
      products_services_id: draft.products_services_id,
      unit_measure_id: draft.unit_measure_id,
      unit_measure: null,
    };
    setDetails([...details, item]);
    setDraft(emptyDraft);
  }

  function updateDetail(i: number, patch: Partial<SaleDetailItem>): void {
    setDetails((prev) => {
      const next = [...prev];
      next[i] = { ...next[i], ...patch };
      next[i].subtotal =
        factor(next[i].amount) * factor(next[i].selling_price) - factor(next[i].discount);
      return next;
    });
  }

  function removeDetail(i: number): void {
    setDetails(details.filter((_, idx) => idx !== i));
  }

  function toggleEfectivo(): void {
    setCheckEfectivo((v) => !v);
    setCheckTarjeta(false);
    setCheckGiftCard(false);
    setCheckOtros(false);
  }

  function toggleTarjeta(): void {
    setCheckTarjeta((v) => !v);
    if (!checkTarjeta) {
      setCheckEfectivo(false);
      setCheckGiftCard(false);
      setCheckOtros(false);
    } else {
      setCheckEfectivo(true);
    }
  }

  function toggleGiftCard(): void {
    setCheckGiftCard((v) => !v);
    if (!checkGiftCard) {
      setCheckEfectivo(false);
      setCheckTarjeta(false);
      setCheckOtros(false);
    } else {
      setCheckEfectivo(true);
    }
  }

  function toggleOtros(): void {
    setCheckOtros((v) => !v);
    if (!checkOtros) {
      setCheckEfectivo(false);
      setCheckTarjeta(false);
      setCheckGiftCard(false);
    } else {
      setCheckEfectivo(true);
    }
  }

  function resetForm(): void {
    setDetails([]);
    setDraft(emptyDraft);
    setDiscount(0);
    setGiftCardAmount(0);
    setCardNumber('');
    setCheckEfectivo(true);
    setCheckTarjeta(false);
    setCheckGiftCard(false);
    setCheckOtros(false);
    setError(null);
    setSuccess(null);
    setNitCustomer('');
    setNameCustomer('');
    setComplement('');
    setEmailCustomer('');
    setCustomerId(undefined);
    setWithdrawInventory(true);
  }

  async function submit(): Promise<void> {
    setError(null);
    if (details.length === 0) {
      setError('Agregue al menos un producto al detalle');
      return;
    }
    if (!(total > 0)) {
      setError('Total debe ser Mayor a 0.00');
      return;
    }

    const payload: SaleStorePayload = {
      id: 0,
      sale_type: 'NOTA VENTA',
      subtotal,
      discount,
      total,
      total_to_pay: totalToPay,
      tax_credit_base_amount: 0,
      customer_id: customerId,
      nit_customer: nitCustomer.trim(),
      name_customer: nameCustomer.trim(),
      email_customer: emailCustomer.trim(),
      complement: complement.trim(),
      sale_date: saleDate,
      change_type: 1,
      money: 'Bs',
      card_number: cardNumber.replace(/-/g, ''),
      gift_card_amount: factor(giftCardAmount),
      check_efectivo: checkEfectivo,
      check_tarjeta: checkTarjeta,
      check_gift_card: checkGiftCard,
      check_otros: checkOtros,
      exception_code: 0,
      type_exception: '0',
      inventory: withdrawInventory ? 1 : 0,
      array_detalle: details.map((d) => ({
        ...d,
        unit_measure:
          typeof d.unit_measure === 'object' && d.unit_measure
            ? d.unit_measure.description
            : d.unit_measure ?? '',
      })),
    };

    setSubmitting(true);
    try {
      const data = await apiPost<{ sale: { id: number; saleNum: number }; message?: string }>(
        '/sale/store_note',
        payload,
      );
      setSuccess({ saleId: data.sale.id, saleNum: data.sale.saleNum, total });
      onSuccess?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al registrar la nota de venta');
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <ComponentCard title="Nota de Venta registrada">
        <div className="space-y-4">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            Nota de venta <strong className="text-gray-900 dark:text-white">N° {success.saleNum}</strong>{' '}
            registrada por un total de{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              Bs {formatNumber(success.total)}
            </strong>
            .
          </p>
          <Alert variant="info" message="Esta venta no genera factura ni se envía al SIAT." />
          <div className="flex flex-wrap justify-end gap-2">
            <Button startIcon={<Printer className="h-4 w-4" />} onClick={() => setShowPdf(true)}>
              Imprimir Nota de Venta
            </Button>
            <Button variant="outline" onClick={resetForm}>
              Nueva Nota de Venta
            </Button>
            <Button variant="outline" onClick={resetForm}>
              Cerrar
            </Button>
          </div>
          {showPdf && (
            <PdfViewer id={success.saleId} kind="nota" onClose={() => setShowPdf(false)} />
          )}
        </div>
      </ComponentCard>
    );
  }

  return (
    <ComponentCard
      title="Registrar Nota de Venta (sin factura)"
      headerRight={
        <Badge variant="solid" color="primary" size="md">
          Bs
        </Badge>
      }
    >
      <div className="space-y-6">
        <div className="space-y-4 rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-white/[0.02]">
          <div>
            <label className={labelClass}>Cliente (opcional)</label>
            <CustomerSearch
              onSelect={(c: Customer) => {
                setCustomerId(c.id);
                setNitCustomer(c.nit);
                setNameCustomer(c.invoiceName || c.name || '');
                setComplement(c.complement ?? '');
                setEmailCustomer(c.email ?? '');
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelClass}>NIT</label>
              <input
                className={inputClass}
                value={nitCustomer}
                onChange={(e) => setNitCustomer(e.target.value)}
                placeholder="NIT del cliente"
              />
            </div>
            <div>
              <label className={labelClass}>Nombre / Razón social</label>
              <input
                className={inputClass}
                value={nameCustomer}
                onChange={(e) => setNameCustomer(e.target.value)}
                placeholder="Nombre del cliente"
              />
            </div>
            <div>
              <label className={labelClass}>Complemento</label>
              <input
                className={inputClass}
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Correo</label>
              <input
                className={inputClass}
                value={emailCustomer}
                onChange={(e) => setEmailCustomer(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Detalle de la Nota de Venta
          </h4>
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Opción</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Código / Descripción</th>
                  <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Cantidad</th>
                  <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Precio Unitario</th>
                  <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Desc. Producto</th>
                  <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                {details.map((d, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2">
                      <Button
                        variant="danger"
                        size="sm"
                        startIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => removeDetail(i)}
                      >
                        Eliminar
                      </Button>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-col">
                        {d.product_code && (
                          <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
                            {d.product_code}
                          </span>
                        )}
                        <span className="font-medium text-gray-900 dark:text-white">
                          {d.product_name}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        className={smallNumInputClass}
                        min={0}
                        step="0.01"
                        value={d.amount}
                        onChange={(e) => updateDetail(i, { amount: factor(e.target.value) })}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        className={smallNumInputClass}
                        min={0}
                        step="0.01"
                        value={d.selling_price}
                        onChange={(e) =>
                          updateDetail(i, { selling_price: factor(e.target.value) })
                        }
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        className={smallNumInputClass}
                        min={0}
                        step="0.01"
                        value={d.discount}
                        onChange={(e) => updateDetail(i, { discount: factor(e.target.value) })}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">
                      {formatNumber(d.subtotal)}
                    </td>
                  </tr>
                ))}

                <tr className="bg-gray-50/70 dark:bg-white/[0.02]">
                  <td className="px-3 py-2.5 align-top">
                    <Button
                      variant="success"
                      size="sm"
                      startIcon={<Plus className="h-3.5 w-3.5" />}
                      onClick={addDetail}
                    >
                      Agregar
                    </Button>
                  </td>
                  <td className="space-y-1.5 px-3 py-2.5 align-top">
                    <ProductSearch
                      onSelect={selectProduct}
                      placeholder="Buscar producto o escribir descripción"
                    />
                    <input
                      type="text"
                      className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                      value={draft.description}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          description: e.target.value,
                          product_name: e.target.value,
                        })
                      }
                      placeholder="Descripción"
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right align-top">
                    <input
                      type="number"
                      className={smallNumInputClass}
                      min={0}
                      step="0.01"
                      value={draft.amount}
                      onChange={(e) => setDraft({ ...draft, amount: factor(e.target.value) })}
                      onBlur={recalcDraft}
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right align-top">
                    <input
                      type="number"
                      className={smallNumInputClass}
                      min={0}
                      step="0.01"
                      value={draft.selling_price}
                      onChange={(e) =>
                        setDraft({ ...draft, selling_price: factor(e.target.value) })
                      }
                      onBlur={recalcDraft}
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right align-top">
                    <input
                      type="number"
                      className={smallNumInputClass}
                      min={0}
                      step="0.01"
                      value={draft.discount}
                      onChange={(e) => setDraft({ ...draft, discount: factor(e.target.value) })}
                      onBlur={recalcDraft}
                    />
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-gray-700 dark:text-gray-300">
                    {formatNumber(draft.subtotal)}
                  </td>
                </tr>
              </tbody>
              <tfoot className="bg-gray-50 font-semibold dark:bg-white/[0.04]">
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-right text-gray-700 dark:text-gray-300">
                    Sub Total (Bs)
                  </td>
                  <td className="px-3 py-2 text-right text-gray-900 dark:text-white">
                    {formatNumber(subtotal)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-right text-gray-700 dark:text-gray-300">
                    Descuento (Bs)
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      className={smallNumInputClass}
                      min={0}
                      step="0.01"
                      value={discount}
                      onChange={(e) => setDiscount(factor(e.target.value))}
                    />
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-right text-gray-700 dark:text-gray-300">
                    Total (Bs)
                  </td>
                  <td className="px-3 py-2 text-right text-gray-900 dark:text-white">
                    {formatNumber(total)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-right text-gray-700 dark:text-gray-300">
                    Monto Gift Card (Bs)
                  </td>
                  <td className="px-3 py-2 text-right">
                    {checkGiftCard ? (
                      <input
                        type="number"
                        className={smallNumInputClass}
                        min={0}
                        step="0.01"
                        value={giftCardAmount}
                        onChange={(e) => setGiftCardAmount(factor(e.target.value))}
                      />
                    ) : (
                      formatNumber(0)
                    )}
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="px-3 py-2.5 text-right text-gray-900 dark:text-white">
                    Monto a Pagar (Bs)
                  </td>
                  <td className="px-3 py-2.5 text-right text-base font-bold text-brand-600 dark:text-brand-300">
                    {formatNumber(totalToPay)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Inventario
            </h4>
            <label
              className={cn(
                'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm transition-colors',
                withdrawInventory
                  ? 'border-brand-500 bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300',
              )}
            >
              <input
                type="checkbox"
                checked={withdrawInventory}
                onChange={() => setWithdrawInventory((v) => !v)}
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
              />
              Descontar inventario (1: descuento de inventario / 0: sin descuento)
            </label>
          </div>

          <div>
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Métodos de Pago
            </h4>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                  checkEfectivo
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300',
                )}
              >
                <input
                  type="checkbox"
                  checked={checkEfectivo}
                  onChange={toggleEfectivo}
                  className="h-4 w-4 rounded border-gray-300 text-brand-500"
                />
                EFECTIVO
              </label>

              <label
                className={cn(
                  'flex cursor-pointer flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                  checkTarjeta
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300',
                )}
              >
                <input
                  type="checkbox"
                  checked={checkTarjeta}
                  onChange={toggleTarjeta}
                  className="h-4 w-4 rounded border-gray-300 text-brand-500"
                />
                TARJETA
              </label>

              <label
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                  checkGiftCard
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300',
                )}
              >
                <input
                  type="checkbox"
                  checked={checkGiftCard}
                  onChange={toggleGiftCard}
                  className="h-4 w-4 rounded border-gray-300 text-brand-500"
                />
                GIFT CARD
              </label>

              <label
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                  checkOtros
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300',
                )}
              >
                <input
                  type="checkbox"
                  checked={checkOtros}
                  onChange={toggleOtros}
                  className="h-4 w-4 rounded border-gray-300 text-brand-500"
                />
                OTROS
              </label>
            </div>
            {checkTarjeta && (
              <div className="mt-2.5">
                <input
                  type="text"
                  className={inputClass}
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="Número de tarjeta"
                  maxLength={19}
                />
              </div>
            )}
          </div>
        </div>

        {error && <Alert variant="error" message={error} onClose={() => setError(null)} />}

        <div className="flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
          <Button variant="outline" onClick={resetForm} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={submitting}>
            {submitting ? 'Registrando…' : 'Registrar Nota de Venta'}
          </Button>
        </div>
      </div>
    </ComponentCard>
  );
}

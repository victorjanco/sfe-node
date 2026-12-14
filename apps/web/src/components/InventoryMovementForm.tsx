import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiGet, apiPost } from '../api/client';
import { ProductSearch } from './ProductSearch';
import {
  Product,
  Warehouse,
  InventoryEntryType,
  InventoryExitType,
  ENTRY_TYPE_LABELS,
  EXIT_TYPE_LABELS,
} from '../types';
import { factor, formatNumber } from '../utils/format';
import { Alert, Button, ComponentCard } from './ui';

interface Props {
  mode: 'entry' | 'exit';
}

interface DraftRow {
  productId?: number;
  productName: string;
  productCode?: string;
  quantity: number;
  costPrice: number;
}

interface DetailRow {
  productId: number;
  productName: string;
  productCode?: string;
  quantity: number;
  costPrice: number;
}

const emptyDraft: DraftRow = { productName: '', quantity: 1, costPrice: 0 };

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

export function InventoryMovementForm({ mode }: Props): JSX.Element {
  const isEntry = mode === 'entry';

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState<number | undefined>(undefined);
  const [movementType, setMovementType] = useState<string>(
    isEntry ? 'INITIAL' : 'ADJUSTMENT',
  );
  const [reference, setReference] = useState('');
  const [details, setDetails] = useState<DetailRow[]>([]);
  const [draft, setDraft] = useState<DraftRow>(emptyDraft);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    apiGet<Warehouse[]>('/inventory/warehouses')
      .then((whs) => {
        setWarehouses(whs);
        if (whs.length > 0) setWarehouseId(whs[0].id);
      })
      .catch(() => setWarehouses([]));
  }, []);

  function selectProduct(p: Product): void {
    setDraft({
      productId: p.id,
      productName: p.tradename,
      productCode: p.code,
      quantity: 1,
      costPrice: factor(p.costPrice),
    });
  }

  function addDetail(): void {
    if (!draft.productId || !draft.productName.trim()) return;
    setDetails([
      ...details,
      {
        productId: draft.productId,
        productName: draft.productName,
        productCode: draft.productCode,
        quantity: factor(draft.quantity),
        costPrice: factor(draft.costPrice),
      },
    ]);
    setDraft(emptyDraft);
  }

  function removeDetail(i: number): void {
    setDetails(details.filter((_, idx) => idx !== i));
  }

  function resetForm(): void {
    setDetails([]);
    setDraft(emptyDraft);
    setReference('');
    setMovementType(isEntry ? 'INITIAL' : 'ADJUSTMENT');
    setError(null);
    setSuccess(null);
  }

  async function submit(): Promise<void> {
    setError(null);
    if (!warehouseId) {
      setError('Seleccione un almacén');
      return;
    }
    if (details.length === 0) {
      setError('Agregue al menos un producto al detalle');
      return;
    }

    const base = {
      warehouseId,
      reference: reference.trim() || undefined,
      details: details.map((d) => ({
        productId: d.productId,
        quantity: d.quantity,
        costPrice: d.costPrice,
      })),
    };

    setSubmitting(true);
    try {
      if (isEntry) {
        await apiPost('/inventory/entries', {
          entryType: movementType as InventoryEntryType,
          ...base,
        });
        setSuccess('Ingreso de inventario registrado correctamente.');
      } else {
        await apiPost('/inventory/exits', {
          exitType: movementType as InventoryExitType,
          ...base,
        });
        setSuccess('Salida de inventario registrada correctamente.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al registrar el movimiento');
    } finally {
      setSubmitting(false);
    }
  }

  const types = isEntry
    ? (Object.keys(ENTRY_TYPE_LABELS) as InventoryEntryType[])
    : (Object.keys(EXIT_TYPE_LABELS) as InventoryExitType[]);
  const labels = (isEntry ? ENTRY_TYPE_LABELS : EXIT_TYPE_LABELS) as Record<string, string>;

  if (success) {
    return (
      <ComponentCard title={isEntry ? 'Ingreso de Inventario' : 'Salida de Inventario'}>
        <div className="space-y-4">
          <Alert variant="success" message={success} />
          <div className="flex justify-end gap-2">
            <Button onClick={resetForm}>Nuevo movimiento</Button>
            <Button variant="outline" onClick={resetForm}>
              Cerrar
            </Button>
          </div>
        </div>
      </ComponentCard>
    );
  }

  const total = details.reduce(
    (acc, d) => acc + d.quantity * (isEntry ? d.costPrice : 0),
    0,
  );

  return (
    <ComponentCard
      title={isEntry ? 'Registrar Ingreso de Inventario' : 'Registrar Salida de Inventario'}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className={labelClass}>Almacén</label>
            <select
              className={inputClass}
              value={warehouseId ?? ''}
              onChange={(e) =>
                setWarehouseId(e.target.value ? Number(e.target.value) : undefined)
              }
            >
              <option value="">Seleccione…</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Tipo</label>
            <select
              className={inputClass}
              value={movementType}
              onChange={(e) => setMovementType(e.target.value)}
            >
              {types.map((t) => (
                <option key={t} value={t}>
                  {labels[t]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Referencia (opcional)</label>
            <input
              className={inputClass}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Ej: COMPRA N° 123"
            />
          </div>
        </div>

        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Detalle del movimiento
          </h4>
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Opción</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Código / Producto</th>
                  <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Cantidad</th>
                  {isEntry && (
                    <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">
                      Costo Unitario (Bs)
                    </th>
                  )}
                  {isEntry && (
                    <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">
                      Subtotal (Bs)
                    </th>
                  )}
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
                        {d.productCode && (
                          <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
                            {d.productCode}
                          </span>
                        )}
                        <span className="font-medium text-gray-900 dark:text-white">
                          {d.productName}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right text-gray-800 dark:text-gray-200">
                      {formatNumber(d.quantity)}
                    </td>
                    {isEntry && (
                      <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-300">
                        Bs {formatNumber(d.costPrice)}
                      </td>
                    )}
                    {isEntry && (
                      <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">
                        Bs {formatNumber(d.quantity * d.costPrice)}
                      </td>
                    )}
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
                  <td className="px-3 py-2.5 align-top">
                    <ProductSearch
                      onSelect={selectProduct}
                      placeholder="Buscar producto por código o nombre"
                    />
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <input
                      type="number"
                      className="w-28 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-right text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                      min={0}
                      step="0.01"
                      value={draft.quantity}
                      onChange={(e) => setDraft({ ...draft, quantity: factor(e.target.value) })}
                    />
                  </td>
                  {isEntry && (
                    <td className="px-3 py-2.5 align-top">
                      <input
                        type="number"
                        className="w-28 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-right text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                        min={0}
                        step="0.01"
                        value={draft.costPrice}
                        onChange={(e) => setDraft({ ...draft, costPrice: factor(e.target.value) })}
                      />
                    </td>
                  )}
                  {isEntry && (
                    <td className="px-3 py-3 text-right font-medium text-gray-700 dark:text-gray-300">
                      {formatNumber(draft.quantity * draft.costPrice)}
                    </td>
                  )}
                </tr>
              </tbody>
              {isEntry && (
                <tfoot className="bg-gray-50 font-semibold dark:bg-white/[0.04]">
                  <tr>
                    <td colSpan={4} className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-300">
                      Total (Bs)
                    </td>
                    <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white">
                      {formatNumber(total)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {error && <Alert variant="error" message={error} onClose={() => setError(null)} />}

        <div className="flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
          <Button variant="outline" onClick={resetForm} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={submitting}>
            {submitting ? 'Registrando…' : isEntry ? 'Registrar Ingreso' : 'Registrar Salida'}
          </Button>
        </div>
      </div>
    </ComponentCard>
  );
}

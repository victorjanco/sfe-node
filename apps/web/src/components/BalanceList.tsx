import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiGet } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { InventoryBalanceRow, Product, Warehouse } from '../types';
import { formatNumber } from '../utils/format';
import { Alert, Button, ComponentCard, Pagination } from './ui';

const controlClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

type BalanceFilters = {
  from: string;
  to: string;
  product_id?: number;
  warehouse_id?: number;
};

interface BalanceSummary {
  initialQty: number;
  initialValue: number;
  entriesQty: number;
  entriesValue: number;
  exitsQty: number;
  exitsValue: number;
  finalQty: number;
  finalValue: number;
}

interface BalancePage {
  items: InventoryBalanceRow[];
  total: number;
  page: number;
  pageSize: number;
  summary: BalanceSummary;
}

const EMPTY_SUMMARY: BalanceSummary = {
  initialQty: 0,
  initialValue: 0,
  entriesQty: 0,
  entriesValue: 0,
  exitsQty: 0,
  exitsValue: 0,
  finalQty: 0,
  finalValue: 0,
};

export function BalanceList(): JSX.Element {
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [summary, setSummary] = useState<BalanceSummary>(EMPTY_SUMMARY);

  const {
    rows,
    total,
    page,
    pageSize,
    filters,
    loading,
    error,
    setPage,
    setPageSize,
    setFilter,
    reload,
    setError,
  } = useServerTable<InventoryBalanceRow, BalanceFilters>({
    initialPageSize: 20,
    initialFilters: { from: '', to: '' },
    fetcher: async (params) => {
      const data = await apiGet<BalancePage>('/inventory/balance', params);
      setSummary(data.summary ?? EMPTY_SUMMARY);
      return data;
    },
  });

  useEffect(() => {
    void Promise.all([
      apiGet<Product[]>('/product/get_list_enabled'),
      apiGet<Warehouse[]>('/inventory/warehouses'),
    ])
      .then(([prods, whs]) => {
        setProducts(prods);
        setWarehouses(whs);
      })
      .catch(() => {
        setProducts([]);
        setWarehouses([]);
      });
  }, []);

  if (loading && rows.length === 0) {
    return (
      <ComponentCard title="Balance de Inventario">
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando balance…
        </div>
      </ComponentCard>
    );
  }

  if (error && rows.length === 0) {
    return (
      <ComponentCard title="Balance de Inventario">
        <div className="space-y-4">
          <Alert variant="error" message={error} />
          <Button
            variant="outline"
            size="sm"
            startIcon={<RefreshCw className="h-4 w-4" />}
            onClick={reload}
          >
            Reintentar
          </Button>
        </div>
      </ComponentCard>
    );
  }

  return (
    <ComponentCard
      title="Balance de Inventario"
      description={`${total} línea${total === 1 ? '' : 's'} de balance`}
      headerRight={
        <Button
          variant="outline"
          size="sm"
          startIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={reload}
        >
          Actualizar
        </Button>
      }
      bodyClassName="p-0"
    >
      <div className="grid grid-cols-1 gap-4 border-b border-gray-100 p-6 dark:border-gray-800 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className={labelClass}>Desde</label>
          <input
            className={controlClass}
            type="date"
            value={filters.from}
            onChange={(e) => setFilter('from', e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass}>Hasta</label>
          <input
            className={controlClass}
            type="date"
            value={filters.to}
            onChange={(e) => setFilter('to', e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass}>Producto</label>
          <select
            className={controlClass}
            value={filters.product_id ?? ''}
            onChange={(e) =>
              setFilter('product_id', e.target.value ? Number(e.target.value) : undefined)
            }
          >
            <option value="">Todos</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.tradename}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Almacén</label>
          <select
            className={controlClass}
            value={filters.warehouse_id ?? ''}
            onChange={(e) =>
              setFilter('warehouse_id', e.target.value ? Number(e.target.value) : undefined)
            }
          >
            <option value="">Todos</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && rows.length > 0 && (
        <div className="px-6 pt-6">
          <Alert variant="error" message={error} onClose={() => setError(null)} />
        </div>
      )}

      {rows.length === 0 ? (
        <div className="p-6">
          <Alert variant="info" message="No hay movimientos para el periodo seleccionado." />
        </div>
      ) : (
        <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
          <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th
                  rowSpan={2}
                  className="border-r border-gray-200 px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:border-gray-800 dark:text-gray-400"
                >
                  Producto
                </th>
                <th
                  rowSpan={2}
                  className="border-r border-gray-200 px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:border-gray-800 dark:text-gray-400"
                >
                  Almacén
                </th>
                <th
                  colSpan={2}
                  className="border-b border-r border-gray-200 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-gray-600 dark:border-gray-800 dark:text-gray-300"
                >
                  Saldo Inicial
                </th>
                <th
                  colSpan={2}
                  className="border-b border-r border-gray-200 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:border-gray-800 dark:text-emerald-400"
                >
                  Entradas
                </th>
                <th
                  colSpan={2}
                  className="border-b border-r border-gray-200 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-red-700 dark:border-gray-800 dark:text-red-400"
                >
                  Salidas
                </th>
                <th
                  colSpan={2}
                  className="border-b border-gray-200 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-brand-700 dark:border-gray-800 dark:text-brand-300"
                >
                  Saldo Final
                </th>
              </tr>
              <tr>
                <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">Cant.</th>
                <th className="border-r border-gray-200 px-3 py-2 text-right text-[11px] font-semibold uppercase text-gray-500 dark:border-gray-800 dark:text-gray-400">Valor (Bs)</th>
                <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">Cant.</th>
                <th className="border-r border-gray-200 px-3 py-2 text-right text-[11px] font-semibold uppercase text-gray-500 dark:border-gray-800 dark:text-gray-400">Valor (Bs)</th>
                <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">Cant.</th>
                <th className="border-r border-gray-200 px-3 py-2 text-right text-[11px] font-semibold uppercase text-gray-500 dark:border-gray-800 dark:text-gray-400">Valor (Bs)</th>
                <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">Cant.</th>
                <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">Valor (Bs)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {rows.map((r) => (
                <tr
                  key={`${r.product.id}-${r.warehouse.id}`}
                  className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                >
                  <td className="border-r border-gray-100 px-3 py-2.5 dark:border-gray-800">
                    <div className="flex flex-col">
                      <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
                        {r.product.code}
                      </span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {r.product.tradename}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-r border-gray-100 px-3 py-2.5 text-gray-600 dark:border-gray-800 dark:text-gray-300">
                    {r.warehouse?.name ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right text-gray-600 dark:text-gray-300">
                    {formatNumber(r.initialQty)}
                  </td>
                  <td className="whitespace-nowrap border-r border-gray-100 px-3 py-2.5 text-right text-gray-600 dark:border-gray-800 dark:text-gray-300">
                    Bs {formatNumber(r.initialValue)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right text-emerald-700 dark:text-emerald-400">
                    {formatNumber(r.entriesQty)}
                  </td>
                  <td className="whitespace-nowrap border-r border-gray-100 px-3 py-2.5 text-right text-emerald-700 dark:border-gray-800 dark:text-emerald-400">
                    Bs {formatNumber(r.entriesValue)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right text-red-700 dark:text-red-400">
                    {formatNumber(r.exitsQty)}
                  </td>
                  <td className="whitespace-nowrap border-r border-gray-100 px-3 py-2.5 text-right text-red-700 dark:border-gray-800 dark:text-red-400">
                    Bs {formatNumber(r.exitsValue)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-gray-900 dark:text-white">
                    {formatNumber(r.finalQty)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-gray-900 dark:text-white">
                    Bs {formatNumber(r.finalValue)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50 font-semibold text-gray-900 dark:bg-white/[0.04] dark:text-white">
              <tr>
                <td colSpan={2} className="border-r border-gray-200 px-3 py-3 text-right dark:border-gray-800">
                  TOTAL
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right">
                  {formatNumber(summary.initialQty)}
                </td>
                <td className="whitespace-nowrap border-r border-gray-200 px-3 py-3 text-right dark:border-gray-800">
                  Bs {formatNumber(summary.initialValue)}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right text-emerald-700 dark:text-emerald-400">
                  {formatNumber(summary.entriesQty)}
                </td>
                <td className="whitespace-nowrap border-r border-gray-200 px-3 py-3 text-right text-emerald-700 dark:border-gray-800 dark:text-emerald-400">
                  Bs {formatNumber(summary.entriesValue)}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right text-red-700 dark:text-red-400">
                  {formatNumber(summary.exitsQty)}
                </td>
                <td className="whitespace-nowrap border-r border-gray-200 px-3 py-3 text-right text-red-700 dark:border-gray-800 dark:text-red-400">
                  Bs {formatNumber(summary.exitsValue)}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right">
                  {formatNumber(summary.finalQty)}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right">
                  Bs {formatNumber(summary.finalValue)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {total > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          disabled={loading}
        />
      )}
    </ComponentCard>
  );
}

import { useEffect, useState } from 'react';
import { RefreshCw, Search, Wallet } from 'lucide-react';
import { apiGet } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { InventoryRow, Warehouse } from '../types';
import { formatNumber } from '../utils/format';
import { Alert, Badge, Button, ComponentCard, Pagination } from './ui';

const controlClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

type StockFilters = { warehouse_id?: number; search: string };

interface StockPage {
  items: InventoryRow[];
  total: number;
  page: number;
  pageSize: number;
  summary: { totalValue: number };
}

export function InventoryList(): JSX.Element {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [totalValue, setTotalValue] = useState(0);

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
  } = useServerTable<InventoryRow, StockFilters>({
    initialPageSize: 20,
    initialFilters: { search: '' },
    fetcher: async (params) => {
      const data = await apiGet<StockPage>('/inventory', params);
      setTotalValue(data.summary?.totalValue ?? 0);
      return data;
    },
  });

  useEffect(() => {
    apiGet<Warehouse[]>('/inventory/warehouses')
      .then(setWarehouses)
      .catch(() => setWarehouses([]));
  }, []);

  if (loading && rows.length === 0) {
    return (
      <ComponentCard title="Stock por Producto">
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando inventario…
        </div>
      </ComponentCard>
    );
  }

  if (error && rows.length === 0) {
    return (
      <ComponentCard title="Stock por Producto">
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
      title="Stock por Producto"
      description={`${total} registro${total === 1 ? '' : 's'} en stock`}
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
      <div className="grid grid-cols-1 gap-4 border-b border-gray-100 p-6 dark:border-gray-800 md:grid-cols-3">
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

        <div>
          <label className={labelClass}>Buscar producto</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              className={`${controlClass} pl-9`}
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
              placeholder="Código o nombre"
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>Valor total del stock</label>
          <div className="flex h-[38px] items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3.5 text-sm font-bold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300">
            <Wallet className="h-4 w-4" />
            <span>Bs {formatNumber(totalValue)}</span>
          </div>
        </div>
      </div>

      {error && rows.length > 0 && (
        <div className="px-6 pt-6">
          <Alert variant="error" message={error} onClose={() => setError(null)} />
        </div>
      )}

      {rows.length === 0 ? (
        <div className="p-6">
          <Alert variant="info" message="No hay stock registrado." />
        </div>
      ) : (
        <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Código</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Producto</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Almacén</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Cantidad</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Costo Unit.</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Valor Total</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {rows.map((r) => {
                const low = Number(r.quantity) <= r.product.minimumStock;
                return (
                  <tr
                    key={r.id}
                    className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300">
                        {r.product.code}
                      </code>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                      {r.product.tradename}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {r.warehouse?.name ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-gray-800 dark:text-gray-200">
                      <span className="inline-flex items-center gap-1.5">
                        {formatNumber(r.quantity)}
                        {low && (
                          <Badge color="error" size="sm">
                            Mín.
                          </Badge>
                        )}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600 dark:text-gray-300">
                      Bs {formatNumber(r.unitCost)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900 dark:text-white">
                      Bs {formatNumber(Number(r.quantity) * Number(r.unitCost))}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge color={low ? 'error' : 'success'} size="sm">
                        {low ? 'Stock bajo' : 'OK'}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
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

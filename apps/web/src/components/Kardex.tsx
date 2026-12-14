import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiGet } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { InventoryMovementRow, Product, Warehouse } from '../types';
import { formatDate, formatNumber } from '../utils/format';
import { Alert, Badge, Button, ComponentCard, Pagination } from './ui';

const controlClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

type KardexFilters = { product_id?: number; warehouse_id?: number };

interface KardexResponse {
  items: InventoryMovementRow[];
  total: number;
  page: number;
  pageSize: number;
}

export function Kardex(): JSX.Element {
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);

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
  } = useServerTable<InventoryMovementRow, KardexFilters>({
    initialPageSize: 50,
    initialFilters: {},
    fetcher: (params) => apiGet<KardexResponse>('/inventory/kardex', params),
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
      <ComponentCard title="Kardex de Movimientos">
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando kardex…
        </div>
      </ComponentCard>
    );
  }

  if (error && rows.length === 0) {
    return (
      <ComponentCard title="Kardex de Movimientos">
        <div className="space-y-4">
          <Alert variant="error" message={error} />
          <Button variant="outline" size="sm" startIcon={<RefreshCw className="h-4 w-4" />} onClick={reload}>
            Reintentar
          </Button>
        </div>
      </ComponentCard>
    );
  }

  return (
    <ComponentCard
      title="Kardex de Movimientos"
      description={`${total} movimiento${total === 1 ? '' : 's'} registrado${total === 1 ? '' : 's'}`}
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
      <div className="grid grid-cols-1 gap-4 border-b border-gray-100 p-6 dark:border-gray-800 sm:grid-cols-2">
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
          <Alert variant="info" message="No hay movimientos registrados." />
        </div>
      ) : (
        <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Fecha</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Tipo</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Producto</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Almacén</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Cantidad</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Costo Unit.</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Stock Resultante</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Referencia</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Usuario</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {rows.map((m) => (
                <tr
                  key={m.id}
                  className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                >
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                    {formatDate(m.createdAt)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Badge color={m.movementType === 'IN' ? 'success' : 'error'} size="sm">
                      {m.movementType === 'IN' ? 'INGRESO' : 'SALIDA'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col">
                      <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
                        {m.product.code}
                      </span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {m.product.tradename}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                    {m.warehouse?.name ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-gray-800 dark:text-gray-200">
                    {formatNumber(m.quantity)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600 dark:text-gray-300">
                    Bs {formatNumber(m.unitCost)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900 dark:text-white">
                    {formatNumber(m.stockAfter)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                    {m.referenceType} #{m.referenceId ?? ''}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                    {m.user?.username ?? '—'}
                  </td>
                </tr>
              ))}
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

import { useEffect, useState } from 'react';
import { ArrowLeft, Ban, Eye, Plus } from 'lucide-react';
import { apiGet, apiPut } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useServerTable } from '../hooks/useServerTable';
import { InventoryMovementForm } from './InventoryMovementForm';
import { Warehouse } from '../types';
import { formatDate, formatNumber } from '../utils/format';
import { Alert, Badge, Button, ComponentCard, Modal, Pagination } from './ui';

interface ExitHeader {
  id: number;
  exitType: string;
  reference: string | null;
  total: string;
  state: number;
  saleId: number | null;
  createdAt: string | null;
  warehouse: Warehouse;
  user: { username: string };
  _count: { details: number };
}

interface ExitDetail {
  id: number;
  quantity: string;
  costPrice: string;
  product: { id: number; code: string; tradename: string };
  unitMeasure: { description: string } | null;
}

interface ExitFull extends ExitHeader {
  details: ExitDetail[];
}

interface ExitPage {
  items: ExitHeader[];
  total: number;
  page: number;
  pageSize: number;
}

type ExitFilters = { warehouse_id?: number };

const EXIT_TYPE_LABELS: Record<string, string> = {
  SALE: 'Venta',
  ADJUSTMENT: 'Ajuste',
  LOSS: 'Pérdida',
  TRANSFER: 'Traspaso',
  OTHER: 'Otro',
};

const selectClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

export function InventoryExitsList(): JSX.Element {
  const { user } = useAuth();
  const isFullAccess = user?.permissions.includes('system.full_access') ?? false;
  const canCreate = isFullAccess || (user?.permissions.includes('inventory_exits.create') ?? false);
  const canDelete = isFullAccess || (user?.permissions.includes('inventory_exits.delete') ?? false);

  const [showForm, setShowForm] = useState(false);
  const [detail, setDetail] = useState<ExitFull | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [annulling, setAnnulling] = useState<number | null>(null);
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
  } = useServerTable<ExitHeader, ExitFilters>({
    initialPageSize: 20,
    initialFilters: {},
    fetcher: (params) => apiGet<ExitPage>('/inventory/exits', params),
  });

  useEffect(() => {
    apiGet<Warehouse[]>('/inventory/warehouses')
      .then(setWarehouses)
      .catch(() => setWarehouses([]));
  }, []);

  async function openDetail(id: number): Promise<void> {
    setDetailLoading(true);
    setError(null);
    try {
      const data = await apiGet<ExitFull>(`/inventory/exits/${id}`);
      setDetail(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar la salida');
    } finally {
      setDetailLoading(false);
    }
  }

  async function annul(id: number): Promise<void> {
    if (!window.confirm(`¿Anular la salida #${id}? El stock será devuelto al almacén.`)) return;
    setAnnulling(id);
    setError(null);
    try {
      await apiPut(`/inventory/exits/${id}/anular`, {});
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al anular la salida');
    } finally {
      setAnnulling(null);
    }
  }

  if (showForm) {
    return (
      <div className="space-y-4">
        <InventoryMovementForm mode="exit" />
        <div className="flex justify-end">
          <Button
            variant="outline"
            startIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => {
              setShowForm(false);
              reload();
            }}
          >
            Volver al listado
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <ComponentCard
        title="Salidas de Inventario"
        description={`${total} salida${total === 1 ? '' : 's'} registrada${total === 1 ? '' : 's'}`}
        headerRight={
          canCreate && (
            <Button
              variant="primary"
              size="sm"
              startIcon={<Plus className="h-4 w-4" />}
              onClick={() => setShowForm(true)}
            >
              Nueva Salida
            </Button>
          )
        }
        bodyClassName="p-0"
      >
        <div className="grid grid-cols-1 gap-4 border-b border-gray-100 p-6 dark:border-gray-800 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400">
              Filtrar por almacén
            </label>
            <select
              className={selectClass}
              value={filters.warehouse_id ?? ''}
              onChange={(e) =>
                setFilter('warehouse_id', e.target.value === '' ? undefined : Number(e.target.value))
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

        {error && (
          <div className="p-4">
            <Alert variant="error" message={error} onClose={() => setError(null)} />
          </div>
        )}

        {loading && rows.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            Cargando salidas…
          </div>
        ) : rows.length === 0 && !error ? (
          <div className="p-6">
            <Alert variant="info" message="No hay salidas registradas." />
          </div>
        ) : (
          <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">#</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Fecha</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Tipo</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Referencia</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Almacén</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Usuario</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Ítems</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Total (Bs)</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-800 dark:text-gray-200">
                      {r.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {formatDate(r.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700 dark:text-gray-300">
                      {EXIT_TYPE_LABELS[r.exitType] ?? r.exitType}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {r.reference ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {r.warehouse?.name ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {r.user?.username ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600 dark:text-gray-300">
                      {r._count?.details ?? 0}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900 dark:text-white">
                      Bs {formatNumber(r.total)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge color={r.state === 1 ? 'success' : 'error'} size="sm">
                        {r.state === 1 ? 'ACTIVO' : 'ANULADO'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<Eye className="h-3.5 w-3.5" />}
                          onClick={() => void openDetail(r.id)}
                        >
                          Ver
                        </Button>
                        {r.state === 1 && canDelete && !r.saleId && (
                          <Button
                            variant="danger"
                            size="sm"
                            startIcon={<Ban className="h-3.5 w-3.5" />}
                            onClick={() => void annul(r.id)}
                            disabled={annulling === r.id}
                          >
                            {annulling === r.id ? 'Anulando…' : 'Anular'}
                          </Button>
                        )}
                      </div>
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

      {detailLoading && (
        <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400">
          Cargando detalle…
        </div>
      )}

      <Modal
        isOpen={Boolean(detail && !detailLoading)}
        onClose={() => setDetail(null)}
        title={detail ? `Salida #${detail.id}` : ''}
        className="max-w-3xl"
      >
        {detail && (
          <div className="space-y-4">
            <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
              <div className="flex justify-between px-4 py-2.5 text-sm">
                <span className="text-gray-500 dark:text-gray-400">Fecha</span>
                <strong className="text-gray-900 dark:text-white">{formatDate(detail.createdAt)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 text-sm">
                <span className="text-gray-500 dark:text-gray-400">Tipo</span>
                <strong className="text-gray-900 dark:text-white">
                  {EXIT_TYPE_LABELS[detail.exitType] ?? detail.exitType}
                </strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 text-sm">
                <span className="text-gray-500 dark:text-gray-400">Referencia</span>
                <strong className="text-gray-900 dark:text-white">{detail.reference ?? '—'}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 text-sm">
                <span className="text-gray-500 dark:text-gray-400">Almacén</span>
                <strong className="text-gray-900 dark:text-white">{detail.warehouse?.name ?? '—'}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 text-sm">
                <span className="text-gray-500 dark:text-gray-400">Usuario</span>
                <strong className="text-gray-900 dark:text-white">{detail.user?.username ?? '—'}</strong>
              </div>
              {detail.saleId && (
                <div className="flex justify-between px-4 py-2.5 text-sm">
                  <span className="text-gray-500 dark:text-gray-400">Venta asociada</span>
                  <strong className="text-gray-900 dark:text-white">#{detail.saleId}</strong>
                </div>
              )}
              <div className="flex justify-between px-4 py-2.5 text-sm">
                <span className="text-gray-500 dark:text-gray-400">Estado</span>
                <Badge color={detail.state === 1 ? 'success' : 'error'} size="sm">
                  {detail.state === 1 ? 'ACTIVO' : 'ANULADO'}
                </Badge>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Detalle
              </h4>
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                  <thead className="bg-gray-50 dark:bg-white/[0.03]">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Código</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Producto</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Unidad</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Cantidad</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Costo Unit. (Bs)</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Subtotal (Bs)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {detail.details.map((d) => (
                      <tr key={d.id}>
                        <td className="px-3 py-2 font-mono text-xs text-gray-600 dark:text-gray-400">
                          {d.product?.code}
                        </td>
                        <td className="px-3 py-2 text-gray-900 dark:text-white">{d.product?.tradename}</td>
                        <td className="px-3 py-2 text-gray-600 dark:text-gray-300">
                          {d.unitMeasure?.description ?? '—'}
                        </td>
                        <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-300">
                          {formatNumber(d.quantity)}
                        </td>
                        <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-300">
                          Bs {formatNumber(d.costPrice)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">
                          Bs {formatNumber(Number(d.quantity) * Number(d.costPrice))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50 font-semibold dark:bg-white/[0.04]">
                    <tr>
                      <td colSpan={5} className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-300">
                        Total (Bs)
                      </td>
                      <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white">
                        {formatNumber(detail.total)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="flex justify-end border-t border-gray-200 pt-4 dark:border-gray-800">
              <Button variant="outline" size="sm" onClick={() => setDetail(null)}>
                Cerrar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

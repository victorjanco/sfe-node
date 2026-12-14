import { useEffect, useState } from 'react';
import { FileSpreadsheet, Package, Receipt, ShoppingBag, Users } from 'lucide-react';
import { apiGet } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { SaleIndexResponse, SaleIndexSummary, SaleRow } from '../types';
import { Alert, Badge, Button, ComponentCard, Pagination } from './ui';

type ReportKind = 'sales' | 'inventory' | 'customers' | 'products';

type ExportFilters = {
  date_from?: string;
  date_to?: string;
  branch_office_id?: string;
  sale_type?: string;
};

const controlClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

function firstDayOfMonth() {
  const d = new Date();
  d.setDate(1);
  return d.toISOString().slice(0, 10);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function ExportReports() {
  const [kind, setKind] = useState<ReportKind>('sales');
  const [branches, setBranches] = useState<Array<{ id: number; name: string; code: number }>>([]);
  const [stats, setStats] = useState<{
    customers: number;
    products: number;
    warehouses: number;
    salesCount: number;
    invoicesCount: number;
  } | null>(null);

  const {
    rows,
    total,
    page,
    pageSize,
    filters,
    summary: rawSummary,
    loading,
    error,
    setPage,
    setPageSize,
    setFilter,
    setError,
  } = useServerTable<SaleRow, ExportFilters, SaleIndexSummary>({
    initialPageSize: 20,
    initialFilters: {
      date_from: firstDayOfMonth(),
      date_to: today(),
    },
    fetcher: (params) => apiGet<SaleIndexResponse>('/sale', params),
  });

  const summary = {
    count: Number(rawSummary?.count ?? 0),
    total: Number(rawSummary?.total ?? 0),
    subtotal: Number(rawSummary?.subtotal ?? 0),
    discount: Number(rawSummary?.discount ?? 0),
  };

  const loadBranches = async () => {
    try {
      const list = await apiGet<any[]>('/branch_office/get_list_enabled');
      setBranches(list);
    } catch {
      /* ignore */
    }
  };

  const loadOverview = async () => {
    try {
      const cfg = await apiGet<any>('/system/config');
      setStats(cfg.stats ?? null);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    void loadBranches();
    void loadOverview();
  }, []);

  const handleDownload = async () => {
    try {
      setError(null);
      const params = new URLSearchParams();
      if (kind === 'sales') {
        if (filters.date_from) params.set('date_from', filters.date_from);
        if (filters.date_to) params.set('date_to', filters.date_to);
        if (filters.branch_office_id) params.set('branch_office_id', filters.branch_office_id);
        if (filters.sale_type) params.set('sale_type', filters.sale_type);
      }
      const res = await fetch(`/api/sale/export?${params.toString()}`, {
        headers: localStorage.getItem('token')
          ? { Authorization: `Bearer ${localStorage.getItem('token')}` }
          : {},
      });
      if (!res.ok) throw new Error(`Error al exportar (${res.status})`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const stamp = new Date().toISOString().slice(0, 10);
      a.download = `${kind}-${filters.date_from || 'inicio'}-${filters.date_to || stamp}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Error al exportar');
    }
  };

  const kpis = stats
    ? [
        {
          label: 'Clientes',
          value: stats.customers,
          Icon: Users,
          bg: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
        },
        {
          label: 'Productos activos',
          value: stats.products,
          Icon: Package,
          bg: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
        },
        {
          label: 'Ventas registradas',
          value: stats.salesCount,
          Icon: ShoppingBag,
          bg: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
        },
        {
          label: 'Facturas emitidas',
          value: stats.invoicesCount,
          Icon: Receipt,
          bg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      {stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map(({ label, value, Icon, bg }) => (
            <div
              key={label}
              className="rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-xs dark:border-gray-800 dark:bg-white/[0.03]"
            >
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${bg}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="mt-3">
                <span className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  {label}
                </span>
                <h4 className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
                  {value}
                </h4>
              </div>
            </div>
          ))}
        </div>
      )}

      <ComponentCard title="Centro de Exportación" className="overflow-hidden">
        <div className="space-y-5">
          {error && <Alert variant="error" message={error} onClose={() => setError(null)} />}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <label className={labelClass}>Tipo de reporte</label>
              <select
                className={controlClass}
                value={kind}
                onChange={(e) => setKind(e.target.value as ReportKind)}
              >
                <option value="sales">Ventas / Facturas</option>
                <option value="inventory" disabled>
                  Inventario (próximamente)
                </option>
                <option value="customers" disabled>
                  Clientes (próximamente)
                </option>
                <option value="products" disabled>
                  Productos (próximamente)
                </option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Fecha desde</label>
              <input
                type="date"
                className={controlClass}
                value={filters.date_from ?? ''}
                onChange={(e) => setFilter('date_from', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Fecha hasta</label>
              <input
                type="date"
                className={controlClass}
                value={filters.date_to ?? ''}
                onChange={(e) => setFilter('date_to', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Sucursal</label>
              <select
                className={controlClass}
                value={filters.branch_office_id ?? ''}
                onChange={(e) => setFilter('branch_office_id', e.target.value)}
              >
                <option value="">Todas</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Tipo documento</label>
              <select
                className={controlClass}
                value={filters.sale_type ?? ''}
                onChange={(e) => setFilter('sale_type', e.target.value)}
              >
                <option value="">Todos</option>
                <option value="FACTURA">Facturas</option>
                <option value="NOTA VENTA">Notas de venta</option>
              </select>
            </div>
            <div className="flex items-end">
              <Button
                className="w-full"
                startIcon={<FileSpreadsheet className="h-4 w-4" />}
                onClick={handleDownload}
              >
                Descargar Excel
              </Button>
            </div>
          </div>

          {kind === 'sales' && (
            <div className="overflow-hidden rounded-xl border border-dashed border-gray-300 dark:border-gray-700">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-white/[0.03]">
                <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  Vista previa
                </h4>
                <div className="flex flex-wrap gap-4 text-xs text-gray-500 dark:text-gray-400">
                  <span>
                    Documentos: <strong className="text-gray-900 dark:text-white">{summary.count}</strong>
                  </span>
                  <span>
                    Subtotal:{' '}
                    <strong className="text-gray-900 dark:text-white">
                      Bs {summary.subtotal.toFixed(2)}
                    </strong>
                  </span>
                  <span>
                    Dscto.:{' '}
                    <strong className="text-gray-900 dark:text-white">
                      Bs {summary.discount.toFixed(2)}
                    </strong>
                  </span>
                  <span>
                    Total:{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      Bs {summary.total.toFixed(2)}
                    </strong>
                  </span>
                </div>
              </div>

              {loading && rows.length === 0 ? (
                <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                  Cargando vista previa…
                </div>
              ) : rows.length === 0 ? (
                <div className="p-4">
                  <Alert variant="info" message="No hay datos para los filtros seleccionados." />
                </div>
              ) : (
                <>
                  <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
                    <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm dark:divide-gray-800">
                      <thead className="bg-gray-50/70 dark:bg-white/[0.02]">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">N° Venta</th>
                          <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Fecha</th>
                          <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Cliente</th>
                          <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Tipo</th>
                          <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">N° Factura</th>
                          <th className="px-4 py-2.5 text-right font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Total</th>
                          <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                        {rows.map((s) => {
                          const inv = s.invoiceSales?.[0]?.invoice;
                          const st = inv?.state ?? s.state;
                          return (
                            <tr
                              key={s.id}
                              className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                            >
                              <td className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-800 dark:text-gray-200">
                                {s.saleNum}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-gray-600 dark:text-gray-300">
                                {new Date(s.saleDate).toLocaleDateString()}
                              </td>
                              <td className="px-4 py-2.5 text-gray-800 dark:text-gray-200">
                                {s.customer?.invoiceName ?? '—'}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-gray-600 dark:text-gray-300">
                                {s.saleType}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-gray-700 dark:text-gray-300">
                                {inv?.invoiceNumFormat ?? '—'}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-gray-900 dark:text-white">
                                Bs {Number(s.total).toFixed(2)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5">
                                <Badge
                                  color={inv?.state === 'V' ? 'success' : inv?.state === 'A' ? 'error' : 'neutral'}
                                  size="sm"
                                >
                                  {inv?.state === 'V' ? 'Válida' : inv?.state === 'A' ? 'Anulada' : String(st)}
                                </Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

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
                </>
              )}
            </div>
          )}
        </div>
      </ComponentCard>
    </div>
  );
}

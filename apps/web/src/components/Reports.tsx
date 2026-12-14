import { useState, useEffect } from 'react';
import { Calculator, FileSpreadsheet, FileText, Filter, Percent, Wallet } from 'lucide-react';
import { apiGet } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { SaleIndexResponse, SaleIndexSummary, SaleRow } from '../types';
import { Alert, Badge, Button, ComponentCard, Pagination } from './ui';

interface ReportListItem extends Omit<SaleRow, 'state'> {
  invoiceNum?: number;
  invoiceDate: string;
  customerName: string;
  controlCode: string;
  state: string;
  total: string;
}

type ReportFilters = {
  date_from?: string;
  date_to?: string;
  branch_office_id?: string;
  sale_type?: string;
};

const filterControlClass =
  'rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200';

export function Reports() {
  const [branches, setBranches] = useState<Array<{ id: number; name: string; code: number }>>([]);

  const {
    rows: items,
    total,
    page,
    pageSize,
    filters,
    summary,
    loading,
    error,
    setPage,
    setPageSize,
    setFilter,
    reload,
    setError,
  } = useServerTable<ReportListItem, ReportFilters, SaleIndexSummary>({
    initialPageSize: 20,
    initialFilters: {},
    fetcher: async (params) => {
      const data = await apiGet<SaleIndexResponse>('/sale', params);
      const list: ReportListItem[] = (data.items || []).map((s: any) => {
        const inv = s.invoiceSales?.[0]?.invoice;
        return {
          ...s,
          invoiceNum: inv?.invoiceNum,
          invoiceDate: inv?.invoiceDate ?? s.saleDate,
          customerName: s.customer?.invoiceName ?? 'Sin cliente',
          controlCode: inv?.controlCode ?? s.id.toString(),
          state: inv?.state ?? (s.state === 1 ? 'V' : String(s.state)),
          total: String(s.total),
        };
      });
      return {
        items: list,
        total: data.total ?? list.length,
        page: data.page,
        pageSize: data.pageSize,
        summary: data.summary,
      };
    },
  });

  const loadBranches = async () => {
    try {
      const list = await apiGet<any[]>('/branch_office/get_list_enabled');
      setBranches(list);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    void loadBranches();
  }, []);

  const handleExport = async (format: 'xlsx' = 'xlsx') => {
    try {
      const params = new URLSearchParams();
      if (filters.date_from) params.set('date_from', filters.date_from);
      if (filters.date_to) params.set('date_to', filters.date_to);
      if (filters.branch_office_id) params.set('branch_office_id', filters.branch_office_id);
      if (filters.sale_type) params.set('sale_type', filters.sale_type);
      const res = await fetch(`/api/sale/export?${params.toString()}`, {
        headers: {
          ...(localStorage.getItem('token')
            ? { Authorization: `Bearer ${localStorage.getItem('token')}` }
            : {}),
        },
      });
      if (!res.ok) throw new Error('Error al exportar');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const stamp = new Date().toISOString().slice(0, 10);
      a.download = `reporte-ventas-${filters.date_from || 'inicio'}-${filters.date_to || stamp}.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Error al exportar');
    }
  };

  const kpis = [
    {
      label: 'Documentos',
      value: String(summary?.count ?? total),
      Icon: FileText,
      iconBg: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
      valueClass: 'text-gray-900 dark:text-white',
    },
    {
      label: 'Subtotal',
      value: `Bs ${Number(summary?.subtotal ?? 0).toFixed(2)}`,
      Icon: Calculator,
      iconBg: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
      valueClass: 'text-gray-900 dark:text-white',
    },
    {
      label: 'Descuentos',
      value: `Bs ${Number(summary?.discount ?? 0).toFixed(2)}`,
      Icon: Percent,
      iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
      valueClass: 'text-gray-900 dark:text-white',
    },
    {
      label: 'Total Neto',
      value: `Bs ${Number(summary?.total ?? 0).toFixed(2)}`,
      Icon: Wallet,
      iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
      valueClass: 'text-emerald-600 dark:text-emerald-400',
    },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Stat Cards estilo TailAdmin */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, Icon, iconBg, valueClass }) => (
          <div
            key={label}
            className="rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-xs dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <div className="flex items-center justify-between">
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconBg}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4">
              <span className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {label}
              </span>
              <h4 className={`mt-1 text-2xl font-bold tracking-tight ${valueClass}`}>
                {value}
              </h4>
            </div>
          </div>
        ))}
      </div>

      {/* Tabla y filtros */}
      <ComponentCard
        title="Reporte de Ventas"
        description={`${total} documento${total === 1 ? '' : 's'} en el filtro`}
        headerRight={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={filters.date_from ?? ''}
              onChange={(e) => setFilter('date_from', e.target.value)}
              className={filterControlClass}
              title="Fecha desde"
            />
            <input
              type="date"
              value={filters.date_to ?? ''}
              onChange={(e) => setFilter('date_to', e.target.value)}
              className={filterControlClass}
              title="Fecha hasta"
            />
            <select
              className={filterControlClass}
              value={filters.branch_office_id ?? ''}
              onChange={(e) => setFilter('branch_office_id', e.target.value)}
            >
              <option value="">Todas las sucursales</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
            <select
              className={filterControlClass}
              value={filters.sale_type ?? ''}
              onChange={(e) => setFilter('sale_type', e.target.value)}
            >
              <option value="">Todos los tipos</option>
              <option value="FACTURA">Factura</option>
              <option value="NOTA VENTA">Nota de Venta</option>
            </select>
            <Button
              variant="outline"
              size="sm"
              startIcon={<Filter className="h-3.5 w-3.5" />}
              onClick={reload}
            >
              Filtrar
            </Button>
            <Button
              variant="primary"
              size="sm"
              startIcon={<FileSpreadsheet className="h-3.5 w-3.5" />}
              onClick={() => handleExport('xlsx')}
            >
              Exportar Excel
            </Button>
          </div>
        }
        bodyClassName="p-0"
      >
        {error && (
          <div className="p-4">
            <Alert variant="error" message={error} onClose={() => setError(null)} />
          </div>
        )}

        {loading && items.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            Cargando reporte…
          </div>
        ) : (
          <>
            <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
              <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-white/[0.03]">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">ID</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">N° Venta</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">N° Factura</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Fecha</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Tipo</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Cliente</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Total</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Código Control</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                  {items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400"
                      >
                        No hay datos para los filtros seleccionados
                      </td>
                    </tr>
                  ) : (
                    items.map((r) => (
                      <tr
                        key={r.id}
                        className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                          {r.id}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-800 dark:text-gray-200">
                          {r.saleNum}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-700 dark:text-gray-300">
                          {r.invoiceNum || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                          {new Date(r.invoiceDate).toLocaleDateString()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                          {r.saleType}
                        </td>
                        <td className="px-4 py-3 text-gray-800 dark:text-gray-200">
                          {r.customerName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900 dark:text-white">
                          Bs {Number(r.total).toFixed(2)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-500 dark:text-gray-400">
                          {r.controlCode}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge
                            color={
                              r.state === 'V'
                                ? 'success'
                                : r.state === 'A'
                                ? 'error'
                                : 'neutral'
                            }
                            size="sm"
                          >
                            {r.state === 'V'
                              ? 'Válida'
                              : r.state === 'A'
                              ? 'Anulada'
                              : r.state}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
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
      </ComponentCard>
    </div>
  );
}

import { RefreshCw } from 'lucide-react';
import { apiGet } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { SaleRow } from '../types';
import { formatDate, formatNumber } from '../utils/format';
import { Alert, Badge, Button, ComponentCard, Pagination } from './ui';

interface NotesPage {
  items: SaleRow[];
  total: number;
  page: number;
  pageSize: number;
}

type NoteFilters = { search?: string };

export function NotesList(): JSX.Element {
  const {
    rows,
    total,
    page,
    pageSize,
    loading,
    error,
    setPage,
    setPageSize,
    reload,
  } = useServerTable<SaleRow, NoteFilters>({
    initialPageSize: 20,
    initialFilters: {},
    fetcher: (params) => apiGet<NotesPage>('/sale/notes', params),
  });

  if (loading && rows.length === 0) {
    return (
      <ComponentCard title="Notas de Venta (sin factura)">
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando notas de venta…
        </div>
      </ComponentCard>
    );
  }

  if (error && rows.length === 0) {
    return (
      <ComponentCard title="Notas de Venta (sin factura)">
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
      title="Notas de Venta (sin factura)"
      description={`${total} nota${total === 1 ? '' : 's'} de venta`}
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
      {rows.length === 0 ? (
        <div className="p-6">
          <Alert variant="info" message="No hay notas de venta registradas." />
        </div>
      ) : (
        <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">#</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Fecha</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Cliente</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Detalle</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Total</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {rows.map((s) => (
                <tr
                  key={s.id}
                  className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-800 dark:text-gray-200">
                    {s.saleNum}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                    {formatDate(s.saleDate)}
                  </td>
                  <td className="px-4 py-3 text-gray-800 dark:text-gray-200">
                    {s.customer?.invoiceName ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600 dark:text-gray-300">
                    {s.saleDetails?.length ?? 0}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900 dark:text-white">
                    Bs {formatNumber(s.total)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Badge color={s.state === 1 ? 'success' : 'error'} size="sm">
                      {s.state === 1 ? 'Activa' : 'Anulada'}
                    </Badge>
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

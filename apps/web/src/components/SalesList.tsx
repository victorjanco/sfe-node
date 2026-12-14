import { useEffect, useState } from 'react';
import { Ban, Printer, RefreshCw } from 'lucide-react';
import { apiGet, apiPost } from '../api/client';
import { ReasonCancellation, SaleIndexResponse, SaleRow } from '../types';
import { formatDateBO, formatNumber } from '../utils/format';
import { useServerTable } from '../hooks/useServerTable';
import { PdfViewer } from './PdfViewer';
import { Alert, Badge, Button, ComponentCard, Modal, Pagination } from './ui';

const filterInputClass =
  'rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200';

type SaleFilters = { date_from: string; date_to: string };

export function SalesList(): JSX.Element {
  const [pdfId, setPdfId] = useState<number | null>(null);
  const [pdfKind, setPdfKind] = useState<'factura' | 'nota'>('factura');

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
  } = useServerTable<SaleRow, SaleFilters>({
    initialPageSize: 20,
    initialFilters: { date_from: '', date_to: '' },
    fetcher: (params) => apiGet<SaleIndexResponse>('/sale', params),
  });

  // Estados para anulación de factura
  const [reasons, setReasons] = useState<ReasonCancellation[]>([]);
  const [cancellingInvoice, setCancellingInvoice] = useState<{
    id: number;
    num: string | number;
    customer: string;
  } | null>(null);
  const [selectedReasonId, setSelectedReasonId] = useState<number>(0);
  const [anulando, setAnulando] = useState(false);
  const [anulacionError, setAnulacionError] = useState<string | null>(null);

  async function loadReasons(): Promise<void> {
    try {
      const data = await apiGet<ReasonCancellation[]>('/catalog/reason_cancellation/get_list_enabled');
      setReasons(data || []);
      if (data && data.length > 0 && selectedReasonId === 0) {
        setSelectedReasonId(data[0].id);
      }
    } catch (err) {
      console.error('Error al cargar motivos de anulación:', err);
    }
  }

  useEffect(() => {
    void loadReasons();
  }, []);

  async function handleConfirmAnular(): Promise<void> {
    if (!cancellingInvoice || !selectedReasonId) return;
    setAnulando(true);
    setAnulacionError(null);
    try {
      await apiPost('/sale/anular', {
        invoiceId: cancellingInvoice.id,
        reasonCancellationId: selectedReasonId,
      });
      setCancellingInvoice(null);
      reload();
    } catch (e: unknown) {
      const payload = (e as { payload?: { message?: string } } | null)?.payload;
      setAnulacionError(
        payload?.message ||
          (e instanceof Error ? e.message : 'Error al anular la factura en el SIAT'),
      );
    } finally {
      setAnulando(false);
    }
  }

  if (loading && rows.length === 0) {
    return (
      <ComponentCard title="Ventas registradas">
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando ventas…
        </div>
      </ComponentCard>
    );
  }

  if (error && rows.length === 0) {
    return (
      <ComponentCard title="Ventas registradas">
        <div className="space-y-4">
          <Alert variant="error" title="Error al cargar ventas" message={error} />
          <Button variant="outline" size="sm" startIcon={<RefreshCw className="h-4 w-4" />} onClick={reload}>
            Reintentar
          </Button>
        </div>
      </ComponentCard>
    );
  }

  return (
    <>
      <ComponentCard
        title="Ventas registradas"
        description={`${total} venta${total === 1 ? '' : 's'} registrada${total === 1 ? '' : 's'}`}
        headerRight={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={filters.date_from}
              onChange={(e) => setFilter('date_from', e.target.value)}
              className={filterInputClass}
              title="Fecha desde"
            />
            <input
              type="date"
              value={filters.date_to}
              onChange={(e) => setFilter('date_to', e.target.value)}
              className={filterInputClass}
              title="Fecha hasta"
            />
            <Button
              variant="outline"
              size="sm"
              startIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={reload}
            >
              Actualizar
            </Button>
          </div>
        }
        bodyClassName="p-0"
      >
        {error && rows.length > 0 && (
          <div className="px-6 pt-6">
            <Alert
              variant="error"
              title="Error al actualizar"
              message={error}
              onClose={() => setError(null)}
            />
          </div>
        )}
        {rows.length === 0 ? (
          <div className="p-6">
            <Alert variant="info" message="No hay ventas registradas para los filtros seleccionados." />
          </div>
        ) : (
          <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">#</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Fecha</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Cliente</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Tipo</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">N° Factura</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Detalle</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Total</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">SIAT</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">CUF</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                {rows.map((s) => {
                  const inv = s.invoiceSales?.[0]?.invoice;
                  const esNota = s.saleType === 'NOTA VENTA';
                  const isValida = inv && inv.state === 'V';
                  const isAnulada = (inv && inv.state === 'A') || s.state === 0;
                  const isSincronizada = inv && inv.synchronizedSiat === 1;

                  return (
                    <tr
                      key={s.id}
                      className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-800 dark:text-gray-200">
                        {s.saleNum}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                        {formatDateBO(s.saleDate)}
                      </td>
                      <td className="px-4 py-3 text-gray-800 dark:text-gray-200">
                        {s.customer?.invoiceName ?? '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                        {s.saleType}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-700 dark:text-gray-300">
                        {inv ? inv.invoiceNumFormat : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600 dark:text-gray-300">
                        {s.saleDetails?.length ?? 0}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900 dark:text-white">
                        Bs {formatNumber(s.total)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge color={isSincronizada ? 'success' : 'warning'} size="sm">
                          {isSincronizada ? 'Sincronizada' : 'No Sincronizada'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge
                          color={isValida ? 'success' : isAnulada ? 'error' : 'neutral'}
                          size="sm"
                        >
                          {isValida
                            ? 'Válida'
                            : isAnulada
                            ? 'Anulada'
                            : inv?.state ?? 'Activa'}
                        </Badge>
                      </td>
                      <td className="max-w-[180px] px-4 py-3">
                        {inv?.cuf ? (
                          <span className="block truncate font-mono text-xs text-gray-500 dark:text-gray-400" title={inv.cuf}>
                            {inv.cuf}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2">
                          {inv ? (
                            <Button
                              variant="outline"
                              size="sm"
                              startIcon={<Printer className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setPdfKind('factura');
                                setPdfId(inv.id);
                              }}
                            >
                              Imprimir
                            </Button>
                          ) : esNota ? (
                            <Button
                              variant="outline"
                              size="sm"
                              startIcon={<Printer className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setPdfKind('nota');
                                setPdfId(s.id);
                              }}
                            >
                              Imprimir
                            </Button>
                          ) : null}

                          {isValida && (
                            <Button
                              variant="danger"
                              size="sm"
                              startIcon={<Ban className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setCancellingInvoice({
                                  id: inv.id,
                                  num: inv.invoiceNumFormat || inv.invoiceNum,
                                  customer: s.customer?.invoiceName ?? '—',
                                });
                                setSelectedReasonId(reasons[0]?.id ?? 0);
                                setAnulacionError(null);
                              }}
                            >
                              Anular
                            </Button>
                          )}
                        </div>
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

      {/* Modal de Anulación de Factura SIAT */}
      <Modal
        isOpen={cancellingInvoice !== null}
        onClose={() => !anulando && setCancellingInvoice(null)}
        title="Anular Factura SIAT"
        className="max-w-lg"
      >
        {cancellingInvoice && (
          <div className="space-y-4">
            <p className="text-sm text-gray-700 dark:text-gray-300">
              ¿Está seguro de anular la factura{' '}
              <strong className="text-gray-900 dark:text-white">N° {cancellingInvoice.num}</strong>{' '}
              de <strong className="text-gray-900 dark:text-white">{cancellingInvoice.customer}</strong>?
            </p>

            <Alert
              variant="warning"
              message="Esta acción comunicará la anulación al Servicio de Impuestos Nacionales (SIAT) y revertirá el estado de la venta."
            />

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                Motivo de Anulación
              </label>
              <select
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90"
                value={selectedReasonId}
                onChange={(e) => setSelectedReasonId(Number(e.target.value))}
                disabled={anulando}
              >
                {reasons.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.classifierCode ? `[${r.classifierCode}] ` : ''}
                    {r.description}
                  </option>
                ))}
              </select>
            </div>

            {anulacionError && <Alert variant="error" message={anulacionError} />}

            <div className="flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCancellingInvoice(null)}
                disabled={anulando}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => void handleConfirmAnular()}
                disabled={anulando || !selectedReasonId}
              >
                {anulando ? 'Anulando ante el SIAT…' : 'Confirmar Anulación'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {pdfId !== null && (
        <PdfViewer id={pdfId} kind={pdfKind} onClose={() => setPdfId(null)} />
      )}
    </>
  );
}

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../api/client';
import { ReasonCancellation, SaleIndexResponse, SaleRow } from '../types';
import { formatDateBO, formatNumber } from '../utils/format';
import { PdfViewer } from './PdfViewer';

export function SalesList(): JSX.Element {
  const [rows, setRows] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfId, setPdfId] = useState<number | null>(null);
  const [pdfKind, setPdfKind] = useState<'factura' | 'nota'>('factura');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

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

  async function load(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      const data = await apiGet<SaleIndexResponse>('/sale', params);
      setRows(data.items || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al listar ventas');
    } finally {
      setLoading(false);
    }
  }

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
    void load();
  }, [dateFrom, dateTo]);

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
      await load();
    } catch (e: any) {
      setAnulacionError(e?.payload?.message || e?.message || 'Error al anular la factura en el SIAT');
    } finally {
      setAnulando(false);
    }
  }

  if (loading) return <div className="card p-4 text-center">Cargando ventas…</div>;
  if (error) {
    return (
      <div className="card p-4">
        <p className="error-text">{error}</p>
        <button className="btn" onClick={() => void load()}>
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <h3>Ventas registradas</h3>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="input"
            style={{ width: 'auto' }}
            title="Fecha desde"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="input"
            style={{ width: 'auto' }}
            title="Fecha hasta"
          />
          <button className="btn btn-sm" onClick={() => void load()}>
            Actualizar
          </button>
        </div>
      </div>
      <div className="card-body">
        {rows.length === 0 && <p className="notice">No hay ventas registradas.</p>}
        {rows.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Tipo</th>
                  <th>N° Factura</th>
                  <th>Detalle</th>
                  <th>Total</th>
                  <th>Siat.</th>
                  <th>Estado</th>
                  <th>CUF</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const inv = s.invoiceSales?.[0]?.invoice;
                  const esNota = s.saleType === 'NOTA VENTA';
                  const isValida = inv && inv.state === 'V';
                  const isAnulada = (inv && inv.state === 'A') || s.state === 0;
                  const isSincronizada = (inv && inv.synchronizedSiat === 1);//1:Sincronizada, 2:No sincronizada

                  return (
                    <tr key={s.id}>
                      <td>{s.saleNum}</td>
                      <td>{formatDateBO(s.saleDate)}</td>
                      <td>{s.customer?.invoiceName ?? '—'}</td>
                      <td>{s.saleType}</td>
                      <td>{inv ? inv.invoiceNumFormat : '—'}</td>
                      <td className="text-right">{s.saleDetails?.length ?? 0}</td>
                      <td className="text-right">Bs {formatNumber(s.total)}</td>
                       <td>
                        <span
                          className={`badge ${
                            isSincronizada
                              ? 'badge-success'
                              : 'badge-warning'
                          }`}
                        >
                          {isSincronizada
                            ? 'Sincronizada'
                            : 'No Sincronizada'}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            isValida
                              ? 'badge-success'
                              : isAnulada
                              ? 'badge-danger'
                              : 'badge-neutral'
                          }`}
                          style={
                            isAnulada
                              ? { backgroundColor: '#fee2e2', color: '#b91c1c' }
                              : undefined
                          }
                        >
                          {isValida
                            ? 'Válida'
                            : isAnulada
                            ? 'Anulada'
                            : inv?.state ?? 'Activa'}
                        </span>
                      </td>
                      <td>
                        {inv?.cuf ? <span className="mono small">{inv.cuf}</span> : '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          {inv ? (
                            <button
                              className="btn btn-sm"
                              onClick={() => {
                                setPdfKind('factura');
                                setPdfId(inv.id);
                              }}
                            >
                              Imprimir
                            </button>
                          ) : esNota ? (
                            <button
                              className="btn btn-sm"
                              onClick={() => {
                                setPdfKind('nota');
                                setPdfId(s.id);
                              }}
                            >
                              Imprimir
                            </button>
                          ) : null}

                          {isValida && (
                            <button
                              className="btn btn-sm"
                              style={{
                                backgroundColor: '#dc2626',
                                color: '#fff',
                                borderColor: '#b91c1c',
                              }}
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
                            </button>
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
      </div>

      {/* Modal de Anulación de Factura SIAT */}
      {cancellingInvoice !== null && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1050,
            padding: '16px',
          }}
        >
          <div
            className="card"
            style={{
              maxWidth: '480px',
              width: '100%',
              backgroundColor: '#fff',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
              borderRadius: '8px',
            }}
          >
            <div className="card-header" style={{ borderBottom: '1px solid #e5e7eb' }}>
              <h4 style={{ margin: 0, color: '#b91c1c' }}>⚠️ Anular Factura SIAT</h4>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p style={{ margin: 0 }}>
                ¿Está seguro de anular la factura <strong>N° {cancellingInvoice.num}</strong> de <strong>{cancellingInvoice.customer}</strong>?
              </p>
              <p className="notice" style={{ fontSize: '0.875rem', margin: 0 }}>
                Esta acción comunicará la anulación al Servicio de Impuestos Nacionales (SIAT) y revertirá el estado de la venta.
              </p>

              <div>
                <label className="label" style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Motivo de Anulación:
                </label>
                <select
                  className="input"
                  style={{ width: '100%' }}
                  value={selectedReasonId}
                  onChange={(e) => setSelectedReasonId(Number(e.target.value))}
                  disabled={anulando}
                >
                  {reasons.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.classifierCode ? `[${r.classifierCode}] ` : ''}{r.description}
                    </option>
                  ))}
                </select>
              </div>

              {anulacionError && (
                <div style={{ padding: '8px 12px', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: '4px', fontSize: '0.875rem' }}>
                  {anulacionError}
                </div>
              )}
            </div>
            <div
              className="card-footer"
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
                borderTop: '1px solid #e5e7eb',
                padding: '12px 16px',
              }}
            >
              <button
                className="btn"
                onClick={() => setCancellingInvoice(null)}
                disabled={anulando}
              >
                Cancelar
              </button>
              <button
                className="btn"
                style={{ backgroundColor: '#dc2626', color: '#fff', borderColor: '#b91c1c' }}
                onClick={() => void handleConfirmAnular()}
                disabled={anulando || !selectedReasonId}
              >
                {anulando ? 'Anulando ante el SIAT…' : 'Confirmar Anulación'}
              </button>
            </div>
          </div>
        </div>
      )}

      {pdfId !== null && (
        <PdfViewer id={pdfId} kind={pdfKind} onClose={() => setPdfId(null)} />
      )}
    </div>
  );
}
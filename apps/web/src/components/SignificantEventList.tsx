import { useState, useEffect } from 'react';
import { apiGet, apiPost, apiPut, apiDelete } from '../api/client';
import { SignificantEvent, ReasonEvent, Contingency, Invoice, Cufd, SectorDocument } from '../types';

interface SignificantEventListProps {
  branches: { id: number; name: string; code: number }[];
  pointsSale: { id: number; pointSaleCode: number; pointSaleName: string; branchOfficeId: number }[];
}

function toDatetimeLocal(dateInput?: string | Date | null): string {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function formatDateTimeDisplay(dateInput?: string | Date | null): string {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SignificantEventList({ branches, pointsSale }: SignificantEventListProps) {
  const [events, setEvents] = useState<SignificantEvent[]>([]);
  const [reasonEvents, setReasonEvents] = useState<ReasonEvent[]>([]);
  const [contingencies, setContingencies] = useState<Contingency[]>([]);
  const [sectorDocuments, setSectorDocuments] = useState<SectorDocument[]>([]);
  const [cufds, setCufds] = useState<Cufd[]>([]);
  const [loadingCufds, setLoadingCufds] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cufdError, setCufdError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingItem, setEditingItem] = useState<SignificantEvent | null>(null);
  const [sendModalId, setSendModalId] = useState<number | null>(null);
  const [linkModalId, setLinkModalId] = useState<number | null>(null);
  const [availableInvoices, setAvailableInvoices] = useState<Invoice[]>([]);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<number[]>([]);

  const [formData, setFormData] = useState({
    reasonEventId: '',
    startDate: '',
    endDate: '',
    cufdId: '',
    cufdEvent: '',
    branchOfficeId: '',
    pointSaleId: '',
    sectorDocumentId: '',
    contingencyId: '',
  });

  useEffect(() => {
    loadEvents();
    loadReasonEvents();
    loadContingencies();
    loadSectorDocuments();
  }, []);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const data = await apiGet<SignificantEvent[]>('/significant-event/get_list_enabled');
      setEvents(data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar eventos significativos');
    } finally {
      setLoading(false);
    }
  };

  const loadReasonEvents = async () => {
    try {
      const data = await apiGet<ReasonEvent[]>('/significant-event/get_reason_events');
      setReasonEvents(data);
    } catch {
      // ignore
    }
  };

  const loadContingencies = async () => {
    try {
      const data = await apiGet<Contingency[]>('/significant-event/get_contingencies');
      setContingencies(data);
    } catch {
      // ignore
    }
  };

  const loadSectorDocuments = async () => {
    try {
      const data = await apiGet<SectorDocument[]>('/catalog/sector_document/get_list_enabled');
      setSectorDocuments(data);
    } catch {
      // ignore
    }
  };

  const loadCufds = async (startDate: string, pointSaleId?: string, branchOfficeId?: string) => {
    if (!startDate) {
      setCufds([]);
      return;
    }
    setLoadingCufds(true);
    setCufdError(null);
    try {
      const params = new URLSearchParams();
      params.append('startDate', startDate);
      if (pointSaleId) params.append('pointSaleId', pointSaleId);
      if (branchOfficeId) params.append('branchOfficeId', branchOfficeId);

      const data = await apiGet<Cufd[]>(`/significant-event/get_cufds?${params.toString()}`);
      setCufds(data || []);

      if (data && data.length > 0) {
        setFormData((prev) => {
          const match = data.find((c) => String(c.id) === prev.cufdId);
          const chosen = match || data[0];
          return {
            ...prev,
            cufdId: String(chosen.id),
            cufdEvent: chosen.code,
          };
        });
      } else {
        setCufdError('No se encontró ningún CUFD vigente para la fecha y punto de venta seleccionados.');
      }
    } catch (err: any) {
      setCufdError(err.message || 'Error al consultar CUFDs');
    } finally {
      setLoadingCufds(false);
    }
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditingItem(null);
    setCufds([]);
    setCufdError(null);

    const now = new Date();
    const defaultStart = toDatetimeLocal(now);
    const defaultEnd = toDatetimeLocal(new Date(now.getTime() + 60 * 60 * 1000));
    const defaultBranchId = branches[0]?.id ? String(branches[0].id) : '';
    const initialPoints = pointsSale.filter((p) => Number(p.branchOfficeId) === Number(defaultBranchId));
    const defaultPointSaleId = initialPoints[0]?.id ? String(initialPoints[0].id) : '';
    const defaultSectorDocId = sectorDocuments[0]?.id ? String(sectorDocuments[0].id) : '';

    setFormData({
      reasonEventId: '',
      startDate: defaultStart,
      endDate: defaultEnd,
      cufdId: '',
      cufdEvent: '',
      branchOfficeId: defaultBranchId,
      pointSaleId: defaultPointSaleId,
      sectorDocumentId: defaultSectorDocId,
      contingencyId: '',
    });

    if (defaultStart) {
      loadCufds(defaultStart, defaultPointSaleId, defaultBranchId);
    }

    setShowModal(true);
  };

  const openEditModal = (item: SignificantEvent) => {
    setModalMode('edit');
    setEditingItem(item);
    setCufds([]);
    setCufdError(null);

    const linkedContingency = item.contingencies?.[0]?.contingencyId;
    const startFormatted = toDatetimeLocal(item.startDate);
    const endFormatted = toDatetimeLocal(item.endDate);
    const branchIdStr = String(item.branchOfficeId);
    const pointSaleIdStr = String(item.pointSaleId);

    setFormData({
      reasonEventId: String(item.reasonEventId),
      startDate: startFormatted,
      endDate: endFormatted,
      cufdId: item.cufdEventId ? String(item.cufdEventId) : '',
      cufdEvent: item.cufdEvent || '',
      branchOfficeId: branchIdStr,
      pointSaleId: pointSaleIdStr,
      sectorDocumentId: String(item.sectorDocumentId ?? ''),
      contingencyId: linkedContingency ? String(linkedContingency) : '',
    });

    if (startFormatted) {
      loadCufds(startFormatted, pointSaleIdStr, branchIdStr);
    }

    setShowModal(true);
  };

  const handleStartDateChange = (val: string) => {
    let nextEnd = formData.endDate;
    if (val) {
      const startDateObj = new Date(val);
      if (!nextEnd || new Date(nextEnd) <= startDateObj) {
        const suggestedEnd = new Date(startDateObj.getTime() + 60 * 60 * 1000);
        nextEnd = toDatetimeLocal(suggestedEnd);
      }
    }
    setFormData((prev) => ({
      ...prev,
      startDate: val,
      endDate: nextEnd,
    }));
    loadCufds(val, formData.pointSaleId, formData.branchOfficeId);
  };

  const handleEndDateChange = (val: string) => {
    setFormData((prev) => ({ ...prev, endDate: val }));
  };

  const handleBranchChange = (branchId: string) => {
    const nextPoints = pointsSale.filter((p) => Number(p.branchOfficeId) === Number(branchId));
    const nextPointSaleId = nextPoints[0]?.id ? String(nextPoints[0].id) : '';
    setFormData((prev) => ({
      ...prev,
      branchOfficeId: branchId,
      pointSaleId: nextPointSaleId,
    }));
    if (formData.startDate) {
      loadCufds(formData.startDate, nextPointSaleId, branchId);
    }
  };

  const handlePointSaleChange = (pointSaleId: string) => {
    setFormData((prev) => ({ ...prev, pointSaleId }));
    if (formData.startDate) {
      loadCufds(formData.startDate, pointSaleId, formData.branchOfficeId);
    }
  };

  const handleCufdSelect = (cufdId: string) => {
    const found = cufds.find((c) => String(c.id) === cufdId);
    setFormData((prev) => ({
      ...prev,
      cufdId,
      cufdEvent: found ? found.code : '',
    }));
  };

  const openLinkModal = async (eventId: number) => {
    setLinkModalId(eventId);
    setSelectedInvoiceIds([]);
    try {
      const data = await apiGet<Invoice[]>('/significant-event/get_available_invoices');
      setAvailableInvoices(data);
    } catch {
      setAvailableInvoices([]);
    }
  };

  const handleLinkInvoices = async () => {
    if (!linkModalId || selectedInvoiceIds.length === 0) return;
    try {
      await apiPost(`/significant-event/${linkModalId}/link-invoices`, {
        invoiceIds: selectedInvoiceIds,
      });
      setLinkModalId(null);
      loadEvents();
    } catch (err: any) {
      setError(err.message || 'Error al vincular facturas');
    }
  };

  const handleUnlinkInvoice = async (eventId: number, invoiceId: number) => {
    try {
      await apiPost(`/significant-event/${eventId}/unlink-invoices`, {
        invoiceIds: [invoiceId],
      });
      loadEvents();
    } catch (err: any) {
      setError(err.message || 'Error al desvincular factura');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (modalMode === 'create') {
        await apiPost('/significant-event/store', {
          reasonEventId: Number(formData.reasonEventId),
          startDate: formData.startDate,
          endDate: formData.endDate,
          cufdId: formData.cufdId ? Number(formData.cufdId) : undefined,
          cufdEvent: formData.cufdEvent || undefined,
          branchOfficeId: Number(formData.branchOfficeId),
          pointSaleId: Number(formData.pointSaleId),
          sectorDocumentId: formData.sectorDocumentId ? Number(formData.sectorDocumentId) : undefined,
          contingencyId: formData.contingencyId ? Number(formData.contingencyId) : undefined,
        });
      } else if (editingItem) {
        await apiPut(`/significant-event/${editingItem.id}`, {
          startDate: formData.startDate,
          endDate: formData.endDate,
          cufdId: formData.cufdId ? Number(formData.cufdId) : undefined,
          cufdEvent: formData.cufdEvent || undefined,
          sectorDocumentId: formData.sectorDocumentId ? Number(formData.sectorDocumentId) : undefined,
        });
      }
      setShowModal(false);
      loadEvents();
    } catch (err: any) {
      setError(err.message || 'Error al guardar evento significativo');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Eliminar este evento significativo?')) return;
    try {
      await apiDelete(`/significant-event/${id}`);
      loadEvents();
    } catch (err: any) {
      setError(err.message || 'Error al eliminar');
    }
  };

  const handleSendInvoices = async (id: number) => {
    if (!confirm('¿Enviar facturas pendientes de este evento significativo al SIAT?')) return;
    try {
      const res = await apiPost<{ transaccion: boolean; mensaje: string }>(
        '/significant-event/send_invoice_significant_event',
        { id },
      );
      alert(res.mensaje || (res.transaccion ? 'Facturas sincronizadas' : 'Error al sincronizar'));
      setSendModalId(null);
      loadEvents();
    } catch (err: any) {
      setError(err.message || 'Error al sincronizar facturas');
    }
  };

  const handleVerifyInvoices = async (id: number) => {
    if (!confirm('¿Verificar en el SIAT el estado de las facturas de este evento?')) return;
    try {
      const res = await apiPost<{
        verificadas: number;
        sincronizadas: number;
        pendientes: number;
        transactionReceipt: boolean;
      }>('/significant-event/verify_invoices', { id });
      alert(
        `Verificadas: ${res.verificadas}\nSincronizadas: ${res.sincronizadas}\nPendientes: ${res.pendientes}` +
          (res.transactionReceipt ? '\nRecepción del evento completada' : ''),
      );
      loadEvents();
    } catch (err: any) {
      setError(err.message || 'Error al verificar facturas');
    }
  };

  const filteredPointsSale = pointsSale.filter((p) => Number(p.branchOfficeId) === Number(formData.branchOfficeId));

  return (
    <div className="card">
      <div className="card-header">
        <h3>Eventos Significativos</h3>
        <button className="btn btn-primary btn-sm" onClick={openCreateModal}>
          Nuevo Evento Significativo
        </button>
      </div>
      <div className="card-body">
        {error && <div className="error-text mb-3">{error}</div>}
        {loading ? (
          <div className="text-center p-4">Cargando…</div>
        ) : events.length === 0 ? (
          <div className="text-center p-4">Sin eventos significativos activos</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Codigo</th>
                  <th>Motivo Evento</th>
                  <th>CAFC</th>
                  <th>Facturas</th>
                  <th>Paquetes</th>
                  <th>Fecha Inicio</th>
                  <th>Fecha Fin</th>
                  <th>CUFD Evento</th>
                  <th>Siat</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {events.map((item) => (
                  <tr key={item.id}>
                    <td>{item.id}</td>
                    <td><code>{item.code}</code></td>
                    <td>{item.reasonEvent?.description ?? item.reasonEventCode ?? '-'}</td>
                    <td><code>{item.contingencies?.[0]?.contingency?.cafc ?? '-'}</code></td>
                    <td>
                      <span className="badge badge-info">{item.invoices?.length ?? 0}</span>
                      <button className="btn btn-secondary btn-sm ml-2" onClick={() => openLinkModal(item.id)}>Vincular</button>
                    </td>
                    <td>
                      <span className="badge badge-warning">{item.packageReceptions?.length ?? 0}</span>
                    </td>
                    <td>{formatDateTimeDisplay(item.startDate)}</td>
                    <td>{formatDateTimeDisplay(item.endDate)}</td>
                    <td>
                      {item.cufdEvent ? (
                        <code title={item.cufdEvent}>
                          {item.cufdEvent.substring(0, 12)}...
                        </code>
                      ) : '-'}
                    </td>
                    <td>
                      <span className={`badge ${item.transactionReceipt === '1' ? 'badge-success' : 'badge-neutral'}`}>
                        {item.transactionReceipt === '1' ? 'Completado' : 'Pendiente'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${item.state === 1 ? 'badge-success' : 'badge-neutral'}`}>
                        {item.state === 1 ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(item)}>Editar</button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(item.id)}>Eliminar</button>
                      <button className="btn btn-info btn-sm" onClick={() => handleSendInvoices(item.id)}>Enviar Facturas</button>
                      <button className="btn btn-warning btn-sm" onClick={() => handleVerifyInvoices(item.id)}>Verificar Facturas</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h4>{modalMode === 'create' ? 'Crear' : 'Editar'} Evento Significativo</h4>
              <button className="btn-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {cufdError && <div className="alert alert-warning mb-3 text-sm">{cufdError}</div>}

                <div className="grid grid-2">
                  <label className="field">
                    <span>Sucursal *</span>
                    <select
                      className="input"
                      value={formData.branchOfficeId}
                      onChange={(e) => handleBranchChange(e.target.value)}
                      required
                    >
                      <option value="">Seleccione Sucursal...</option>
                      {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </label>

                  <label className="field">
                    <span>Punto de Venta *</span>
                    <select
                      className="input"
                      value={formData.pointSaleId}
                      onChange={(e) => handlePointSaleChange(e.target.value)}
                      required
                      disabled={!formData.branchOfficeId}
                    >
                      <option value="">Seleccione Punto de Venta...</option>
                      {filteredPointsSale.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.pointSaleName} ({p.pointSaleCode})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-2">
                  <label className="field">
                    <span>Fecha Inicio (con hora y min) *</span>
                    <input
                      type="datetime-local"
                      className="input"
                      value={formData.startDate}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      required
                    />
                  </label>

                  <label className="field">
                    <span>Fecha Fin (con hora y min) *</span>
                    <input
                      type="datetime-local"
                      className="input"
                      value={formData.endDate}
                      onChange={(e) => handleEndDateChange(e.target.value)}
                      required
                    />
                  </label>
                </div>

                <div className="grid grid-2">
                  <label className="field">
                    <span>CUFD (SIAT) Evento * {loadingCufds && <small className="text-info">(Buscando CUFD...)</small>}</span>
                    {cufds.length > 0 ? (
                      <select
                        className="input"
                        value={formData.cufdId}
                        onChange={(e) => handleCufdSelect(e.target.value)}
                        required
                      >
                        <option value="">Seleccione CUFD...</option>
                        {cufds.map((c) => (
                          <option key={c.id} value={c.id}>
                            {`(${formatDateTimeDisplay(c.startDate)}) - (${formatDateTimeDisplay(c.effectiveDate)}) [${c.code.substring(0, 16)}...]`}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="d-flex gap-2">
                        <input
                          className="input"
                          placeholder={loadingCufds ? 'Consultando CUFD...' : 'Ingrese código CUFD del evento'}
                          value={formData.cufdEvent}
                          onChange={(e) => setFormData((prev) => ({ ...prev, cufdEvent: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => loadCufds(formData.startDate, formData.pointSaleId, formData.branchOfficeId)}
                          disabled={loadingCufds || !formData.startDate}
                        >
                          Buscar
                        </button>
                      </div>
                    )}
                  </label>

                  <label className="field">
                    <span>Documento Sector (SIAT)</span>
                    <select
                      className="input"
                      value={formData.sectorDocumentId}
                      onChange={(e) => setFormData((prev) => ({ ...prev, sectorDocumentId: e.target.value }))}
                    >
                      <option value="">Seleccione Documento Sector...</option>
                      {sectorDocuments.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.description} ({s.classifierCode})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-2">
                  <label className="field">
                    <span>Motivo Evento (SIAT) *</span>
                    <select
                      className="input"
                      value={formData.reasonEventId}
                      onChange={(e) => setFormData((prev) => ({ ...prev, reasonEventId: e.target.value }))}
                      required
                    >
                      <option value="">Seleccione Motivo...</option>
                      {reasonEvents.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.description} ({r.classifierCode})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    <span>CAFC (Contingencia / Si aplica)</span>
                    <select
                      className="input"
                      value={formData.contingencyId}
                      onChange={(e) => setFormData((prev) => ({ ...prev, contingencyId: e.target.value }))}
                    >
                      <option value="">Sin CAFC (Solo contingencia online/offline)</option>
                      {contingencies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.cafc} (Cant: {c.quantityInit}-{c.quantityFinish})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {modalMode === 'create' ? 'Solicitar / Registrar' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Invoices Modal */}
      {linkModalId && (
        <div className="modal-overlay" onClick={() => setLinkModalId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h4>Vincular Facturas al Evento Significativo</h4>
              <button className="btn-close" onClick={() => setLinkModalId(null)}>&times;</button>
            </div>
            <div className="modal-body">
              {availableInvoices.length === 0 ? (
                <p>No hay facturas disponibles para vincular</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>
                          <input
                            type="checkbox"
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedInvoiceIds(availableInvoices.map((i) => i.id));
                              } else {
                                setSelectedInvoiceIds([]);
                              }
                            }}
                          />
                        </th>
                        <th>Número</th>
                        <th>Cliente</th>
                        <th>Fecha</th>
                        <th>Total</th>
                        <th>Estado Sync</th>
                      </tr>
                    </thead>
                    <tbody>
                      {availableInvoices.map((inv) => (
                        <tr key={inv.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedInvoiceIds.includes(inv.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedInvoiceIds((prev) => [...prev, inv.id]);
                                } else {
                                  setSelectedInvoiceIds((prev) => prev.filter((id) => id !== inv.id));
                                }
                              }}
                            />
                          </td>
                          <td>{inv.invoiceNumFormat || inv.invoiceNum}</td>
                          <td>{inv.customerName}</td>
                          <td>{formatDateTimeDisplay(inv.invoiceDate)}</td>
                          <td>{inv.total}</td>
                          <td>
                            <span className={`badge ${inv.synchronizedSiat === 1 ? 'badge-success' : 'badge-warning'}`}>
                              {inv.synchronizedSiat === 1 ? 'Sincronizado' : 'Pendiente'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setLinkModalId(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleLinkInvoices}
                disabled={selectedInvoiceIds.length === 0}
              >
                Vincular ({selectedInvoiceIds.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SignificantEventList;

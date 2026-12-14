import { useState, useEffect } from 'react';
import { Link2, Pencil, Plus, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { apiGet, apiPost, apiPut, apiDelete } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import {
  BranchOffice,
  PointSale,
  SignificantEvent,
  ReasonEvent,
  Contingency,
  Invoice,
  Cufd,
  SectorDocument,
} from '../types';
import { Alert, Badge, Button, ComponentCard, Modal, Pagination } from './ui';

interface SignificantEventListProps {
  branches: BranchOffice[];
  pointsSale: PointSale[];
}

interface EventPage {
  items: SignificantEvent[];
  total: number;
  page: number;
  pageSize: number;
}

type EventFilters = { search?: string };

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:disabled:bg-gray-800';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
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
  const [reasonEvents, setReasonEvents] = useState<ReasonEvent[]>([]);
  const [contingencies, setContingencies] = useState<Contingency[]>([]);
  const [sectorDocuments, setSectorDocuments] = useState<SectorDocument[]>([]);
  const [cufds, setCufds] = useState<Cufd[]>([]);
  const [loadingCufds, setLoadingCufds] = useState(false);
  const [cufdError, setCufdError] = useState<string | null>(null);

  const {
    rows: events,
    total,
    page,
    pageSize,
    loading,
    error,
    setPage,
    setPageSize,
    reload,
    setError,
  } = useServerTable<SignificantEvent, EventFilters>({
    initialPageSize: 20,
    initialFilters: {},
    fetcher: (params) =>
      apiGet<EventPage>('/significant-event/get_list_enabled_paginated', params),
  });

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingItem, setEditingItem] = useState<SignificantEvent | null>(null);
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
    void loadReasonEvents();
    void loadContingencies();
    void loadSectorDocuments();
  }, []);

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
    } catch (err: unknown) {
      setCufdError(err instanceof Error ? err.message : 'Error al consultar CUFDs');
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
      void loadCufds(defaultStart, defaultPointSaleId, defaultBranchId);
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
      void loadCufds(startFormatted, pointSaleIdStr, branchIdStr);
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
    void loadCufds(val, formData.pointSaleId, formData.branchOfficeId);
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
      void loadCufds(formData.startDate, nextPointSaleId, branchId);
    }
  };

  const handlePointSaleChange = (pointSaleId: string) => {
    setFormData((prev) => ({ ...prev, pointSaleId }));
    if (formData.startDate) {
      void loadCufds(formData.startDate, pointSaleId, formData.branchOfficeId);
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
      reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al vincular facturas');
    }
  };

  const handleUnlinkInvoice = async (eventId: number, invoiceId: number) => {
    try {
      await apiPost(`/significant-event/${eventId}/unlink-invoices`, {
        invoiceIds: [invoiceId],
      });
      reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al desvincular factura');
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
      reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al guardar evento significativo');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Eliminar este evento significativo?')) return;
    try {
      await apiDelete(`/significant-event/${id}`);
      reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al eliminar');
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
      reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al sincronizar facturas');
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
      reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al verificar facturas');
    }
  };

  const filteredPointsSale = pointsSale.filter((p) => Number(p.branchOfficeId) === Number(formData.branchOfficeId));

  return (
    <>
      <ComponentCard
        title="Eventos Significativos"
        description={`${total} evento${total === 1 ? '' : 's'} activo${total === 1 ? '' : 's'}`}
        headerRight={
          <Button size="sm" startIcon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
            Nuevo Evento Significativo
          </Button>
        }
        bodyClassName="p-0"
      >
        {error && (
          <div className="px-6 pt-6">
            <Alert variant="error" message={error} onClose={() => setError(null)} />
          </div>
        )}
        {loading && events.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">Cargando…</div>
        ) : events.length === 0 ? (
          <div className="p-6 pt-4">
            <Alert variant="info" message="Sin eventos significativos activos." />
          </div>
        ) : (
          <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  {['ID', 'Código', 'Motivo Evento', 'CAFC', 'Facturas', 'Paquetes', 'Fecha Inicio', 'Fecha Fin', 'CUFD Evento', 'SIAT', 'Estado', 'Acciones'].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                {events.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{item.id}</td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300">
                        {item.code}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                      {item.reasonEvent?.description ?? item.reasonEventCode ?? '-'}
                    </td>
                    <td className="px-4 py-3">
                      <code className="font-mono text-xs text-gray-700 dark:text-gray-300">
                        {item.contingencies?.[0]?.contingency?.cafc ?? '-'}
                      </code>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Badge color="info" size="sm">{item.invoices?.length ?? 0}</Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<Link2 className="h-3.5 w-3.5" />}
                          onClick={() => void openLinkModal(item.id)}
                        >
                          Vincular
                        </Button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge color="warning" size="sm">{item.packageReceptions?.length ?? 0}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700 dark:text-gray-300">
                      {formatDateTimeDisplay(item.startDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700 dark:text-gray-300">
                      {formatDateTimeDisplay(item.endDate)}
                    </td>
                    <td className="px-4 py-3">
                      {item.cufdEvent ? (
                        <code className="font-mono text-xs text-gray-700 dark:text-gray-300" title={item.cufdEvent}>
                          {item.cufdEvent.substring(0, 12)}...
                        </code>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={item.transactionReceipt === '1' ? 'success' : 'neutral'} size="sm">
                        {item.transactionReceipt === '1' ? 'Completado' : 'Pendiente'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={item.state === 1 ? 'success' : 'neutral'} size="sm">
                        {item.state === 1 ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => openEditModal(item)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          startIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => void handleDelete(item.id)}
                        >
                          Eliminar
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<Send className="h-3.5 w-3.5" />}
                          onClick={() => void handleSendInvoices(item.id)}
                        >
                          Enviar Facturas
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                          onClick={() => void handleVerifyInvoices(item.id)}
                        >
                          Verificar Facturas
                        </Button>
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

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={`${modalMode === 'create' ? 'Crear' : 'Editar'} Evento Significativo`}
        className="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {cufdError && <Alert variant="warning" message={cufdError} />}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Sucursal *">
              <select
                className={inputClass}
                value={formData.branchOfficeId}
                onChange={(e) => handleBranchChange(e.target.value)}
                required
              >
                <option value="">Seleccione Sucursal...</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>

            <Field label="Punto de Venta *">
              <select
                className={inputClass}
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
            </Field>

            <Field label="Fecha Inicio (con hora y min) *">
              <input
                type="datetime-local"
                className={inputClass}
                value={formData.startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                required
              />
            </Field>

            <Field label="Fecha Fin (con hora y min) *">
              <input
                type="datetime-local"
                className={inputClass}
                value={formData.endDate}
                onChange={(e) => handleEndDateChange(e.target.value)}
                required
              />
            </Field>

            <Field
              label={
                <>
                  CUFD (SIAT) Evento *
                  {loadingCufds && (
                    <span className="ml-2 font-normal normal-case text-sky-600 dark:text-sky-400">
                      (Buscando CUFD...)
                    </span>
                  )}
                </>
              }
            >
              {cufds.length > 0 ? (
                <select
                  className={inputClass}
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
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    className={inputClass}
                    placeholder={loadingCufds ? 'Consultando CUFD...' : 'Ingrese código CUFD del evento'}
                    value={formData.cufdEvent}
                    onChange={(e) => setFormData((prev) => ({ ...prev, cufdEvent: e.target.value }))}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={() => void loadCufds(formData.startDate, formData.pointSaleId, formData.branchOfficeId)}
                    disabled={loadingCufds || !formData.startDate}
                  >
                    Buscar
                  </Button>
                </div>
              )}
            </Field>

            <Field label="Documento Sector (SIAT)">
              <select
                className={inputClass}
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
            </Field>

            <Field label="Motivo Evento (SIAT) *">
              <select
                className={inputClass}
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
            </Field>

            <Field label="CAFC (Contingencia / Si aplica)">
              <select
                className={inputClass}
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
            </Field>
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancelar
            </Button>
            <Button type="submit">
              {modalMode === 'create' ? 'Solicitar / Registrar' : 'Guardar Cambios'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!linkModalId}
        onClose={() => setLinkModalId(null)}
        title="Vincular Facturas al Evento Significativo"
        className="max-w-4xl"
      >
        {availableInvoices.length === 0 ? (
          <Alert variant="info" message="No hay facturas disponibles para vincular." />
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
              <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-white/[0.03]">
                  <tr>
                    <th className="px-4 py-3 text-left">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedInvoiceIds(availableInvoices.map((i) => i.id));
                          } else {
                            setSelectedInvoiceIds([]);
                          }
                        }}
                      />
                    </th>
                    {['Número', 'Cliente', 'Fecha', 'Total', 'Estado Sync'].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                  {availableInvoices.map((inv) => (
                    <tr key={inv.id} className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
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
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        {inv.invoiceNumFormat || inv.invoiceNum}
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{inv.customerName}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700 dark:text-gray-300">
                        {formatDateTimeDisplay(inv.invoiceDate)}
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{inv.total}</td>
                      <td className="px-4 py-3">
                        <Badge color={inv.synchronizedSiat === 1 ? 'success' : 'warning'} size="sm">
                          {inv.synchronizedSiat === 1 ? 'Sincronizado' : 'Pendiente'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
              <Button variant="outline" onClick={() => setLinkModalId(null)}>
                Cancelar
              </Button>
              <Button onClick={handleLinkInvoices} disabled={selectedInvoiceIds.length === 0}>
                Vincular ({selectedInvoiceIds.length})
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

export default SignificantEventList;

import { useState, useEffect } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { apiGet, apiPost, apiPut, apiDelete } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { Contingency, Activity, SectorDocument, BranchOffice } from '../types';
import { formatDateBO, toDateInputBO } from '../utils/format';
import { Alert, Badge, Button, ComponentCard, Modal, Pagination } from './ui';

interface ContingencyListProps {
  branches: BranchOffice[];
}

interface ContingencyPage {
  items: Contingency[];
  total: number;
  page: number;
  pageSize: number;
}

type ContingencyFilters = { search?: string };

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:disabled:bg-gray-800';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export function ContingencyList({ branches }: ContingencyListProps) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [sectorDocuments, setSectorDocuments] = useState<SectorDocument[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingItem, setEditingItem] = useState<Contingency | null>(null);
  const [viewItem, setViewItem] = useState<Contingency | null>(null);

  const {
    rows: items,
    total,
    page,
    pageSize,
    loading,
    error,
    setPage,
    setPageSize,
    reload,
    setError,
  } = useServerTable<Contingency, ContingencyFilters>({
    initialPageSize: 20,
    initialFilters: {},
    fetcher: (params) =>
      apiGet<ContingencyPage>('/contingency/get_list_enabled_paginated', params),
  });

  const [formData, setFormData] = useState({
    cafc: '',
    quantityInit: '',
    quantityFinish: '',
    effectiveDate: '',
    activityId: '',
    sectorDocumentId: '',
    branchOfficeId: '',
  });

  useEffect(() => {
    void loadActivities();
    void loadSectorDocuments();
  }, []);

  const loadActivities = async () => {
    try {
      const data = await apiGet<Activity[]>('/catalog/activity/get_list_enabled');
      setActivities(data);
    } catch { /* ignore */ }
  };

  const loadSectorDocuments = async () => {
    try {
      const data = await apiGet<SectorDocument[]>('/catalog/sector_document/get_list_enabled');
      setSectorDocuments(data);
    } catch { /* ignore */ }
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditingItem(null);
    setFormData({
      cafc: '',
      quantityInit: '',
      quantityFinish: '',
      effectiveDate: '',
      activityId: activities[0]?.id ? String(activities[0].id) : '',
      sectorDocumentId: sectorDocuments[0]?.id ? String(sectorDocuments[0].id) : '',
      branchOfficeId: branches[0]?.id ? String(branches[0].id) : '',
    });
    setShowModal(true);
  };

  const openEditModal = (item: Contingency) => {
    setModalMode('edit');
    setEditingItem(item);
    setFormData({
      cafc: item.cafc,
      quantityInit: String(item.quantityInit),
      quantityFinish: String(item.quantityFinish),
      effectiveDate: toDateInputBO(item.effectiveDate),
      activityId: String(item.activityId),
      sectorDocumentId: String(item.sectorDocumentId),
      branchOfficeId: String(item.branchOfficeId),
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        cafc: formData.cafc,
        quantityInit: Number(formData.quantityInit),
        quantityFinish: Number(formData.quantityFinish),
        effectiveDate: formData.effectiveDate,
        activityId: Number(formData.activityId),
        sectorDocumentId: Number(formData.sectorDocumentId),
        branchOfficeId: Number(formData.branchOfficeId),
      };
      if (modalMode === 'create') {
        await apiPost('/contingency/store', payload);
      } else if (editingItem) {
        await apiPut(`/contingency/${editingItem.id}`, payload);
      }
      setShowModal(false);
      reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al guardar');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Deshabilitar esta contingencia?')) return;
    try {
      await apiDelete(`/contingency/${id}`);
      reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al eliminar');
    }
  };

  return (
    <>
      <ComponentCard
        title="Contingencias (CAFC)"
        description={`${total} contingencia${total === 1 ? '' : 's'} registrada${total === 1 ? '' : 's'}`}
        headerRight={
          <Button size="sm" startIcon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
            Nueva Contingencia
          </Button>
        }
        bodyClassName="p-0"
      >
        <div className="space-y-4 p-6">
          {error && <Alert variant="error" message={error} onClose={() => setError(null)} />}
        </div>
        {loading && items.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">Cargando…</div>
        ) : items.length === 0 ? (
          <div className="p-6 pt-0">
            <Alert variant="info" message="Sin contingencias registradas." />
          </div>
        ) : (
          <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  {['ID', 'Número', 'CAFC', 'Rango', 'Fecha Límite', 'Actividad', 'Doc. Sector', 'Sucursal', 'Estado', 'Acciones'].map((h) => (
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
                {items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{item.id}</td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{item.number}</td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300">
                        {item.cafc}
                      </code>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700 dark:text-gray-300">
                      {item.quantityInit} — {item.quantityFinish}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700 dark:text-gray-300">
                      {formatDateBO(item.effectiveDate).split(',')[0]}
                    </td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                      {item.activity?.description ?? item.activityId}
                    </td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                      {item.sectorDocument?.description ?? item.sectorDocumentId}
                    </td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                      {item.branchOffice?.name ?? item.branchOfficeId}
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={item.state === 1 ? 'success' : 'neutral'} size="sm">
                        {item.state === 1 ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button variant="outline" size="sm" onClick={() => setViewItem(item)}>
                          Ver
                        </Button>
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
                          Deshabilitar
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
        title={`${modalMode === 'create' ? 'Crear' : 'Editar'} Contingencia`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Sucursal *">
              <select
                className={inputClass}
                value={formData.branchOfficeId}
                onChange={(e) => setFormData({ ...formData, branchOfficeId: e.target.value })}
                required
              >
                <option value="">Seleccione...</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
            <Field label="Actividad *">
              <select
                className={inputClass}
                value={formData.activityId}
                onChange={(e) => setFormData({ ...formData, activityId: e.target.value })}
                required
              >
                <option value="">Seleccione...</option>
                {activities.map((a) => <option key={a.id} value={a.id}>{a.description}</option>)}
              </select>
            </Field>
            <Field label="Documento Sector *">
              <select
                className={inputClass}
                value={formData.sectorDocumentId}
                onChange={(e) => setFormData({ ...formData, sectorDocumentId: e.target.value })}
                required
              >
                <option value="">Seleccione...</option>
                {sectorDocuments.map((s) => <option key={s.id} value={s.id}>{s.description}</option>)}
              </select>
            </Field>
            <Field label="CAFC *">
              <input
                className={inputClass}
                value={formData.cafc}
                onChange={(e) => setFormData({ ...formData, cafc: e.target.value })}
                required
              />
            </Field>
            <Field label="Número inicial *">
              <input
                type="number"
                className={inputClass}
                value={formData.quantityInit}
                onChange={(e) => setFormData({ ...formData, quantityInit: e.target.value })}
                required
              />
            </Field>
            <Field label="Número final *">
              <input
                type="number"
                className={inputClass}
                value={formData.quantityFinish}
                onChange={(e) => setFormData({ ...formData, quantityFinish: e.target.value })}
                required
              />
            </Field>
            <Field label="Fecha Límite *">
              <input
                type="date"
                className={inputClass}
                value={formData.effectiveDate}
                onChange={(e) => setFormData({ ...formData, effectiveDate: e.target.value })}
                required
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancelar
            </Button>
            <Button type="submit">{modalMode === 'create' ? 'Crear' : 'Guardar'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!viewItem}
        onClose={() => setViewItem(null)}
        title="Detalle de Contingencia"
      >
        {viewItem && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Sucursal">
                <input className={inputClass} value={viewItem.branchOffice?.name ?? ''} readOnly />
              </Field>
              <Field label="Actividad">
                <input className={inputClass} value={viewItem.activity?.description ?? ''} readOnly />
              </Field>
              <Field label="Documento Sector">
                <input className={inputClass} value={viewItem.sectorDocument?.description ?? ''} readOnly />
              </Field>
              <Field label="CAFC">
                <input className={inputClass} value={viewItem.cafc} readOnly />
              </Field>
              <Field label="Rango">
                <input className={inputClass} value={`${viewItem.quantityInit} — ${viewItem.quantityFinish}`} readOnly />
              </Field>
              <Field label="Fecha Límite">
                <input className={inputClass} value={formatDateBO(viewItem.effectiveDate).split(',')[0]} readOnly />
              </Field>
            </div>
            <div className="flex justify-end border-t border-gray-200 pt-4 dark:border-gray-800">
              <Button variant="outline" onClick={() => setViewItem(null)}>
                Cerrar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

export default ContingencyList;

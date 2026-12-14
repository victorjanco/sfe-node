import { useState, useEffect } from 'react';
import { Pencil, Plus, Power } from 'lucide-react';
import { apiGet, apiPost, apiPut } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { Alert, Badge, Button, ComponentCard, Modal, Pagination } from './ui';

interface IdentityDocumentType {
  id: number;
  classifierCode: string;
  description: string;
  state: number;
}

interface City {
  id: number;
  name: string;
  state: number;
}

interface Customer {
  id: number;
  code: number;
  nit: string;
  invoiceName: string;
  ci?: string | null;
  name?: string | null;
  complement?: string | null;
  identityDocumentTypeCode?: string | null;
  phone1?: string | null;
  phone2?: string | null;
  address?: string | null;
  email?: string | null;
  birthday?: string | null;
  identityDocumentTypeId?: number | null;
  cityId: number;
  synchronized: number;
  state: number;
  identityDocumentType?: { description: string };
  city?: { name: string };
}

const emptyForm = {
  id: 0,
  code: 0,
  nit: '',
  invoiceName: '',
  ci: '',
  name: '',
  complement: '',
  phone1: '',
  phone2: '',
  address: '',
  email: '',
  birthday: '',
  identityDocumentTypeId: '',
  cityId: '1',
};

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

interface CustomerPage {
  items: Customer[];
  total: number;
  page: number;
  pageSize: number;
}

type CustomerFilters = { search?: string };

export function CustomersList() {
  const [actionError, setActionError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const [identityTypes, setIdentityTypes] = useState<IdentityDocumentType[]>([]);
  const [cities, setCities] = useState<City[]>([]);

  const {
    rows: customers,
    total,
    page,
    pageSize,
    loading,
    error,
    setPage,
    setPageSize,
    reload,
    setError,
  } = useServerTable<Customer, CustomerFilters>({
    initialPageSize: 20,
    initialFilters: {},
    fetcher: (params) => apiGet<CustomerPage>('/customer', params),
  });

  const loadCatalogs = async () => {
    try {
      const [t, c] = await Promise.all([
        apiGet<IdentityDocumentType[]>('/catalog/identity_document_type/get_list_enabled'),
        apiGet<City[]>('/catalog/city/get_list_enabled'),
      ]);
      setIdentityTypes(t);
      setCities(c);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Error al cargar catálogos');
    }
  };

  useEffect(() => {
    void loadCatalogs();
  }, []);

  function openCreate(): void {
    setForm(emptyForm);
    setModalMode('create');
    setShowModal(true);
  }

  function openEdit(c: Customer): void {
    setForm({
      id: c.id,
      code: c.code,
      nit: c.nit,
      invoiceName: c.invoiceName,
      ci: c.ci ?? '',
      name: c.name ?? '',
      complement: c.complement ?? '',
      phone1: c.phone1 ?? '',
      phone2: c.phone2 ?? '',
      address: c.address ?? '',
      email: c.email ?? '',
      birthday: c.birthday ? String(c.birthday).slice(0, 10) : '',
      identityDocumentTypeId: String(c.identityDocumentTypeId ?? ''),
      cityId: String(c.cityId ?? '1'),
    });
    setModalMode('edit');
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setSaving(true);
    setActionError(null);
    const payload: any = {
      code: modalMode === 'edit' ? form.code : undefined,
      nit: form.nit.trim(),
      invoiceName: form.invoiceName.trim(),
      ci: form.ci.trim() || null,
      name: form.name.trim() || null,
      complement: form.complement.trim() || null,
      phone1: form.phone1.trim() || null,
      phone2: form.phone2.trim() || null,
      address: form.address.trim() || null,
      email: form.email.trim() || null,
      birthday: form.birthday ? new Date(form.birthday) : null,
      identityDocumentTypeId: form.identityDocumentTypeId
        ? Number(form.identityDocumentTypeId)
        : null,
      cityId: Number(form.cityId || 1),
      state: 1,
    };
    try {
      if (modalMode === 'create') {
        await apiPost<any>('/customer/store', payload);
      } else {
        await apiPut('/customer/update', { ...payload, id: form.id });
      }
      setShowModal(false);
      reload();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Error al guardar el cliente');
    } finally {
      setSaving(false);
    }
  }

  async function toggleState(c: Customer): Promise<void> {
    setActionError(null);
    try {
      if (c.state === 1) {
        await apiPut('/customer/disable', { id: c.id });
      } else {
        await apiPut('/customer/enable', { id: c.id });
      }
      reload();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Error al cambiar el estado');
    }
  }

  return (
    <>
      <ComponentCard
        title="Clientes"
        description={`${total} cliente${total === 1 ? '' : 's'} registrado${total === 1 ? '' : 's'}`}
        headerRight={
          <Button
            variant="primary"
            size="sm"
            startIcon={<Plus className="h-4 w-4" />}
            onClick={openCreate}
          >
            Nuevo Cliente
          </Button>
        }
        bodyClassName="p-0"
      >
        {(actionError || error) && (
          <div className="p-4">
            <Alert
              variant="error"
              message={actionError || error || ''}
              onClose={() => {
                setActionError(null);
                setError(null);
              }}
            />
          </div>
        )}

        {loading && customers.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            Cargando clientes...
          </div>
        ) : (
          <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">NIT</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Razón Social</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Nombre</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Doc. Identidad</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Teléfono</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Correo</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Ciudad</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300">
                        {c.nit}
                      </code>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                      {c.invoiceName}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {c.name || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {c.identityDocumentType?.description || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {c.phone1 || '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {c.email || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {c.city?.name || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge color={c.state === 1 ? 'success' : 'neutral'} size="sm">
                        {c.state === 1 ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => openEdit(c)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant={c.state === 1 ? 'danger' : 'success'}
                          size="sm"
                          startIcon={<Power className="h-3.5 w-3.5" />}
                          onClick={() => toggleState(c)}
                        >
                          {c.state === 1 ? 'Deshabilitar' : 'Habilitar'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {customers.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                      Sin clientes registrados
                    </td>
                  </tr>
                )}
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
        onClose={() => !saving && setShowModal(false)}
        title={`${modalMode === 'create' ? 'Nuevo' : 'Editar'} Cliente`}
        className="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid max-h-[65vh] grid-cols-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
            <div>
              <label className={labelClass}>NIT *</label>
              <input
                className={inputClass}
                value={form.nit}
                onChange={(e) => setForm({ ...form, nit: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={labelClass}>Razón social *</label>
              <input
                className={inputClass}
                value={form.invoiceName}
                onChange={(e) => setForm({ ...form, invoiceName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={labelClass}>Nombre</label>
              <input
                className={inputClass}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>CI</label>
              <input
                className={inputClass}
                value={form.ci}
                onChange={(e) => setForm({ ...form, ci: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Complemento</label>
              <input
                className={inputClass}
                value={form.complement}
                onChange={(e) => setForm({ ...form, complement: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Tipo documento identidad</label>
              <select
                className={inputClass}
                value={form.identityDocumentTypeId}
                onChange={(e) => setForm({ ...form, identityDocumentTypeId: e.target.value })}
              >
                <option value="">Seleccione...</option>
                {identityTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.description}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Teléfono 1</label>
              <input
                className={inputClass}
                value={form.phone1}
                onChange={(e) => setForm({ ...form, phone1: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Teléfono 2</label>
              <input
                className={inputClass}
                value={form.phone2}
                onChange={(e) => setForm({ ...form, phone2: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Dirección</label>
              <input
                className={inputClass}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Correo</label>
              <input
                className={inputClass}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Fecha nacimiento</label>
              <input
                type="date"
                className={inputClass}
                value={form.birthday}
                onChange={(e) => setForm({ ...form, birthday: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Ciudad</label>
              <select
                className={inputClass}
                value={form.cityId}
                onChange={(e) => setForm({ ...form, cityId: e.target.value })}
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => setShowModal(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Guardando...' : modalMode === 'create' ? 'Crear' : 'Guardar'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

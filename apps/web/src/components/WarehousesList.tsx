import { useEffect, useState } from 'react';
import { Ban, Pencil, Plus, RefreshCw } from 'lucide-react';
import { apiGet, apiPost, apiPut } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Warehouse } from '../types';
import { Alert, Badge, Button, ComponentCard } from './ui';

interface NewWarehouse {
  name: string;
  code: string;
  address: string;
  description: string;
  branchOfficeId: number;
}

const emptyNew: NewWarehouse = {
  name: '',
  code: '',
  address: '',
  description: '',
  branchOfficeId: 1,
};

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

export function WarehousesList(): JSX.Element {
  const { user } = useAuth();
  const isFullAccess = user?.permissions.includes('system.full_access') ?? false;
  const canCreate = isFullAccess || (user?.permissions.includes('warehouse.create') ?? false);
  const canUpdate = isFullAccess || (user?.permissions.includes('warehouse.update') ?? false);
  const canDelete = isFullAccess || (user?.permissions.includes('warehouse.delete') ?? false);

  const [rows, setRows] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<NewWarehouse>(emptyNew);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  async function load(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<Warehouse[]>('/inventory/warehouses');
      setRows(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al listar almacenes');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(): Promise<void> {
    setError(null);
    if (!form.name.trim() || !form.code.trim()) {
      setError('Nombre y código son obligatorios');
      return;
    }
    setSaving(true);
    try {
      if (editingId !== null) {
        await apiPut('/inventory/warehouses/update', {
          id: editingId,
          ...form,
          branchOfficeId: Number(form.branchOfficeId),
        });
        setSavedMessage('Almacén actualizado correctamente.');
        setShowForm(false);
        setEditingId(null);
        setForm(emptyNew);
        await load();
      } else {
        await apiPost('/inventory/warehouses', {
          ...form,
          branchOfficeId: Number(form.branchOfficeId),
        });
        setSavedMessage('Almacén creado correctamente.');
        setShowForm(false);
        setForm(emptyNew);
        await load();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar el almacén');
    } finally {
      setSaving(false);
    }
  }

  function startEdit(w: Warehouse): void {
    setEditingId(w.id);
    setForm({
      name: w.name,
      code: w.code,
      address: w.address ?? '',
      description: (w as unknown as { description?: string }).description ?? '',
      branchOfficeId: w.branchOfficeId ?? 1,
    });
    setShowForm(true);
    setSavedMessage(null);
    setError(null);
  }

  function cancelForm(): void {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyNew);
  }

  async function disable(id: number): Promise<void> {
    setError(null);
    try {
      await apiPut('/inventory/warehouses/disable', { id });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al deshabilitar el almacén');
    }
  }

  if (loading) {
    return (
      <ComponentCard title="Almacenes">
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando almacenes…
        </div>
      </ComponentCard>
    );
  }

  if (error && !rows.length) {
    return (
      <ComponentCard title="Almacenes">
        <div className="space-y-4">
          <Alert variant="error" message={error} />
          <Button
            variant="outline"
            size="sm"
            startIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void load()}
          >
            Reintentar
          </Button>
        </div>
      </ComponentCard>
    );
  }

  return (
    <ComponentCard
      title="Almacenes"
      description={`${rows.length} almacén${rows.length === 1 ? '' : 'es'}`}
      headerRight={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            startIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void load()}
          >
            Actualizar
          </Button>
          {canCreate && (
            <Button
              variant={showForm && editingId === null ? 'outline' : 'primary'}
              size="sm"
              startIcon={showForm && editingId === null ? undefined : <Plus className="h-4 w-4" />}
              onClick={() => {
                setEditingId(null);
                setForm(emptyNew);
                setSavedMessage(null);
                setShowForm((v) => !v);
              }}
            >
              {showForm && editingId === null ? 'Cancelar' : 'Nuevo Almacén'}
            </Button>
          )}
        </div>
      }
      bodyClassName="p-0"
    >
      <div className="space-y-4 p-6 pb-0 empty:hidden">
        {savedMessage && (
          <Alert
            variant="success"
            message={savedMessage}
            onClose={() => setSavedMessage(null)}
          />
        )}

        {showForm && (
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-white/[0.02]">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300">
              {editingId !== null ? `Editar Almacén #${editingId}` : 'Nuevo Almacén'}
            </h4>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className={labelClass}>Nombre</label>
                <input
                  className={inputClass}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="ALMACÉN SECUNDARIO"
                />
              </div>
              <div>
                <label className={labelClass}>Código</label>
                <input
                  className={inputClass}
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="ALM-002"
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
                <label className={labelClass}>Descripción</label>
                <input
                  className={inputClass}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={cancelForm}>
                Cancelar
              </Button>
              <Button size="sm" onClick={() => void save()} disabled={saving}>
                {saving ? 'Guardando…' : editingId !== null ? 'Guardar cambios' : 'Guardar'}
              </Button>
            </div>
          </div>
        )}

        {error && <Alert variant="error" message={error} onClose={() => setError(null)} />}
      </div>

      {rows.length === 0 ? (
        <div className="p-6">
          <Alert variant="info" message="No hay almacenes registrados." />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Código</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Nombre</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Dirección</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Sucursal</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Opción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {rows.map((w) => (
                <tr
                  key={w.id}
                  className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                >
                  <td className="whitespace-nowrap px-4 py-3">
                    <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300">
                      {w.code}
                    </code>
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                    {w.name}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {w.address ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                    {w.branchOffice?.name ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Badge color={w.state === 1 ? 'success' : 'neutral'} size="sm">
                      {w.state === 1 ? 'Activo' : 'Deshabilitado'}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-2">
                      {canUpdate && (
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => startEdit(w)}
                        >
                          Editar
                        </Button>
                      )}
                      {w.state === 1 && canDelete && (
                        <Button
                          variant="danger"
                          size="sm"
                          startIcon={<Ban className="h-3.5 w-3.5" />}
                          onClick={() => void disable(w.id)}
                        >
                          Deshabilitar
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
    </ComponentCard>
  );
}

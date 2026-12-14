import { useState, useEffect, useMemo } from 'react';
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { apiGet, apiPost, apiPatch, apiDelete } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { Role, Permission } from '../types';
import { Alert, Badge, Button, ComponentCard, Modal, Pagination } from './ui';
import { cn } from '../utils/cn';

interface RoleListProps {
  onCreate?: () => void;
  onEdit?: (role: Role) => void;
}

interface RolePage {
  items: Role[];
  total: number;
  page: number;
  pageSize: number;
}

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

export function RolesList({ onCreate, onEdit }: RoleListProps) {
  const [permissions, setPermissions] = useState<Permission[]>([]);

  const {
    rows: roles,
    total,
    page,
    pageSize,
    loading,
    error,
    setPage,
    setPageSize,
    reload,
    setError,
  } = useServerTable<Role>({
    initialPageSize: 20,
    fetcher: (params) => apiGet<RolePage>('/roles/paginated', params),
  });

  // Estado del Modal de Crear / Editar
  const [showModal, setShowModal] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    isActive: true,
    permissionIds: [] as number[],
  });

  const loadPermissions = async () => {
    try {
      const permsData = await apiGet<Permission[]>('/permissions');
      setPermissions(permsData);
    } catch (err: any) {
      setError(err.message || 'Error al cargar permisos');
    }
  };

  useEffect(() => {
    void loadPermissions();
  }, []);

  // Agrupar permisos por módulo
  const groupedPermissions = useMemo(() => {
    const groups: Record<string, Permission[]> = {};
    permissions.forEach((perm) => {
      const moduleKey = (perm.module || 'otros').toUpperCase();
      if (!groups[moduleKey]) groups[moduleKey] = [];
      groups[moduleKey].push(perm);
    });
    return groups;
  }, [permissions]);

  const openCreateModal = () => {
    if (onCreate) {
      onCreate();
      return;
    }
    setEditingRole(null);
    setFormData({
      name: '',
      description: '',
      isActive: true,
      permissionIds: [],
    });
    setModalError(null);
    setShowModal(true);
  };

  const openEditModal = (role: Role) => {
    if (onEdit) {
      onEdit(role);
      return;
    }
    setEditingRole(role);
    const existingPermIds = role.rolePermissions?.map((rp) => rp.permission.id) || [];
    setFormData({
      name: role.name,
      description: role.description || '',
      isActive: role.isActive,
      permissionIds: existingPermIds,
    });
    setModalError(null);
    setShowModal(true);
  };

  const handleTogglePermission = (permId: number) => {
    setFormData((prev) => ({
      ...prev,
      permissionIds: prev.permissionIds.includes(permId)
        ? prev.permissionIds.filter((id) => id !== permId)
        : [...prev.permissionIds, permId],
    }));
  };

  const handleToggleModule = (modulePerms: Permission[]) => {
    const modulePermIds = modulePerms.map((p) => p.id);
    const allSelected = modulePermIds.every((id) => formData.permissionIds.includes(id));

    setFormData((prev) => ({
      ...prev,
      permissionIds: allSelected
        ? prev.permissionIds.filter((id) => !modulePermIds.includes(id))
        : [...new Set([...prev.permissionIds, ...modulePermIds])],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setModalError('El nombre del rol es obligatorio');
      return;
    }

    try {
      setSaving(true);
      setModalError(null);

      if (editingRole) {
        await apiPatch(`/roles/${editingRole.id}`, {
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
          isActive: formData.isActive,
          permissionIds: formData.permissionIds,
        });
      } else {
        await apiPost('/roles', {
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
          isActive: formData.isActive,
          permissionIds: formData.permissionIds,
        });
      }

      setShowModal(false);
      reload();
    } catch (err: any) {
      setModalError(err.message || 'Error al guardar rol');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Eliminar este rol? Los usuarios asociados perderán este rol.')) return;
    try {
      await apiDelete(`/roles/${id}`);
      reload();
    } catch (err: any) {
      setError(err.message || 'Error al eliminar');
    }
  };

  return (
    <>
      <ComponentCard
        title="Roles"
        description={`${total} rol${total === 1 ? '' : 'es'} configurado${total === 1 ? '' : 's'}`}
        headerRight={
          <Button
            variant="primary"
            size="sm"
            startIcon={<Plus className="h-4 w-4" />}
            onClick={openCreateModal}
          >
            Nuevo Rol
          </Button>
        }
        bodyClassName="p-0"
      >
        {error && (
          <div className="p-4">
            <Alert variant="error" message={error} onClose={() => setError(null)} />
          </div>
        )}

        {loading && roles.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            Cargando roles...
          </div>
        ) : (
          <>
          <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">ID</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Nombre</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Descripción</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Permisos</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Usuarios</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                {roles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                      No hay roles configurados
                    </td>
                  </tr>
                ) : (
                  roles.map((role) => (
                  <tr
                    key={role.id}
                    className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {role.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-gray-900 dark:text-white">
                      {role.name}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {role.description || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge
                        color="info"
                        size="sm"
                        startIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                      >
                        {role.rolePermissions?.length || 0} permisos
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                      {role.userRoles && role.userRoles.length > 0
                        ? role.userRoles.map((ur) => ur.user.username).join(', ')
                        : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge color={role.isActive ? 'success' : 'neutral'} size="sm">
                        {role.isActive ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => openEditModal(role)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          startIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => handleDelete(role.id)}
                        >
                          Eliminar
                        </Button>
                      </div>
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

      {/* Modal Crear / Editar Rol */}
      <Modal
        isOpen={showModal}
        onClose={() => !saving && setShowModal(false)}
        title={editingRole ? `Editar Rol: ${editingRole.name}` : 'Crear Nuevo Rol'}
        className="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            {modalError && <Alert variant="error" message={modalError} />}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Nombre del Rol *</label>
                <input
                  type="text"
                  className={inputClass}
                  placeholder="Ej. CAJERO, SUPERVISOR"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className={labelClass}>Estado</label>
                <label className="flex h-[38px] cursor-pointer items-center gap-2.5 rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
                  <input
                    type="checkbox"
                    id="roleIsActive"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                  />
                  {formData.isActive ? 'Activo' : 'Inactivo'}
                </label>
              </div>
            </div>

            <div>
              <label className={labelClass}>Descripción</label>
              <input
                type="text"
                className={inputClass}
                placeholder="Descripción de las funciones del rol"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <div className="pt-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h5 className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  Asignación de Permisos ({formData.permissionIds.length} seleccionados)
                </h5>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const allIds = permissions.map((p) => p.id);
                    const allSelected = allIds.every((id) =>
                      formData.permissionIds.includes(id),
                    );
                    setFormData({
                      ...formData,
                      permissionIds: allSelected ? [] : allIds,
                    });
                  }}
                >
                  {permissions.every((p) => formData.permissionIds.includes(p.id))
                    ? 'Deseleccionar Todos'
                    : 'Seleccionar Todos'}
                </Button>
              </div>

              <div className="space-y-3">
                {Object.entries(groupedPermissions).map(([moduleName, perms]) => {
                  const modulePermIds = perms.map((p) => p.id);
                  const allInModuleSelected = modulePermIds.every((id) =>
                    formData.permissionIds.includes(id),
                  );

                  return (
                    <div
                      key={moduleName}
                      className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-white/[0.02]"
                    >
                      <div className="mb-2.5 flex items-center justify-between border-b border-gray-200 pb-2 dark:border-gray-800">
                        <strong className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                          Módulo: {moduleName}
                        </strong>
                        <Button
                          variant="outline"
                          size="sm"
                          className="px-2.5 py-1 text-xs"
                          onClick={() => handleToggleModule(perms)}
                        >
                          {allInModuleSelected ? 'Quitar todos' : 'Marcar todos'}
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {perms.map((perm) => {
                          const checked = formData.permissionIds.includes(perm.id);
                          return (
                            <label
                              key={perm.id}
                              className={cn(
                                'flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-xs transition-colors',
                                checked
                                  ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/15'
                                  : 'border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:hover:bg-white/5',
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleTogglePermission(perm.id)}
                                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                              />
                              <div className="min-w-0">
                                <div className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                                  {perm.name}
                                </div>
                                {perm.description && (
                                  <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                                    {perm.description}
                                  </div>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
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
              {saving ? 'Guardando...' : editingRole ? 'Actualizar Rol' : 'Crear Rol'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

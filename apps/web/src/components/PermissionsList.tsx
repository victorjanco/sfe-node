import { useState, useEffect, useMemo } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { apiGet, apiDelete } from '../api/client';
import { Alert, Badge, Button, ComponentCard } from './ui';

interface Permission {
  id: number;
  name: string;
  description?: string;
  module?: string;
  action?: string;
  isActive: boolean;
  rolePermissions: Array<{ role: { name: string } }>;
  userPermissions: Array<{ user: { username: string } }>;
}

interface PermissionsListProps {
  onCreate?: () => void;
  onEdit?: (permission: Permission) => void;
}

export function PermissionsList({ onCreate, onEdit }: PermissionsListProps) {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadPermissions = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiGet<Permission[]>('/permissions');
      setPermissions(data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar permisos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPermissions();
  }, []);

  const handleDelete = async (id: number) => {
    if (!confirm('¿Eliminar este permiso?')) return;
    try {
      await apiDelete(`/permissions/${id}`);
      loadPermissions();
    } catch (err: any) {
      setError(err.message || 'Error al eliminar');
    }
  };

  const filteredPermissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return permissions;
    return permissions.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.module ?? '').toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q),
    );
  }, [permissions, search]);

  return (
    <ComponentCard
      title="Permisos"
      description={`${filteredPermissions.length} de ${permissions.length} permisos`}
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar permiso o módulo..."
              className="rounded-lg border border-gray-300 bg-white py-1.5 pl-8 pr-3 text-sm text-gray-700 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
            />
          </div>
          {onCreate && (
            <Button
              variant="primary"
              size="sm"
              startIcon={<Plus className="h-4 w-4" />}
              onClick={onCreate}
            >
              Nuevo Permiso
            </Button>
          )}
        </div>
      }
      bodyClassName="p-0"
    >
      {error && (
        <div className="p-4">
          <Alert variant="error" message={error} onClose={() => setError(null)} />
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando permisos...
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">ID</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Nombre</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Módulo</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Acción</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Descripción</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Roles</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Usuarios</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {filteredPermissions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                    No se encontraron permisos
                  </td>
                </tr>
              ) : (
                filteredPermissions.map((perm) => (
                  <tr
                    key={perm.id}
                    className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {perm.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-800 dark:bg-white/10 dark:text-gray-200">
                        {perm.name}
                      </code>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {perm.module ? (
                        <Badge color="primary" size="sm">
                          {perm.module}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {perm.action || '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {perm.description || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                      {perm.rolePermissions?.map((rp) => rp.role.name).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                      {perm.userPermissions?.map((up) => up.user.username).join(', ') || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge color={perm.isActive ? 'success' : 'neutral'} size="sm">
                        {perm.isActive ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => onEdit?.(perm)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          startIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => handleDelete(perm.id)}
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
      )}
    </ComponentCard>
  );
}

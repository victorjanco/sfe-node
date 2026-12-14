import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { apiGet, apiPut } from '../api/client';
import { User, Role, Permission } from '../types';
import { Alert, Button, ComponentCard } from './ui';
import { cn } from '../utils/cn';

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:disabled:bg-gray-800';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

export function UserEdit() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const userId = Number(id);

  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    isActive: true,
    roleIds: [] as number[],
    permissionIds: [] as number[],
  });

  useEffect(() => {
    loadData();
  }, [userId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [userData, rolesData, permsData] = await Promise.all([
        apiGet<User>(`/users/${userId}`),
        apiGet<Role[]>('/roles'),
        apiGet<Permission[]>('/permissions'),
      ]);
      setUser(userData);
      setRoles(rolesData);
      setPermissions(permsData);
      setFormData({
        username: userData.username,
        email: userData.email,
        isActive: userData.isActive,
        roleIds: userData.userRoles?.map((ur) => ur.role.id) || [],
        permissionIds: userData.userPermissions?.map((up) => up.permission.id) || [],
      });
    } catch (err: any) {
      setError(err.message || 'Error al cargar');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleRoleChange = (roleId: number) => {
    setFormData((prev) => ({
      ...prev,
      roleIds: prev.roleIds.includes(roleId)
        ? prev.roleIds.filter((id) => id !== roleId)
        : [...prev.roleIds, roleId],
    }));
  };

  const handlePermissionChange = (permId: number) => {
    setFormData((prev) => ({
      ...prev,
      permissionIds: prev.permissionIds.includes(permId)
        ? prev.permissionIds.filter((id) => id !== permId)
        : [...prev.permissionIds, permId],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiPut(`/users/${userId}`, formData);
      navigate('/admin/usuarios');
    } catch (err: any) {
      setError(err.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ComponentCard title="Editar Usuario">
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando...
        </div>
      </ComponentCard>
    );
  }

  return (
    <ComponentCard
      title={user ? `Editar: ${user.username}` : 'Nuevo Usuario'}
      headerRight={
        <Button
          variant="outline"
          size="sm"
          startIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          onClick={() => navigate('/admin/usuarios')}
        >
          Volver
        </Button>
      }
    >
      {error && (
        <div className="mb-4">
          <Alert variant="error" message={error} onClose={() => setError(null)} />
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className={labelClass}>Usuario</label>
            <input
              className={inputClass}
              value={formData.username}
              onChange={(e) => handleChange('username', e.target.value)}
              required
              disabled
            />
          </div>

          <div>
            <label className={labelClass}>Email</label>
            <input
              className={inputClass}
              type="email"
              value={formData.email}
              onChange={(e) => handleChange('email', e.target.value)}
              required
            />
          </div>

          <div>
            <label className={labelClass}>Estado</label>
            <label className="flex h-[38px] cursor-pointer items-center gap-2.5 rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => handleChange('isActive', e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
              />
              {formData.isActive ? 'Activo' : 'Inactivo'}
            </label>
          </div>
        </div>

        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Roles
          </h4>
          <div className="flex flex-wrap gap-2.5">
            {roles.map((role) => {
              const checked = formData.roleIds.includes(role.id);
              return (
                <label
                  key={role.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors',
                    checked
                      ? 'border-brand-500 bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-white/5',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleRoleChange(role.id)}
                    className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                  />
                  <span>
                    {role.name}
                    {role.description ? ` - ${role.description}` : ''}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Permisos Directos ({formData.permissionIds.length} seleccionados)
          </h4>
          <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50/60 p-3 dark:border-gray-800 dark:bg-white/[0.02] sm:grid-cols-2 lg:grid-cols-3">
            {permissions.map((perm) => {
              const checked = formData.permissionIds.includes(perm.id);
              return (
                <label
                  key={perm.id}
                  className={cn(
                    'flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-xs transition-colors',
                    checked
                      ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/15'
                      : 'border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:hover:bg-white/5',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handlePermissionChange(perm.id)}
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

        <div className="flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
          <Button
            variant="outline"
            onClick={() => navigate('/admin/usuarios')}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={saving}
            startIcon={<Save className="h-4 w-4" />}
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </Button>
        </div>
      </form>
    </ComponentCard>
  );
}

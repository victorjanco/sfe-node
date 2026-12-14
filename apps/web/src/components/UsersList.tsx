import { useNavigate } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { apiGet, apiDelete } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { User } from '../types';
import { Alert, Badge, Button, ComponentCard, Pagination } from './ui';

interface UserPage {
  items: User[];
  total: number;
  page: number;
  pageSize: number;
}

export function UsersList() {
  const navigate = useNavigate();
  const {
    rows: users,
    total,
    page,
    pageSize,
    loading,
    error,
    setPage,
    setPageSize,
    reload,
    setError,
  } = useServerTable<User>({
    initialPageSize: 20,
    fetcher: (params) => apiGet<UserPage>('/users/paginated', params),
  });

  const handleDelete = async (id: number) => {
    if (!confirm('¿Eliminar este usuario?')) return;
    try {
      await apiDelete(`/users/${id}`);
      reload();
    } catch (err: any) {
      setError(err.message || 'Error al eliminar');
    }
  };

  return (
    <ComponentCard
      title="Usuarios"
      description={`${total} usuario${total === 1 ? '' : 's'} registrado${total === 1 ? '' : 's'}`}
      headerRight={
        <Button
          variant="primary"
          size="sm"
          startIcon={<Plus className="h-4 w-4" />}
          onClick={() => navigate('/admin/usuarios/nuevo')}
        >
          Nuevo Usuario
        </Button>
      }
      bodyClassName="p-0"
    >
      {error && (
        <div className="p-4">
          <Alert variant="error" message={error} onClose={() => setError(null)} />
        </div>
      )}

      {loading && users.length === 0 ? (
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando usuarios...
        </div>
      ) : (
        <>
          <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">ID</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Usuario</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Email</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Roles</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                      No hay usuarios registrados
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                        {user.id}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-gray-900 dark:text-white">
                        {user.username}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                        {user.email}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {user.userRoles && user.userRoles.length > 0 ? (
                            user.userRoles.map((ur: { role: { name: string } }) => (
                              <Badge key={ur.role.name} color="info" size="sm">
                                {ur.role.name}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge color={user.isActive ? 'success' : 'neutral'} size="sm">
                          {user.isActive ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            startIcon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => navigate(`/admin/usuarios/${user.id}/editar`)}
                          >
                            Editar
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            startIcon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={() => handleDelete(user.id)}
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
  );
}

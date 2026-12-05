import { useState, useEffect, useMemo } from 'react';
import { apiGet, apiPost, apiPatch, apiDelete } from '../api/client';
import { Role, Permission } from '../types';

interface RoleListProps {
  onCreate?: () => void;
  onEdit?: (role: Role) => void;
}

export function RolesList({ onCreate, onEdit }: RoleListProps) {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [rolesData, permsData] = await Promise.all([
        apiGet<Role[]>('/roles'),
        apiGet<Permission[]>('/permissions'),
      ]);
      setRoles(rolesData);
      setPermissions(permsData);
    } catch (err: any) {
      setError(err.message || 'Error al cargar roles y permisos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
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
      await loadData();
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
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar');
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <h3>Roles</h3>
        <button className="btn btn-primary btn-sm" onClick={openCreateModal}>
          + Nuevo Rol
        </button>
      </div>

      <div className="card-body">
        {error && <div className="error-text">{error}</div>}
        {loading ? (
          <div className="text-center p-4">Cargando roles...</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Descripción</th>
                  <th>Permisos</th>
                  <th>Usuarios</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((role) => (
                  <tr key={role.id}>
                    <td>{role.id}</td>
                    <td><strong>{role.name}</strong></td>
                    <td>{role.description || '-'}</td>
                    <td>
                      <span className="badge badge-info">
                        {role.rolePermissions?.length || 0} permisos
                      </span>
                    </td>
                    <td>
                      {role.userRoles && role.userRoles.length > 0 ? (
                        <small>{role.userRoles.map((ur) => ur.user.username).join(', ')}</small>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${role.isActive ? 'badge-success' : 'badge-neutral'}`}>
                        {role.isActive ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditModal(role)}
                        >
                          Editar
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(role.id)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Crear / Editar Rol */}
      {showModal && (
        <div className="modal-overlay" onClick={() => !saving && setShowModal(false)}>
          <div
            className="modal"
            style={{ maxWidth: '800px', width: '90%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h4>{editingRole ? `Editar Rol: ${editingRole.name}` : 'Crear Nuevo Rol'}</h4>
              <button
                type="button"
                className="btn-close"
                onClick={() => !saving && setShowModal(false)}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                {modalError && <div className="error-text" style={{ marginBottom: '12px' }}>{modalError}</div>}

                <div className="grid grid-2" style={{ marginBottom: '16px' }}>
                  <label className="field">
                    <span>Nombre del Rol *</span>
                    <input
                      type="text"
                      className="input"
                      placeholder="Ej. CAJERO, SUPERVISOR"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </label>

                  <label className="field">
                    <span>Estado</span>
                    <div style={{ display: 'flex', alignItems: 'center', height: '38px', gap: '8px' }}>
                      <input
                        type="checkbox"
                        id="roleIsActive"
                        checked={formData.isActive}
                        onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      />
                      <label htmlFor="roleIsActive" style={{ cursor: 'pointer', margin: 0 }}>
                        {formData.isActive ? 'Activo' : 'Inactivo'}
                      </label>
                    </div>
                  </label>
                </div>

                <label className="field" style={{ marginBottom: '16px' }}>
                  <span>Descripción</span>
                  <input
                    type="text"
                    className="input"
                    placeholder="Descripción de las funciones del rol"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </label>

                <div style={{ marginTop: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <h5 style={{ margin: 0 }}>Asignación de Permisos ({formData.permissionIds.length} seleccionados)</h5>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        const allIds = permissions.map((p) => p.id);
                        const allSelected = allIds.every((id) => formData.permissionIds.includes(id));
                        setFormData({
                          ...formData,
                          permissionIds: allSelected ? [] : allIds,
                        });
                      }}
                    >
                      {permissions.every((p) => formData.permissionIds.includes(p.id))
                        ? 'Deseleccionar Todos'
                        : 'Seleccionar Todos'}
                    </button>
                  </div>

                  {Object.entries(groupedPermissions).map(([moduleName, perms]) => {
                    const modulePermIds = perms.map((p) => p.id);
                    const allInModuleSelected = modulePermIds.every((id) =>
                      formData.permissionIds.includes(id),
                    );

                    return (
                      <div
                        key={moduleName}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '6px',
                          padding: '12px',
                          marginBottom: '12px',
                          background: '#f8fafc',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '8px',
                            borderBottom: '1px solid #e2e8f0',
                            paddingBottom: '4px',
                          }}
                        >
                          <strong style={{ fontSize: '13px', color: '#1e3a8a' }}>
                            Módulo: {moduleName}
                          </strong>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ fontSize: '11px', padding: '2px 8px' }}
                            onClick={() => handleToggleModule(perms)}
                          >
                            {allInModuleSelected ? 'Quitar todos' : 'Marcar todos'}
                          </button>
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                            gap: '8px',
                          }}
                        >
                          {perms.map((perm) => (
                            <label
                              key={perm.id}
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '6px',
                                fontSize: '12px',
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={formData.permissionIds.includes(perm.id)}
                                onChange={() => handleTogglePermission(perm.id)}
                                style={{ marginTop: '2px' }}
                              />
                              <div>
                                <div><code>{perm.name}</code></div>
                                {perm.description && (
                                  <div style={{ color: '#64748b', fontSize: '11px' }}>
                                    {perm.description}
                                  </div>
                                )}
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving}
                  onClick={() => setShowModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando...' : editingRole ? 'Actualizar Rol' : 'Crear Rol'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

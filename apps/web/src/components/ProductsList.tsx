import { useState, useEffect } from 'react';
import { Pencil, Plus, Power } from 'lucide-react';
import { apiGet, apiPost, apiPut } from '../api/client';
import { useServerTable } from '../hooks/useServerTable';
import { Alert, Badge, Button, ComponentCard, Modal, Pagination } from './ui';

interface UnitMeasure {
  id: number;
  classifierCode: string;
  description: string;
  state: number;
}

interface Activity {
  id: number;
  caebCode: string;
  description: string;
  activityType: string;
  state: number;
}

interface ProductsServices {
  id: number;
  activityCode: string;
  productCode: string;
  productDescription: string;
  activityId?: number;
  state: number;
}

interface Group {
  id: number;
  name: string;
  description: string;
  state: number;
}

interface ProductType {
  id: number;
  name: string;
  description: string;
  state: number;
}

interface ProductModel {
  id: number;
  code: string;
  name: string;
  state: number;
}

interface Product {
  id: number;
  code: string;
  tradename: string;
  genericName: string;
  dimension: string;
  costPrice: string;
  sellingPrice: string;
  wholesaleSellingPrice: string;
  minimumStock: number;
  state: number;
  groupId: number;
  productModelId: number;
  unitMeasureId: number;
  productTypeId: number;
  activityId: number;
  productsServicesId: number;
  settingTableId: number;
  userId: number;
  branchOfficeId: number;
  registrationDate: string;
  modificationDate: string;
  group?: { name: string };
  unitMeasure?: { description: string };
  activity?: { description: string };
  productType?: { name: string };
  productModel?: { name: string };
  productsServices?: { productCode: string; productDescription: string };
}

const emptyForm = {
  id: 0,
  code: '',
  tradename: '',
  genericName: '',
  dimension: '',
  costPrice: '',
  sellingPrice: '',
  wholesaleSellingPrice: '',
  minimumStock: 0,
  groupId: '',
  productModelId: '',
  unitMeasureId: '',
  productTypeId: '',
  activityId: '',
  productsServicesId: '',
  branchOfficeId: '1',
};

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90 dark:disabled:bg-gray-800/60';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
}

type ProductFilters = { search?: string };

export function ProductsList() {
  const [actionError, setActionError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const [units, setUnits] = useState<UnitMeasure[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [services, setServices] = useState<ProductsServices[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [types, setTypes] = useState<ProductType[]>([]);
  const [models, setModels] = useState<ProductModel[]>([]);

  const {
    rows: products,
    total,
    page,
    pageSize,
    loading,
    error,
    setPage,
    setPageSize,
    reload,
    setError,
  } = useServerTable<Product, ProductFilters>({
    initialPageSize: 20,
    initialFilters: {},
    fetcher: (params) => apiGet<ProductPage>('/product', params),
  });

  const loadCatalogs = async () => {
    try {
      const [u, a, s, g, t, m] = await Promise.all([
        apiGet<UnitMeasure[]>('/catalog/unit_measure/get_list_enabled'),
        apiGet<Activity[]>('/catalog/activity/get_list_enabled'),
        apiGet<ProductsServices[]>('/catalog/products_services/get_list_enabled'),
        apiGet<Group[]>('/catalog/group/get_list_enabled'),
        apiGet<ProductType[]>('/catalog/product_type/get_list_enabled'),
        apiGet<ProductModel[]>('/catalog/product_model/get_list_enabled'),
      ]);
      setUnits(u);
      setActivities(a);
      setServices(s);
      setGroups(g);
      setTypes(t);
      setModels(m);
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

  function openEdit(p: Product): void {
    setForm({
      id: p.id,
      code: p.code,
      tradename: p.tradename,
      genericName: p.genericName,
      dimension: p.dimension ?? '',
      costPrice: p.costPrice ?? '',
      sellingPrice: p.sellingPrice ?? '',
      wholesaleSellingPrice: p.wholesaleSellingPrice ?? '',
      minimumStock: p.minimumStock,
      groupId: String(p.groupId ?? ''),
      productModelId: String(p.productModelId ?? ''),
      unitMeasureId: String(p.unitMeasureId ?? ''),
      productTypeId: String(p.productTypeId ?? ''),
      activityId: String(p.activityId ?? ''),
      productsServicesId: String(p.productsServicesId ?? ''),
      branchOfficeId: String(p.branchOfficeId ?? '1'),
    });
    setModalMode('edit');
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setSaving(true);
    setActionError(null);
    const payload = {
      id: form.id,
      code: form.code.trim(),
      tradename: form.tradename.trim(),
      genericName: form.genericName.trim(),
      dimension: form.dimension.trim(),
      costPrice: Number(form.costPrice || 0),
      sellingPrice: Number(form.sellingPrice || 0),
      wholesaleSellingPrice: Number(form.wholesaleSellingPrice || 0),
      minimumStock: Number(form.minimumStock || 0),
      groupId: Number(form.groupId),
      productModelId: Number(form.productModelId),
      unitMeasureId: Number(form.unitMeasureId),
      productTypeId: Number(form.productTypeId),
      activityId: Number(form.activityId),
      productsServicesId: Number(form.productsServicesId),
      settingTableId: 1,
      userId: 1,
      branchOfficeId: Number(form.branchOfficeId),
      registrationDate: new Date(),
      modificationDate: new Date(),
      state: 1,
    };
    try {
      if (modalMode === 'create') {
        const { id, ...data } = payload;
        await apiPost('/product/store', data);
      } else {
        await apiPut('/product/update', payload);
      }
      setShowModal(false);
      reload();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Error al guardar el producto');
    } finally {
      setSaving(false);
    }
  }

  async function toggleState(p: Product): Promise<void> {
    setActionError(null);
    try {
      if (p.state === 1) {
        await apiPut('/product/disable', { id: p.id });
      } else {
        await apiPut('/product/enable', { id: p.id });
      }
      reload();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Error al cambiar el estado');
    }
  }

  return (
    <>
      <ComponentCard
        title="Productos / Servicios"
        description={`${total} producto${total === 1 ? '' : 's'} registrado${total === 1 ? '' : 's'}`}
        headerRight={
          <Button
            variant="primary"
            size="sm"
            startIcon={<Plus className="h-4 w-4" />}
            onClick={openCreate}
          >
            Nuevo Producto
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

        {loading && products.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            Cargando productos...
          </div>
        ) : (
          <div className={loading ? 'overflow-x-auto opacity-60 transition-opacity' : 'overflow-x-auto'}>
            <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-white/[0.03]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Código</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Nombre</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Genérico</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Grupo</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Unidad</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Actividad</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">P. Costo</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">P. Venta</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Stock Mín</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Estado</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                {products.map((p) => (
                  <tr
                    key={p.id}
                    className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300">
                        {p.code}
                      </code>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                      {p.tradename}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {p.genericName || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {p.group?.name || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                      {p.unitMeasure?.description || '—'}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-xs text-gray-600 dark:text-gray-400" title={p.activity?.description}>
                      {p.activity?.description || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-700 dark:text-gray-300">
                      Bs {Number(p.costPrice).toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900 dark:text-white">
                      Bs {Number(p.sellingPrice).toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600 dark:text-gray-300">
                      {p.minimumStock}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge color={p.state === 1 ? 'success' : 'neutral'} size="sm">
                        {p.state === 1 ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          startIcon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => openEdit(p)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant={p.state === 1 ? 'danger' : 'success'}
                          size="sm"
                          startIcon={<Power className="h-3.5 w-3.5" />}
                          onClick={() => toggleState(p)}
                        >
                          {p.state === 1 ? 'Deshabilitar' : 'Habilitar'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                      Sin productos registrados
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
        title={`${modalMode === 'create' ? 'Nuevo' : 'Editar'} Producto / Servicio`}
        className="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid max-h-[65vh] grid-cols-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Código *</label>
              <input
                className={inputClass}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={labelClass}>Nombre comercial *</label>
              <input
                className={inputClass}
                value={form.tradename}
                onChange={(e) => setForm({ ...form, tradename: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={labelClass}>Nombre genérico</label>
              <input
                className={inputClass}
                value={form.genericName}
                onChange={(e) => setForm({ ...form, genericName: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Dimensión</label>
              <input
                className={inputClass}
                value={form.dimension}
                onChange={(e) => setForm({ ...form, dimension: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Precio costo (Bs)</label>
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.costPrice}
                onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Precio venta (Bs)</label>
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Precio por mayor (Bs)</label>
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.wholesaleSellingPrice}
                onChange={(e) => setForm({ ...form, wholesaleSellingPrice: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Stock mínimo</label>
              <input
                type="number"
                className={inputClass}
                value={form.minimumStock}
                onChange={(e) => setForm({ ...form, minimumStock: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>Grupo *</label>
              <select
                className={inputClass}
                value={form.groupId}
                onChange={(e) => setForm({ ...form, groupId: e.target.value })}
                required
              >
                <option value="">Seleccione...</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Tipo *</label>
              <select
                className={inputClass}
                value={form.productTypeId}
                onChange={(e) => setForm({ ...form, productTypeId: e.target.value })}
                required
              >
                <option value="">Seleccione...</option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Modelo *</label>
              <select
                className={inputClass}
                value={form.productModelId}
                onChange={(e) => setForm({ ...form, productModelId: e.target.value })}
                required
              >
                <option value="">Seleccione...</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Unidad de medida *</label>
              <select
                className={inputClass}
                value={form.unitMeasureId}
                onChange={(e) => setForm({ ...form, unitMeasureId: e.target.value })}
                required
              >
                <option value="">Seleccione...</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.description}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Actividad económica *</label>
              <select
                className={inputClass}
                value={form.activityId}
                onChange={(e) =>
                  setForm({ ...form, activityId: e.target.value, productsServicesId: '' })
                }
                required
              >
                <option value="">Seleccione...</option>
                {activities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.description}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Producto/Servicio SIAT *</label>
              <select
                className={inputClass}
                value={form.productsServicesId}
                onChange={(e) => setForm({ ...form, productsServicesId: e.target.value })}
                required
                disabled={!form.activityId}
              >
                <option value="">Seleccione...</option>
                {services
                  .filter((s) => Number(s.activityId) === Number(form.activityId))
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.productCode} - {s.productDescription}
                    </option>
                  ))}
                {services.filter((s) => Number(s.activityId) === Number(form.activityId))
                  .length === 0 && <option value="">Sin productos para esta actividad</option>}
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

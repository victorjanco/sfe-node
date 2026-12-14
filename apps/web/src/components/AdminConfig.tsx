import { useEffect, useState } from 'react';
import { RefreshCw, Save } from 'lucide-react';
import { apiGet, apiPost } from '../api/client';
import { formatDate } from '../utils/format';
import { Alert, Badge, Button, ComponentCard } from './ui';
import { cn } from '../utils/cn';

type TabKey = 'overview' | 'company' | 'branches' | 'tokens' | 'siat' | 'users' | 'env';

interface CompanyRecord {
  id?: number;
  nit?: string;
  name?: string;
  nameCompany?: string;
  description?: string;
  systemCode?: string;
  modalityCode?: number;
  environmentCode?: number;
  typePrint?: number;
  emailSiat?: string;
}

interface PointSaleRecord {
  id: number;
  pointSaleCode: number | string;
  pointSaleName: string;
  pointSaleTypeName?: string;
  state?: number;
}

interface BranchOfficeRecord {
  id: number;
  code: number | string;
  name: string;
  tradename?: string;
  nit?: string;
  city?: string;
  state?: number;
  pointSales?: PointSaleRecord[];
}

interface SiatTokenRecord {
  id: number;
  value?: string;
  version?: number;
  startDate?: string | null;
  endDate?: string | null;
  state?: number;
}

interface RoleRecord {
  id: number;
  name: string;
  description?: string | null;
  permissions?: string[];
}

interface PermissionRecord {
  id: number;
  name: string;
  description?: string | null;
}

interface LastInvoiceRecord {
  invoiceNumFormat?: string;
  invoiceDate?: string | null;
  customer?: { invoiceName?: string };
  customerName?: string;
  total?: number | string;
  branchOffice?: { name?: string };
  pointSale?: { pointSaleName?: string };
  cuf?: string | null;
  state?: string;
}

interface LastSaleRecord {
  saleNum: number | string;
  saleType?: string;
  customer?: { invoiceName?: string };
  total?: number | string;
}

type EnvValue = string | number | boolean | null;

interface SystemConfigState {
  company: CompanyRecord | null;
  companies: CompanyRecord[];
  branchOffices: BranchOfficeRecord[];
  pointSales: PointSaleRecord[];
  tokens: SiatTokenRecord[];
  stats: {
    customers: number;
    products: number;
    warehouses: number;
    salesCount: number;
    invoicesCount: number;
    inventoryQty: number;
  };
  lastSale: LastSaleRecord | null;
  lastInvoice: LastInvoiceRecord | null;
  users: Array<{
    id: number;
    username: string;
    email: string;
    isActive: boolean;
    createdAt?: string | null;
    roles: string[];
    permissions: string[];
  }>;
  roles: RoleRecord[];
  permissions: PermissionRecord[];
  siat: {
    enabled: boolean;
    baseUrl: string;
    codigoAmbiente: number;
    codigoModalidad: number;
    codigoSistema: string;
    nit: string;
    codigoSucursal: number;
    codigoPuntoVenta: number;
    hasPrivateKey: boolean;
    hasPublicKey: boolean;
    hasToken: boolean;
  };
  env: Record<string, EnvValue>;
}

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:disabled:bg-gray-800';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

export function AdminConfig() {
  const [tab, setTab] = useState<TabKey>('overview');
  const [cfg, setCfg] = useState<SystemConfigState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<SystemConfigState>('/system/config');
      setCfg(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error al cargar configuración');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const save = async (endpoint: string, body: unknown, label: string) => {
    setSaving(label);
    setSaveError(null);
    try {
      await apiPost(`/system/config/${endpoint}`, body);
      showToast(`${label} guardado correctamente`);
      void load();
    } catch (e: unknown) {
      setSaveError(`Error al guardar: ${e instanceof Error ? e.message : 'Error desconocido'}`);
    } finally {
      setSaving(null);
    }
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Resumen' },
    { key: 'company', label: 'Empresa' },
    { key: 'branches', label: 'Sucursales / PDV' },
    { key: 'tokens', label: 'Tokens SIAT' },
    { key: 'siat', label: 'Estado SIAT' },
    { key: 'users', label: 'Usuarios / Roles' },
    { key: 'env', label: 'Entorno' },
  ];

  if (loading) {
    return (
      <ComponentCard title="Configuración del Sistema">
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Cargando configuración del sistema…
        </div>
      </ComponentCard>
    );
  }

  if (error || !cfg) {
    return (
      <ComponentCard title="Configuración del Sistema">
        <div className="space-y-4">
          <Alert variant="error" message={error || 'No se pudo cargar la configuración'} />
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
    <div className="space-y-4">
      {toast && (
        <div className="fixed right-5 top-20 z-50 max-w-sm shadow-theme-lg">
          <Alert variant="success" message={toast} onClose={() => setToast(null)} />
        </div>
      )}

      <ComponentCard
        title="Configuración del Sistema"
        headerRight={
          <Button
            variant="outline"
            size="sm"
            startIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void load()}
          >
            Recargar
          </Button>
        }
      >
        <div className="space-y-5">
          {saveError && (
            <Alert variant="error" message={saveError} onClose={() => setSaveError(null)} />
          )}

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-gray-200 bg-gray-50 p-1.5 dark:border-gray-800 dark:bg-white/[0.03]">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                className={cn(
                  'rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm',
                  tab === t.key
                    ? 'bg-brand-500 text-white shadow-theme-xs'
                    : 'text-gray-600 hover:bg-white hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white',
                )}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div>
            {tab === 'overview' && <Overview cfg={cfg} />}
            {tab === 'company' && (
              <CompanyTab
                cfg={cfg}
                save={(body) => save('company', body, 'Empresa')}
                saving={!!saving}
              />
            )}
            {tab === 'branches' && (
              <BranchesTab
                cfg={cfg}
                save={(endpoint, body, label) => save(endpoint, body, label)}
                saving={!!saving}
              />
            )}
            {tab === 'tokens' && (
              <TokensTab
                cfg={cfg}
                save={(body) => save('token', body, 'Token')}
                saving={!!saving}
              />
            )}
            {tab === 'siat' && <SiatTab cfg={cfg} />}
            {tab === 'users' && <UsersRolesTab cfg={cfg} />}
            {tab === 'env' && <EnvTab cfg={cfg} />}
          </div>
        </div>
      </ComponentCard>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: 'success' | 'warning' | 'neutral';
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-theme-xs dark:border-gray-800 dark:bg-white/[0.02]">
      <div className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
        {label}
      </div>
      <div
        className={cn(
          'mt-1.5 text-2xl font-bold tracking-tight',
          tone === 'success'
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-gray-900 dark:text-white',
        )}
      >
        {value}
      </div>
    </div>
  );
}

function Overview({ cfg }: { cfg: SystemConfigState }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Empresas" value={cfg.companies.length} />
        <Stat label="Sucursales" value={cfg.branchOffices.length} />
        <Stat label="Puntos de Venta" value={cfg.pointSales.length} />
        <Stat label="Usuarios" value={cfg.users.length} />
        <Stat label="Roles" value={cfg.roles.length} />
        <Stat label="Permisos" value={cfg.permissions.length} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Clientes" value={cfg.stats.customers} />
        <Stat label="Productos activos" value={cfg.stats.products} />
        <Stat label="Ventas registradas" value={cfg.stats.salesCount} tone="success" />
        <Stat label="Facturas emitidas" value={cfg.stats.invoicesCount} tone="success" />
      </div>

      <ComponentCard title="Última factura emitida">
        {cfg.lastInvoice ? (
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">N° Factura</span>
              <strong className="text-gray-900 dark:text-white">
                {cfg.lastInvoice.invoiceNumFormat}
              </strong>
            </div>
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">Fecha</span>
              <span className="text-gray-800 dark:text-gray-200">
                {formatDate(cfg.lastInvoice.invoiceDate)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">Cliente</span>
              <span className="text-gray-800 dark:text-gray-200">
                {cfg.lastInvoice.customer?.invoiceName ?? cfg.lastInvoice.customerName}
              </span>
            </div>
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">Total</span>
              <strong className="text-gray-900 dark:text-white">
                Bs {Number(cfg.lastInvoice.total).toFixed(2)}
              </strong>
            </div>
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">Sucursal</span>
              <span className="text-gray-800 dark:text-gray-200">
                {cfg.lastInvoice.branchOffice?.name ?? '-'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">PDV</span>
              <span className="text-gray-800 dark:text-gray-200">
                {cfg.lastInvoice.pointSale?.pointSaleName ?? '-'}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-xs text-gray-500 dark:text-gray-400">CUF</span>
              <span className="block truncate font-mono text-xs text-gray-600 dark:text-gray-300" title={cfg.lastInvoice.cuf ?? '-'}>
                {cfg.lastInvoice.cuf ?? '-'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">Estado SIAT</span>
              <Badge
                color={cfg.lastInvoice.state === 'V' ? 'success' : 'neutral'}
                size="sm"
                className="mt-0.5"
              >
                {cfg.lastInvoice.state}
              </Badge>
            </div>
          </div>
        ) : (
          <Alert variant="info" message="Aún no hay facturas emitidas." />
        )}
      </ComponentCard>

      <ComponentCard title="Última venta registrada">
        {cfg.lastSale ? (
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">N° Venta</span>
              <strong className="text-gray-900 dark:text-white">{cfg.lastSale.saleNum}</strong>
            </div>
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">Tipo</span>
              <span className="text-gray-800 dark:text-gray-200">{cfg.lastSale.saleType}</span>
            </div>
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">Cliente</span>
              <span className="text-gray-800 dark:text-gray-200">
                {cfg.lastSale.customer?.invoiceName ?? '-'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-gray-500 dark:text-gray-400">Total</span>
              <strong className="text-gray-900 dark:text-white">
                Bs {Number(cfg.lastSale.total).toFixed(2)}
              </strong>
            </div>
          </div>
        ) : (
          <Alert variant="info" message="Aún no hay ventas." />
        )}
      </ComponentCard>
    </div>
  );
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div>
      {label && <label className={labelClass}>{label}</label>}
      {children}
      {hint && <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</div>}
    </div>
  );
}

function CompanyTab({
  cfg,
  save,
  saving,
}: {
  cfg: SystemConfigState;
  save: (body: CompanyRecord) => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<CompanyRecord>({ ...(cfg.company ?? {}) });

  useEffect(() => {
    setForm({ ...(cfg.company ?? {}) });
  }, [cfg.company?.id]);

  const updated = <K extends keyof CompanyRecord,>(key: K, value: CompanyRecord[K]) =>
    setForm({ ...form, [key]: value });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save({ id: form.id, ...form });
      }}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="ID">
          <input className={inputClass} value={form.id ?? ''} disabled />
        </Field>
        <Field label="NIT">
          <input
            className={inputClass}
            value={form.nit ?? ''}
            onChange={(e) => updated('nit', e.target.value)}
          />
        </Field>
        <Field label="Razón social" hint="Nombre legal de la empresa">
          <input
            className={inputClass}
            value={form.nameCompany ?? ''}
            onChange={(e) => updated('nameCompany', e.target.value)}
          />
        </Field>
        <Field label="Nombre comercial">
          <input
            className={inputClass}
            value={form.name ?? ''}
            onChange={(e) => updated('name', e.target.value)}
          />
        </Field>
        <Field label="Código de sistema">
          <input
            className={inputClass}
            value={form.systemCode ?? ''}
            onChange={(e) => updated('systemCode', e.target.value)}
          />
        </Field>
        <Field label="Código de modalidad">
          <input
            type="number"
            className={inputClass}
            value={form.modalityCode ?? ''}
            onChange={(e) => updated('modalityCode', Number(e.target.value))}
          />
        </Field>
        <Field label="Código de ambiente" hint="1 = Producción, 2 = Pruebas">
          <input
            type="number"
            className={inputClass}
            value={form.environmentCode ?? ''}
            onChange={(e) => updated('environmentCode', Number(e.target.value))}
          />
        </Field>
        <Field label="Tipo de impresión" hint="1 = Carta, 2 = Ticket/rollo">
          <input
            type="number"
            className={inputClass}
            value={form.typePrint ?? 1}
            onChange={(e) => updated('typePrint', Number(e.target.value))}
          />
        </Field>
        <Field label="Descripción">
          <input
            className={inputClass}
            value={form.description ?? ''}
            onChange={(e) => updated('description', e.target.value)}
          />
        </Field>
        <Field label="Correo SIAT">
          <input
            className={inputClass}
            value={form.emailSiat ?? ''}
            onChange={(e) => updated('emailSiat', e.target.value)}
          />
        </Field>
      </div>
      <div>
        <Button type="submit" disabled={saving} startIcon={<Save className="h-4 w-4" />}>
          {saving ? 'Guardando…' : 'Guardar Empresa'}
        </Button>
      </div>
    </form>
  );
}

function BranchesTab({
  cfg,
  save,
  saving,
}: {
  cfg: SystemConfigState;
  save: (endpoint: string, body: BranchOfficeRecord, label: string) => void;
  saving: boolean;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
          Sucursales
        </h4>
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Código</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Nombre</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Nombre comercial</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">NIT</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Ciudad</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">PDVs</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Estado</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {cfg.branchOffices.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{b.code}</td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{b.name}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{b.tradename}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{b.nit}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{b.city}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {b.pointSales?.length ?? 0}
                  </td>
                  <td className="px-4 py-3">
                    <Badge color={b.state === 1 ? 'success' : 'neutral'} size="sm">
                      {b.state === 1 ? 'Activa' : 'Inactiva'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => save('branch_office', { ...b }, `Sucursal ${b.name}`)}
                      disabled={saving}
                    >
                      Guardar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
          Puntos de Venta
        </h4>
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Código PDV</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Nombre</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Tipo</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {cfg.pointSales.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{p.pointSaleCode}</td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                    {p.pointSaleName}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {p.pointSaleTypeName}
                  </td>
                  <td className="px-4 py-3">
                    <Badge color={p.state === 1 ? 'success' : 'neutral'} size="sm">
                      {p.state === 1 ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface TokenFormState {
  value: string;
  version: number;
  state: number;
  startDate: string;
  endDate: string;
}

function TokensTab({
  cfg,
  save,
  saving,
}: {
  cfg: SystemConfigState;
  save: (body: TokenFormState) => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<TokenFormState>({
    value: '',
    version: 2,
    state: 1,
    startDate: '',
    endDate: '',
  });

  const onChange = <K extends keyof TokenFormState,>(key: K, value: TokenFormState[K]) =>
    setForm({ ...form, [key]: value });

  return (
    <div className="space-y-6">
      <ComponentCard title="Nuevo Token SIAT">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save({ ...form });
            setForm({ value: '', version: 2, state: 1, startDate: '', endDate: '' });
          }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Field label="Valor del token">
            <input
              className={inputClass}
              value={form.value}
              onChange={(e) => onChange('value', e.target.value)}
              required
            />
          </Field>
          <Field label="Versión">
            <input
              type="number"
              className={inputClass}
              value={form.version}
              onChange={(e) => onChange('version', Number(e.target.value))}
            />
          </Field>
          <Field label="Estado (1=activo, 0=inactivo)">
            <input
              type="number"
              className={inputClass}
              value={form.state}
              onChange={(e) => onChange('state', Number(e.target.value))}
            />
          </Field>
          <Field label="Vigencia desde">
            <input
              type="date"
              className={inputClass}
              value={form.startDate}
              onChange={(e) => onChange('startDate', e.target.value)}
            />
          </Field>
          <Field label="Vigencia hasta">
            <input
              type="date"
              className={inputClass}
              value={form.endDate}
              onChange={(e) => onChange('endDate', e.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <Button type="submit" disabled={saving}>
              {saving ? 'Guardando…' : 'Crear Token'}
            </Button>
          </div>
        </form>
      </ComponentCard>

      <div>
        <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
          Tokens existentes
        </h4>
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">ID</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Valor (primeros caracteres)</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Versión</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Inicio</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Fin</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {cfg.tokens.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                    No hay tokens registrados
                  </td>
                </tr>
              )}
              {cfg.tokens.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{t.id}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600 dark:text-gray-300">
                    {(t.value ?? '').slice(0, 16)}…
                  </td>
                  <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{t.version}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {t.startDate ? formatDate(t.startDate) : '-'}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {t.endDate ? formatDate(t.endDate) : '-'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge color={t.state === 1 ? 'success' : 'neutral'} size="sm">
                      {t.state === 1 ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SiatTab({ cfg }: { cfg: SystemConfigState }) {
  const siat = cfg.siat;
  const row = (label: string, value: string | number | boolean | null | undefined, ok?: boolean) => (
    <tr key={label}>
      <td className="w-64 px-4 py-2.5 font-medium text-gray-700 dark:text-gray-300">{label}</td>
      <td className="px-4 py-2.5">
        <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-800 dark:bg-white/10 dark:text-gray-200">
          {typeof value === 'boolean' ? (value ? 'Sí' : 'No') : value ?? '-'}
        </code>
        {typeof ok === 'boolean' && (
          <Badge color={ok ? 'success' : 'neutral'} size="sm" className="ml-2">
            {ok ? 'OK' : 'Faltante'}
          </Badge>
        )}
      </td>
    </tr>
  );
  const ambienteLabel = (c: number) =>
    c === 1 ? 'Producción' : c === 2 ? 'Pruebas (Piloto)' : `Desconocido (${c})`;
  const modalidadLabel = (c: number) =>
    c === 1
      ? 'Computarizada en línea'
      : c === 2
      ? 'Computarizada fuera de línea'
      : `(${c})`;

  return (
    <div className="space-y-4">
      <ComponentCard
        title="Integración SIAT"
        headerRight={
          <Badge color={siat.enabled ? 'success' : 'neutral'} size="md">
            {siat.enabled ? 'MODO REAL (SOAP SIAT)' : 'MODO DEMO (stub local)'}
          </Badge>
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {row('SIAT habilitado', siat.enabled)}
              {row('URL base', siat.baseUrl)}
              {row('Ambiente', ambienteLabel(siat.codigoAmbiente))}
              {row('Modalidad', modalidadLabel(siat.codigoModalidad))}
              {row('Código de sistema', siat.codigoSistema || '-', Boolean(siat.codigoSistema))}
              {row('NIT emisor', siat.nit || '-', Boolean(siat.nit))}
              {row('Código sucursal', siat.codigoSucursal || 0, Boolean(siat.codigoSucursal))}
              {row('Código punto de venta', siat.codigoPuntoVenta || 0, Boolean(siat.codigoPuntoVenta))}
              {row('Token SIAT cargado', siat.hasToken ? 'Sí' : 'No', siat.hasToken)}
              {row('Certificado público (.pem)', siat.hasPublicKey ? 'Sí' : 'No', siat.hasPublicKey)}
              {row('Clave privada (.pem)', siat.hasPrivateKey ? 'Sí' : 'No', siat.hasPrivateKey)}
            </tbody>
          </table>
        </div>
      </ComponentCard>

      {siat.enabled && siat.hasToken && siat.codigoSistema && siat.nit ? (
        <Alert
          variant="success"
          title="Verificación de prerequisitos"
          message="Puede emitir facturas reales al SIAT."
        />
      ) : (
        <Alert
          variant="warning"
          title="Verificación de prerequisitos"
          message="Faltan datos para facturación real (revisa empresa, token y certificados en apps/api/keys/)."
        />
      )}
    </div>
  );
}

function UsersRolesTab({ cfg }: { cfg: SystemConfigState }) {
  return (
    <div className="space-y-6">
      <div>
        <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">Usuarios</h4>
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Usuario</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Email</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Roles</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Permisos totales</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {cfg.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">
                    {u.username}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{u.email}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.roles.length === 0 ? (
                        <span className="text-xs text-gray-400">—</span>
                      ) : (
                        u.roles.map((r) => (
                          <Badge key={r} color="neutral" size="sm">
                            {r}
                          </Badge>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                    {u.permissions.length}
                  </td>
                  <td className="px-4 py-3">
                    <Badge color={u.isActive ? 'success' : 'neutral'} size="sm">
                      {u.isActive ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">Roles</h4>
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Rol</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Descripción</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Permisos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
              {cfg.roles.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">
                    {r.name}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {r.description ?? '-'}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">
                    {r.permissions?.length === 0 ? 'Sin permisos' : r.permissions?.join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function EnvTab({ cfg }: { cfg: SystemConfigState }) {
  const entries = Object.entries(cfg.env);
  return (
    <ComponentCard
      title="Variables de entorno detectadas"
      description="Solo se muestran flags, nunca valores secretos."
      bodyClassName="p-0"
    >
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
          <thead className="bg-gray-50 dark:bg-white/[0.03]">
            <tr>
              <th className="w-64 px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Variable</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Valor / Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
            {entries.map(([k, v]) => (
              <tr key={k}>
                <td className="px-4 py-2.5">
                  <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-800 dark:bg-white/10 dark:text-gray-200">
                    {k}
                  </code>
                </td>
                <td className="px-4 py-2.5">
                  {typeof v === 'boolean' ? (
                    <Badge color={v ? 'success' : 'neutral'} size="sm">
                      {v ? 'Configurado' : 'Por defecto / NO configurado'}
                    </Badge>
                  ) : (
                    <code className="font-mono text-xs text-gray-700 dark:text-gray-300">
                      {v ?? '(no definida)'}
                    </code>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ComponentCard>
  );
}

import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  FileCheck2,
  Package,
  ReceiptText,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { cn } from '../utils/cn';

interface NavItem {
  label: string;
  path: string;
  permission?: string;
  icon?: LucideIcon;
  children?: NavItem[];
}

const navConfig: NavItem[] = [
  {
    label: 'Ventas',
    path: '/',
    permission: 'sales.read',
    icon: ShoppingCart,
    children: [
      { label: 'Nueva Venta', path: '/venta', permission: 'sales.create' },
      { label: 'Listar Ventas', path: '/ventas', permission: 'sales.read' },
      { label: 'Nota de Venta', path: '/nota-venta', permission: 'sales.create' },
      { label: 'Listar Notas de Venta', path: '/notas-venta', permission: 'sales.read' },
    ],
  },
  {
    label: 'Inventario',
    path: '/inventario',
    permission: 'inventory.read',
    icon: Package,
    children: [
      { label: 'Productos', path: '/inventario/productos', permission: 'inventory.read' },
      { label: 'Stock', path: '/inventario/stock', permission: 'reports.stock' },
      { label: 'Kardex', path: '/inventario/kardex', permission: 'reports.kardex' },
      { label: 'Ingresos', path: '/inventario/ingresos', permission: 'inventory_entries.read' },
      { label: 'Salidas', path: '/inventario/salidas', permission: 'inventory_exits.read' },
      { label: 'Almacenes', path: '/inventario/almacenes', permission: 'warehouse.read' },
      { label: 'Balance', path: '/inventario/balance', permission: 'reports.balance' },
    ],
  },
  {
    label: 'Clientes',
    path: '/clientes',
    permission: 'users.read',
    icon: Users,
  },
  {
    label: 'Reportes',
    path: '/reportes',
    permission: 'reports.read',
    icon: BarChart3,
    children: [
      { label: 'Ventas', path: '/reportes/ventas', permission: 'reports.read' },
      { label: 'Exportar', path: '/reportes/exportar', permission: 'reports.export' },
    ],
  },
  {
    label: 'Eventos Significativos',
    path: '/eventos-significativos',
    permission: 'significant_event.read',
    icon: AlertTriangle,
  },
  {
    label: 'Contingencias',
    path: '/contingencias',
    permission: 'contingency.read',
    icon: ShieldAlert,
  },
  {
    label: 'SIAT',
    path: '/siat',
    permission: 'system.full_access',
    icon: FileCheck2,
  },
  {
    label: 'Administración',
    path: '/admin',
    permission: 'system.full_access',
    icon: Settings,
    children: [
      { label: 'Usuarios', path: '/admin/usuarios', permission: 'users.read' },
      { label: 'Roles', path: '/admin/roles', permission: 'roles.read' },
      { label: 'Permisos', path: '/admin/permisos', permission: 'permissions.read' },
      { label: 'Configuración', path: '/admin/config', permission: 'system.full_access' },
    ],
  },
];

function filterNavItems(items: NavItem[], permissions: string[]): NavItem[] {
  const isSuperAdmin = permissions.includes('system.full_access');
  return items
    .map((item) => ({
      ...item,
      children: item.children ? filterNavItems(item.children, permissions) : undefined,
    }))
    .filter((item) => {
      if (item.children) return item.children.length > 0;
      return !item.permission || isSuperAdmin || permissions.includes(item.permission);
    });
}

export function AppSidebar() {
  const { user, isAuthenticated } = useAuth();
  const { isExpanded, isMobileOpen, isHovered, setIsHovered, closeMobileSidebar } = useSidebar();
  const location = useLocation();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const showFull = isExpanded || isHovered || isMobileOpen;

  const filteredItems = isAuthenticated && user ? filterNavItems(navConfig, user.permissions) : [];

  useEffect(() => {
    const nextOpen: Record<string, boolean> = {};
    for (const item of filteredItems) {
      if (item.children?.some((child) => location.pathname.startsWith(child.path))) {
        nextOpen[item.path] = true;
      }
    }
    setOpenGroups((prev) => ({ ...prev, ...nextOpen }));
  }, [location.pathname]);

  if (!isAuthenticated || !user) return null;

  const toggleGroup = (path: string) => {
    setOpenGroups((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  return (
    <aside
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        'fixed left-0 top-0 z-50 flex h-screen flex-col border-r border-gray-200 bg-white text-gray-900 transition-all duration-300 ease-in-out dark:border-gray-800 dark:bg-gray-900 dark:text-gray-100',
        showFull ? 'w-[270px]' : 'w-[84px]',
        isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      )}
    >
      {/* Brand */}
      <div
        className={cn(
          'flex h-16 items-center border-b border-gray-200 px-5 dark:border-gray-800',
          !showFull && 'justify-center px-2',
        )}
      >
        <NavLink
          to="/venta"
          onClick={closeMobileSidebar}
          className="flex items-center gap-3 no-underline"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow-theme-xs">
            <ReceiptText className="h-5 w-5" />
          </span>
          {showFull && (
            <div className="min-w-0">
              <div className="truncate text-base font-bold tracking-tight text-gray-900 dark:text-white">
                SFE Facturación
              </div>
              <div className="truncate text-[11px] font-medium text-gray-500 dark:text-gray-400">
                SIAT Compra-Venta
              </div>
            </div>
          )}
        </NavLink>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {showFull && (
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            Menú principal
          </p>
        )}
        <ul className="m-0 list-none space-y-1 p-0">
          {filteredItems.map((item) => {
            const Icon = item.icon;
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const isGroupActive = Boolean(
              item.children?.some((child) => location.pathname.startsWith(child.path)),
            );
            const isOpen = Boolean(openGroups[item.path]);

            if (hasChildren) {
              return (
                <li key={item.path}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(item.path)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                      isGroupActive
                        ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'
                        : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5',
                      !showFull && 'justify-center px-2',
                    )}
                    title={!showFull ? item.label : undefined}
                  >
                    {Icon && <Icon className="h-5 w-5 shrink-0" />}
                    {showFull && (
                      <>
                        <span className="flex-1 truncate text-left">{item.label}</span>
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 shrink-0 transition-transform duration-200',
                            isOpen && 'rotate-180',
                          )}
                        />
                      </>
                    )}
                  </button>

                  {showFull && isOpen && (
                    <ul className="mt-1 space-y-1 pl-9 pr-1">
                      {item.children?.map((child) => (
                        <li key={child.path}>
                          <NavLink
                            to={child.path}
                            onClick={closeMobileSidebar}
                            className={({ isActive }) =>
                              cn(
                                'block rounded-lg px-3 py-2 text-sm font-medium no-underline transition-colors',
                                isActive
                                  ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'
                                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-200',
                              )
                            }
                          >
                            {child.label}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            }

            return (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  onClick={closeMobileSidebar}
                  title={!showFull ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium no-underline transition-colors',
                      isActive
                        ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'
                        : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5',
                      !showFull && 'justify-center px-2',
                    )
                  }
                >
                  {Icon && <Icon className="h-5 w-5 shrink-0" />}
                  {showFull && <span className="truncate">{item.label}</span>}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-200 p-3 dark:border-gray-800">
        {showFull ? (
          <div className="rounded-xl bg-gray-50 px-3 py-2.5 dark:bg-white/[0.03]">
            <p className="truncate text-xs font-semibold text-gray-800 dark:text-gray-200">
              {user.username}
            </p>
            <p className="truncate text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">
              {user.roles.join(', ')}
            </p>
          </div>
        ) : (
          <div
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-xs font-bold uppercase text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"
            title={`${user.username} (${user.roles.join(', ')})`}
          >
            {user.username.slice(0, 2)}
          </div>
        )}
      </div>
    </aside>
  );
}

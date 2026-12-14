import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShoppingCart,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { useTheme } from '../context/ThemeContext';
import { Badge } from '../components/ui/Badge';

const routeTitles: Record<string, string> = {
  '/venta': 'Nueva Venta / Facturación',
  '/ventas': 'Historial de Ventas',
  '/nota-venta': 'Nueva Nota de Venta',
  '/notas-venta': 'Notas de Venta',
  '/inventario/productos': 'Productos',
  '/inventario/stock': 'Stock de Inventario',
  '/inventario/kardex': 'Kardex de Movimientos',
  '/inventario/ingresos': 'Ingresos de Inventario',
  '/inventario/salidas': 'Salidas de Inventario',
  '/inventario/almacenes': 'Almacenes',
  '/inventario/balance': 'Balance de Inventario',
  '/clientes': 'Gestión de Clientes',
  '/reportes/ventas': 'Reportes de Ventas',
  '/reportes/exportar': 'Exportar Reportes',
  '/eventos-significativos': 'Eventos Significativos SIAT',
  '/contingencias': 'Contingencias (CAFC)',
  '/siat': 'Módulo de Sincronización SIAT',
  '/admin/usuarios': 'Usuarios',
  '/admin/usuarios/nuevo': 'Nuevo Usuario',
  '/admin/roles': 'Roles y Permisos',
  '/admin/permisos': 'Permisos del Sistema',
  '/admin/config': 'Configuración del Sistema',
};

function resolveTitle(pathname: string): string {
  if (routeTitles[pathname]) return routeTitles[pathname];
  if (pathname.startsWith('/admin/usuarios/') && pathname.endsWith('/editar')) {
    return 'Editar Usuario';
  }
  return 'SFE Facturación — Compra Venta';
}

export function AppHeader() {
  const { user, logout, branchOffices, pointSales, branchOfficeId, pointSaleId } = useAuth();
  const { isExpanded, toggleSidebar, toggleMobileSidebar } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeBranch = branchOffices.find((b) => b.id === branchOfficeId);
  const activePoint = pointSales.find((p) => p.id === pointSaleId);
  const pageTitle = resolveTitle(location.pathname);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-gray-200 bg-white px-4 dark:border-gray-800 dark:bg-gray-900 lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        {/* Mobile toggle */}
        <button
          type="button"
          onClick={toggleMobileSidebar}
          aria-label="Abrir menú"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-gray-800 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Desktop toggle */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={isExpanded ? 'Contraer menú' : 'Expandir menú'}
          className="hidden h-10 w-10 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-gray-800 lg:flex"
        >
          {isExpanded ? (
            <PanelLeftClose className="h-5 w-5" />
          ) : (
            <PanelLeftOpen className="h-5 w-5" />
          )}
        </button>

        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold text-gray-900 dark:text-white sm:text-lg">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {activeBranch && (
          <div className="hidden md:flex items-center gap-1.5">
            <Badge
              variant="light"
              color="primary"
              size="sm"
              startIcon={<Building2 className="h-3.5 w-3.5" />}
            >
              {activeBranch.name}
              {activePoint ? ` · PV ${activePoint.pointSaleCode}` : ''}
            </Badge>
          </div>
        )}

        {/* Theme toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-label="Cambiar tema"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 transition hover:bg-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* User dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-2.5 rounded-full border border-gray-200 bg-white py-1.5 pl-2 pr-3 text-left transition hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:hover:bg-gray-800"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-xs font-bold uppercase text-white">
              {user?.username?.slice(0, 2) ?? <UserIcon className="h-4 w-4" />}
            </span>
            <span className="hidden text-sm font-medium text-gray-700 dark:text-gray-200 sm:block">
              {user?.username}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-gray-400 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
              <div className="border-b border-gray-100 pb-3 dark:border-gray-800">
                <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  {user?.username}
                </p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                  {user?.email || user?.roles.join(', ')}
                </p>
                {user?.roles && user.roles.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {user.roles.map((role) => (
                      <Badge key={role} variant="light" color="neutral" size="sm">
                        {role}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-2 space-y-1">
                <Link
                  to="/venta"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 no-underline hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
                >
                  <ShoppingCart className="h-4 w-4 text-gray-400" />
                  Nueva Venta
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  Cerrar sesión
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

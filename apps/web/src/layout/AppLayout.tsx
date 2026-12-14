import { Outlet } from 'react-router-dom';
import { SidebarProvider, useSidebar } from '../context/SidebarContext';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';
import { cn } from '../utils/cn';

function LayoutShell() {
  const { isExpanded, isHovered, isMobileOpen, closeMobileSidebar } = useSidebar();
  const isSidebarWide = isExpanded || isHovered;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] lg:flex">
      <AppSidebar />

      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-900/50 backdrop-blur-[1px] lg:hidden"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      <div
        className={cn(
          'flex min-h-screen min-w-0 flex-1 flex-col transition-all duration-300 ease-in-out',
          isSidebarWide ? 'lg:ml-[270px]' : 'lg:ml-[84px]',
        )}
      >
        <AppHeader />
        <main className="mx-auto w-full max-w-screen-2xl flex-1 p-4 md:p-6">
          <div className="app-main">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export function AppLayout() {
  return (
    <SidebarProvider>
      <LayoutShell />
    </SidebarProvider>
  );
}

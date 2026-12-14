import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface PaginationProps {
  /** Página actual (1-based). */
  page: number;
  pageSize: number;
  /** Total de registros que existen en el servidor. */
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  disabled?: boolean;
  className?: string;
}

type PageItem = number | 'ellipsis-left' | 'ellipsis-right';

function buildPageItems(current: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const items: PageItem[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);

  if (start > 2) items.push('ellipsis-left');
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < totalPages - 1) items.push('ellipsis-right');
  items.push(totalPages);

  return items;
}

const buttonBase =
  'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50';

const buttonIdle =
  'border-gray-300 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-white/[0.03]';

const buttonActive =
  'border-brand-500 bg-brand-500 text-white shadow-theme-xs hover:bg-brand-600';

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  disabled = false,
  className,
}: PaginationProps) {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const from = total === 0 ? 0 : (current - 1) * safePageSize + 1;
  const to = total === 0 ? 0 : Math.min(current * safePageSize, total);
  const pageItems = buildPageItems(current, totalPages);

  const goTo = (next: number) => {
    if (disabled) return;
    const clamped = Math.min(Math.max(1, next), totalPages);
    if (clamped !== current) onPageChange(clamped);
  };

  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-t border-gray-100 px-6 py-4 dark:border-gray-800',
        'sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
        <span>
          Mostrando <span className="font-semibold text-gray-700 dark:text-gray-200">{from}</span>–
          <span className="font-semibold text-gray-700 dark:text-gray-200">{to}</span> de{' '}
          <span className="font-semibold text-gray-700 dark:text-gray-200">{total}</span>
        </span>

        {onPageSizeChange && (
          <label className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider">Filas</span>
            <select
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-700 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              value={safePageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              disabled={disabled}
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <nav className="flex items-center gap-1" aria-label="Paginación">
        <button
          type="button"
          className={cn(buttonBase, buttonIdle)}
          onClick={() => goTo(current - 1)}
          disabled={disabled || current <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pageItems.map((item) =>
          typeof item === 'number' ? (
            <button
              key={item}
              type="button"
              className={cn(buttonBase, item === current ? buttonActive : buttonIdle)}
              onClick={() => goTo(item)}
              disabled={disabled}
              aria-current={item === current ? 'page' : undefined}
            >
              {item}
            </button>
          ) : (
            <span
              key={item}
              className="inline-flex h-9 min-w-9 items-center justify-center px-1 text-sm text-gray-400 dark:text-gray-500"
              aria-hidden="true"
            >
              …
            </span>
          ),
        )}

        <button
          type="button"
          className={cn(buttonBase, buttonIdle)}
          onClick={() => goTo(current + 1)}
          disabled={disabled || current >= totalPages}
          aria-label="Página siguiente"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
}

export default Pagination;

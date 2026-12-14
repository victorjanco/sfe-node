import { useCallback, useEffect, useRef, useState } from 'react';

export type QueryValue = string | number | boolean | undefined;

/** Filtros enviados al backend además de `page`/`pageSize`. */
export type TableFilters = Record<string, QueryValue>;

/** Contrato mínimo de respuesta paginada del backend. */
export interface PageResponse<T, M = unknown> {
  items: T[];
  total: number;
  page?: number;
  pageSize?: number;
  /** Agregados calculados sobre todo el filtro (no solo la página). */
  summary?: M;
}

interface UseServerTableOptions<T, F extends TableFilters, M = unknown> {
  /** Debe devolver `{ items, total }` para la página solicitada. */
  fetcher: (params: F & { page: number; pageSize: number }) => Promise<PageResponse<T, M>>;
  initialPageSize?: number;
  initialFilters?: F;
}

export interface UseServerTableResult<T, F extends TableFilters, M = unknown> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  filters: F;
  /** Último `summary` recibido, si el endpoint lo devuelve. */
  summary: M | undefined;
  loading: boolean;
  error: string | null;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  /** Cambia un filtro y vuelve a la página 1. */
  setFilter: <K extends keyof F>(key: K, value: F[K]) => void;
  /** Cambia varios filtros y vuelve a la página 1. */
  setFilters: (patch: Partial<F>) => void;
  /** Vuelve a pedir la página actual (mismos filtros). */
  reload: () => void;
  setError: (error: string | null) => void;
}

/**
 * Paginación en servidor con estado mínimo.
 *
 * Mantiene la tabla anterior mientras carga la siguiente página (`loading`),
 * cancela respuestas obsoletas y reinicia a la página 1 cuando cambian los filtros.
 */
export function useServerTable<T, F extends TableFilters = TableFilters, M = unknown>({
  fetcher,
  initialPageSize = 20,
  initialFilters,
}: UseServerTableOptions<T, F, M>): UseServerTableResult<T, F, M> {
  const [page, setPageState] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);
  const [filters, setFiltersState] = useState<F>(() => initialFilters ?? ({} as F));
  const [rows, setRows] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<M | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // El fetcher suele definirse inline; guardarlo en un ref evita refetch por render.
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const data = await fetcherRef.current({ ...filters, page, pageSize });
        if (cancelled) return;
        setRows(data.items ?? []);
        setTotal(data.total ?? 0);
        setSummary(data.summary);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Error al cargar los datos');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [page, pageSize, filters, reloadToken]);

  const setPage = useCallback((next: number) => {
    setPageState(Math.max(1, Math.floor(next)));
  }, []);

  const setPageSize = useCallback((next: number) => {
    setPageSizeState(Math.max(1, Math.floor(next)));
    setPageState(1);
  }, []);

  const setFilter = useCallback(<K extends keyof F>(key: K, value: F[K]) => {
    setFiltersState((prev) => ({ ...prev, [key]: value }));
    setPageState(1);
  }, []);

  const setFilters = useCallback((patch: Partial<F>) => {
    setFiltersState((prev) => ({ ...prev, ...patch }) as F);
    setPageState(1);
  }, []);

  const reload = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  return {
    rows,
    total,
    page,
    pageSize,
    filters,
    summary,
    loading,
    error,
    setPage,
    setPageSize,
    setFilter,
    setFilters,
    reload,
    setError,
  };
}

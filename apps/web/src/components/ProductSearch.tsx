import { useEffect, useRef, useState } from 'react';
import { apiGet } from '../api/client';
import { Product } from '../types';

interface Props {
  onSelect: (product: Product) => void;
  placeholder?: string;
}

export function ProductSearch({ onSelect, placeholder = 'Buscar producto por código o nombre' }: Props): JSX.Element {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => {
      apiGet<Product[]>('/product/autocomplete_product', { search: query.trim() })
        .then((data) => setResults(data))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent): void {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  function select(p: Product): void {
    onSelect(p);
    setOpen(false);
    setResults([]);
    setQuery('');
  }

  return (
    <div className="relative" ref={boxRef}>
      <input
        type="text"
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs transition placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-gray-500"
        value={query}
        placeholder={placeholder}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
      />
      {loading && (
        <div className="absolute left-3 top-full mt-1 text-xs text-gray-500 dark:text-gray-400">
          Buscando…
        </div>
      )}
      {open && results.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-theme-lg dark:border-gray-700 dark:bg-gray-900">
          {results.map((p) => (
            <li
              key={p.id}
              className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-gray-50 dark:hover:bg-white/5"
              onMouseDown={() => select(p)}
            >
              <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-600 dark:bg-white/10 dark:text-gray-300">
                {p.code}
              </span>
              <span className="min-w-0 flex-1 truncate text-gray-800 dark:text-gray-200">
                {p.tradename}
              </span>
              <span className="shrink-0 text-xs font-semibold text-gray-600 dark:text-gray-300">
                Bs {p.sellingPrice}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

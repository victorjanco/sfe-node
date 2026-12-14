import { useEffect, useRef, useState } from 'react';
import { Printer } from 'lucide-react';
import { Alert, Button, Modal } from './ui';

interface Props {
  id: number;
  kind?: 'factura' | 'nota';
  onClose: () => void;
}

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function PdfViewer({ id, kind = 'factura', onClose }: Props): JSX.Element {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [printType, setPrintType] = useState<'rollo' | 'carta'>('rollo');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      setUrl(null);
      try {
        const base = kind === 'nota' ? 'notas' : '';
        const res = await fetch(`/api/facturas/${base}/${id}/pdf?printType=${printType}`, {
          headers: getAuthHeaders(),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error((body?.message as string) ?? `Error ${res.status}`);
        }
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setUrl(objectUrl);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Error al cargar el PDF');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, kind, printType]);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${kind === 'nota' ? 'Nota de Venta' : 'Factura'} #${id}`}
      className="max-w-5xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            Formato:
            <select
              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              value={printType}
              onChange={(e) => setPrintType(e.target.value as 'rollo' | 'carta')}
            >
              <option value="rollo">Rollo (ticket)</option>
              <option value="carta">Carta (A4)</option>
            </select>
          </label>
          <Button
            variant="outline"
            size="sm"
            startIcon={<Printer className="h-4 w-4" />}
            onClick={() => iframeRef.current?.contentWindow?.print()}
            disabled={!url}
          >
            Imprimir
          </Button>
        </div>

        {loading && (
          <div className="py-16 text-center text-sm text-gray-500 dark:text-gray-400">
            Generando PDF…
          </div>
        )}
        {error && <Alert variant="error" message={error} />}
        {url && (
          <iframe
            ref={iframeRef}
            src={url}
            title="Vista previa"
            className="h-[70vh] w-full rounded-lg border border-gray-200 bg-white dark:border-gray-800"
          />
        )}
      </div>
    </Modal>
  );
}

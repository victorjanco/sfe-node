import { ReactNode, useState } from 'react';
import { Printer, RotateCcw } from 'lucide-react';
import { valorEnLetras } from '@sfe/core';
import { InvoiceResult } from '../types';
import { factor, formatDate, formatNumber } from '../utils/format';
import { PdfViewer } from './PdfViewer';
import { Badge, Button, ComponentCard } from './ui';

interface Props {
  result: InvoiceResult;
  onReset: () => void;
  onSuccess?: () => void;
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-gray-100 py-2.5 sm:flex-row sm:items-baseline sm:justify-between dark:border-gray-800">
      <span className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
        {label}
      </span>
      <span
        className={
          mono
            ? 'break-all font-mono text-xs text-gray-800 dark:text-gray-200'
            : 'text-sm font-semibold text-gray-900 dark:text-white'
        }
      >
        {value}
      </span>
    </div>
  );
}

export function SaleResult({ result, onReset, onSuccess }: Props): JSX.Element {
  const inv = result.invoice;
  const total = factor(inv.total);
  const literal = valorEnLetras(total, 'Bolivianos');
  const [showPdf, setShowPdf] = useState(false);

  return (
    <>
      <ComponentCard
        title="Factura registrada correctamente"
        description="El documento fue registrado y está listo para imprimirse."
        headerRight={
          <Badge color={inv.state === 'V' ? 'success' : 'warning'} size="md">
            {inv.state === 'V' ? 'VÁLIDA' : inv.state}
          </Badge>
        }
      >
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            <DetailRow label="Número de factura" value={inv.invoiceNumFormat} />
            <DetailRow label="Fecha de emisión" value={formatDate(inv.invoiceDate)} />
            <DetailRow label="NIT / CI cliente" value={inv.nitCustomer} />
            <DetailRow label="Razón social" value={inv.customerName} />
            <DetailRow label="Total" value={`Bs ${formatNumber(inv.total)}`} />
            <DetailRow label="IVA (13%)" value={`Bs ${formatNumber(inv.iva)}`} />
            <DetailRow label="Monto en letras" value={literal} />
            <DetailRow label="Leyenda" value={inv.legendDescription} />
          </div>

          <div>
            <h4 className="mb-1 text-sm font-semibold text-gray-800 dark:text-white/90">
              Datos técnicos
            </h4>
            <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              <DetailRow label="CUF" value={inv.cuf} mono />
              <DetailRow label="Código de control" value={inv.controlCode} mono />
              <DetailRow label="CUIS" value={inv.cuis} mono />
              <DetailRow label="CUFD" value={inv.cufd} mono />
              <DetailRow
                label="Emisión"
                value={
                  <Badge color={inv.emissionType === 2 ? 'warning' : 'info'} size="sm">
                    {inv.emissionType === 2
                      ? 'FUERA DE LÍNEA (evento significativo)'
                      : 'EN LÍNEA'}
                  </Badge>
                }
              />
              <DetailRow label="Código de recepción SIAT" value={inv.receptionCode || '—'} mono />
              <DetailRow label="XML" value={inv.urlXml} mono />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
            <Button variant="outline" startIcon={<RotateCcw className="h-4 w-4" />} onClick={() => { onReset(); onSuccess?.(); }}>
              Nueva venta
            </Button>
            <Button startIcon={<Printer className="h-4 w-4" />} onClick={() => setShowPdf(true)}>
              Imprimir factura
            </Button>
          </div>
        </div>
      </ComponentCard>

      {showPdf && <PdfViewer id={inv.id} kind="factura" onClose={() => setShowPdf(false)} />}
    </>
  );
}

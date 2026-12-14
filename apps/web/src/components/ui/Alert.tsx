import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '../../utils/cn';

type AlertVariant = 'success' | 'error' | 'warning' | 'info';

interface AlertProps {
  variant: AlertVariant;
  title?: string;
  message: string;
  onClose?: () => void;
  className?: string;
}

const alertStyles: Record<AlertVariant, { container: string; iconColor: string; Icon: typeof Info }> = {
  success: {
    container: 'border-emerald-500/60 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/15',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    Icon: CheckCircle2,
  },
  error: {
    container: 'border-red-500/60 bg-red-50 dark:border-red-500/30 dark:bg-red-500/15',
    iconColor: 'text-red-600 dark:text-red-400',
    Icon: AlertCircle,
  },
  warning: {
    container: 'border-amber-500/60 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/15',
    iconColor: 'text-amber-600 dark:text-amber-400',
    Icon: AlertTriangle,
  },
  info: {
    container: 'border-sky-500/60 bg-sky-50 dark:border-sky-500/30 dark:bg-sky-500/15',
    iconColor: 'text-sky-600 dark:text-sky-400',
    Icon: Info,
  },
};

export function Alert({ variant, title, message, onClose, className }: AlertProps) {
  const { container, iconColor, Icon } = alertStyles[variant];

  return (
    <div
      role="alert"
      className={cn('rounded-xl border p-4', container, className)}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', iconColor)} />
        <div className="flex-1 min-w-0">
          {title && (
            <h4 className="mb-1 text-sm font-semibold text-gray-800 dark:text-white/90">
              {title}
            </h4>
          )}
          <p className="text-sm text-gray-600 dark:text-gray-300">{message}</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar alerta"
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

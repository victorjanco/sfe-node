import { ReactNode } from 'react';
import { cn } from '../../utils/cn';

type BadgeVariant = 'light' | 'solid';
type BadgeSize = 'sm' | 'md';
type BadgeColor = 'primary' | 'success' | 'error' | 'warning' | 'info' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  color?: BadgeColor;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const variantColors: Record<BadgeVariant, Record<BadgeColor, string>> = {
  light: {
    primary: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
    success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    error: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400',
    warning: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
    info: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
    neutral: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300',
  },
  solid: {
    primary: 'bg-brand-500 text-white',
    success: 'bg-emerald-600 text-white',
    error: 'bg-red-600 text-white',
    warning: 'bg-amber-500 text-white',
    info: 'bg-sky-500 text-white',
    neutral: 'bg-gray-700 text-white dark:bg-white/20',
  },
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-0.5 text-sm',
};

export function Badge({
  variant = 'light',
  color = 'primary',
  size = 'sm',
  startIcon,
  endIcon,
  children,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center gap-1 rounded-full font-medium leading-tight',
        sizeClasses[size],
        variantColors[variant][color],
        className,
      )}
    >
      {startIcon && <span className="inline-flex items-center">{startIcon}</span>}
      {children}
      {endIcon && <span className="inline-flex items-center">{endIcon}</span>}
    </span>
  );
}

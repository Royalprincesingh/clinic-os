import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-tight transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-oxford-50 text-oxford-700 border border-oxford-100',
        primary: 'bg-primary text-white',
        secondary: 'bg-ice-200 text-secondary border border-oxford-100',
        success: 'bg-success-soft text-success border border-success-border',
        warning: 'bg-warning-soft text-warning border border-warning-border',
        danger: 'bg-danger-soft text-danger border border-danger-border',
        info: 'bg-info-soft text-info border border-info-border',
        muted: 'bg-slate-100 text-slate-600 border border-slate-200',
        outline: 'bg-white text-oxford-700 border border-border'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
  tone?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' | 'muted' | 'neutral' | 'outline';
}

export function Badge({ className, variant, tone, dot = false, children, ...props }: BadgeProps) {
  const effectiveVariant = variant || (tone === 'neutral' ? 'muted' : tone) || 'default';
  return (
    <span className={cn(badgeVariants({ variant: effectiveVariant as any }), className)} {...props}>
      {dot ? (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            variant === 'success'
              ? 'bg-emerald-500'
              : variant === 'warning'
                ? 'bg-amber-500'
                : variant === 'danger'
                  ? 'bg-red-500'
                  : variant === 'info' || variant === 'secondary'
                    ? 'bg-secondary'
                    : 'bg-primary'
          )}
        />
      ) : null}
      {children}
    </span>
  );
}

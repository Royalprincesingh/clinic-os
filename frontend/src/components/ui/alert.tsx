import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/cn';

const alertVariants = cva(
  'relative flex items-start gap-3 rounded-[12px] border px-4 py-3.5 text-[13px]',
  {
    variants: {
      variant: {
        info: 'border-info-border bg-info-soft text-oxford-800',
        success: 'border-success-border bg-success-soft text-emerald-950',
        warning: 'border-warning-border bg-warning-soft text-amber-950',
        danger: 'border-danger-border bg-danger-soft text-red-950'
      }
    },
    defaultVariants: {
      variant: 'info'
    }
  }
);

const iconMap = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle
} as const;

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  title?: string;
  onDismiss?: () => void;
}

export function Alert({
  className,
  variant = 'info',
  title,
  onDismiss,
  children,
  ...props
}: AlertProps) {
  const Icon = iconMap[variant ?? 'info'];

  return (
    <div role="alert" className={cn(alertVariants({ variant }), className)} {...props}>
      <Icon
        className={cn(
          'mt-0.5 h-4 w-4 shrink-0',
          variant === 'success'
            ? 'text-success'
            : variant === 'warning'
              ? 'text-warning'
              : variant === 'danger'
                ? 'text-danger'
                : 'text-secondary'
        )}
      />
      <div className="flex-1 space-y-0.5">
        {title ? <AlertTitle>{title}</AlertTitle> : null}
        <AlertDescription>{children}</AlertDescription>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="rounded-md p-1 opacity-70 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

export function AlertTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h5 className={cn('font-heading text-xs font-semibold', className)} {...props} />;
}

export function AlertDescription({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('text-xs leading-relaxed opacity-90', className)} {...props} />;
}

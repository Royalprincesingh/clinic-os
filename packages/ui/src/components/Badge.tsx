import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@clinic-os/utilities';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold',
  {
    variants: {
      tone: {
        neutral: 'bg-ice-200 text-oxford-600',
        info: 'bg-blue-50 text-blue-700',
        success: 'bg-emerald-50 text-emerald-700',
        warning: 'bg-amber-50 text-amber-700',
        danger: 'bg-red-50 text-red-700'
      }
    },
    defaultVariants: {
      tone: 'neutral'
    }
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

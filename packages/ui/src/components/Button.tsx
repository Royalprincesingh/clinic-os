import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@clinic-os/utilities';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-[9px] text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-oxford-400 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-oxford-600 text-white hover:bg-oxford-700',
        secondary: 'border border-border bg-white text-slate-600 hover:bg-ice-50',
        ghost: 'text-slate-600 hover:bg-ice-300 hover:text-oxford-600',
        danger: 'bg-danger text-white hover:bg-red-700'
      },
      size: {
        sm: 'h-8 px-3',
        md: 'h-9 px-3.5',
        lg: 'h-10 px-4'
      }
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md'
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

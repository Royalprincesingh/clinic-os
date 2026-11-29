import * as React from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      containerClassName,
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      id,
      required,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className={cn('w-full space-y-1.5', containerClassName)}>
        {label ? (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-oxford-800"
          >
            {label}
            {required ? <span className="ml-0.5 text-danger">*</span> : null}
          </label>
        ) : null}

        <div className="relative flex items-center">
          {leftIcon ? (
            <span className="pointer-events-none absolute left-3 flex items-center text-ink-subtle">
              {leftIcon}
            </span>
          ) : null}

          <input
            ref={ref}
            id={inputId}
            required={required}
            aria-invalid={Boolean(error)}
            className={cn(
              'flex h-10 w-full rounded-[10px] border bg-white px-3.5 py-2 text-[13px] text-oxford-800 placeholder:text-ink-subtle transition-all',
              'focus:outline-none focus:border-secondary focus:shadow-focus',
              'disabled:cursor-not-allowed disabled:bg-ice-100 disabled:text-ink-muted',
              error
                ? 'border-danger focus:border-danger focus:ring-2 focus:ring-danger/15'
                : 'border-border hover:border-oxford-200',
              leftIcon ? 'pl-9' : '',
              rightIcon ? 'pr-9' : '',
              className
            )}
            {...props}
          />

          {rightIcon ? (
            <span className="absolute right-3 flex items-center text-ink-muted">
              {rightIcon}
            </span>
          ) : null}
        </div>

        {error ? (
          <p className="text-xs font-medium text-danger" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p className="text-xs text-ink-muted">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';

import * as React from 'react';
import { cn } from '@/lib/cn';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  containerClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      className,
      containerClassName,
      label,
      error,
      helperText,
      id,
      required,
      rows = 3,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const textareaId = id ?? generatedId;

    return (
      <div className={cn('w-full space-y-1.5', containerClassName)}>
        {label ? (
          <label
            htmlFor={textareaId}
            className="block text-xs font-semibold text-oxford-800"
          >
            {label}
            {required ? <span className="ml-0.5 text-danger">*</span> : null}
          </label>
        ) : null}

        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          required={required}
          aria-invalid={Boolean(error)}
          className={cn(
            'flex min-h-[84px] w-full rounded-[10px] border bg-white px-3.5 py-2.5 text-[13px] text-oxford-800 placeholder:text-ink-subtle transition-all',
            'focus:outline-none focus:border-secondary focus:shadow-focus',
            'disabled:cursor-not-allowed disabled:bg-ice-100 disabled:text-ink-muted',
            error
              ? 'border-danger focus:border-danger'
              : 'border-border hover:border-oxford-200',
            className
          )}
          {...props}
        />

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

Textarea.displayName = 'Textarea';

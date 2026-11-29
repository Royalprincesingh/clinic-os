import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  placeholder?: string;
  options?: SelectOption[];
  containerClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      containerClassName,
      label,
      error,
      helperText,
      placeholder,
      options,
      children,
      id,
      required,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const selectId = id ?? generatedId;

    return (
      <div className={cn('w-full space-y-1.5', containerClassName)}>
        {label ? (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold text-oxford-800"
          >
            {label}
            {required ? <span className="ml-0.5 text-danger">*</span> : null}
          </label>
        ) : null}

        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            required={required}
            aria-invalid={Boolean(error)}
            className={cn(
              'flex h-10 w-full appearance-none rounded-[10px] border bg-white pl-3.5 pr-9 py-2 text-[13px] text-oxford-800 transition-all',
              'focus:outline-none focus:border-secondary focus:shadow-focus',
              'disabled:cursor-not-allowed disabled:bg-ice-100 disabled:text-ink-muted',
              error
                ? 'border-danger focus:border-danger'
                : 'border-border hover:border-oxford-200',
              className
            )}
            {...props}
          >
            {placeholder ? (
              <option value="" disabled={required}>
                {placeholder}
              </option>
            ) : null}
            {options
              ? options.map((opt) => (
                  <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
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

Select.displayName = 'Select';

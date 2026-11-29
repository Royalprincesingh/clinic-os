import * as React from 'react';
import { cn } from '@/lib/cn';

interface TabsContextValue {
  value: string;
  onChange: (value: string) => void;
  variant: 'pill' | 'underline';
}

const TabsContext = React.createContext<TabsContextValue | null>(null);

export interface TabsProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: 'pill' | 'underline';
  className?: string;
  children: React.ReactNode;
}

export function Tabs({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  variant = 'pill',
  className,
  children
}: TabsProps) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue);
  const value = controlledValue ?? uncontrolled;

  const onChange = React.useCallback(
    (next: string) => {
      if (controlledValue === undefined) setUncontrolled(next);
      onValueChange?.(next);
    },
    [controlledValue, onValueChange]
  );

  return (
    <TabsContext.Provider value={{ value, onChange, variant }}>
      <div className={cn('w-full', className)}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({ className, children }: React.HTMLAttributes<HTMLDivElement>) {
  const ctx = React.useContext(TabsContext);
  const isUnderline = ctx?.variant === 'underline';

  return (
    <div
      role="tablist"
      className={cn(
        isUnderline
          ? 'flex items-center gap-1 border-b border-border overflow-x-auto'
          : 'inline-flex flex-wrap items-center gap-1 rounded-[11px] border border-border bg-ice-100 p-1',
        className
      )}
    >
      {children}
    </div>
  );
}

export interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
}

export function TabsTrigger({ value, className, children, ...props }: TabsTriggerProps) {
  const ctx = React.useContext(TabsContext);
  const active = ctx?.value === value;
  const isUnderline = ctx?.variant === 'underline';

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={() => ctx?.onChange(value)}
      className={cn(
        'inline-flex items-center gap-2 whitespace-nowrap text-[13px] font-semibold transition-all',
        isUnderline
          ? cn(
              'border-b-2 px-3.5 py-2.5',
              active
                ? 'border-primary text-primary'
                : 'border-transparent text-ink-muted hover:text-oxford-800'
            )
          : cn(
              'rounded-[8px] px-3.5 py-1.5',
              active
                ? 'bg-white text-primary shadow-sm'
                : 'text-ink-muted hover:text-oxford-800'
            ),
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function TabsContent({
  value,
  className,
  children
}: {
  value: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = React.useContext(TabsContext);
  if (ctx?.value !== value) return null;

  return (
    <div role="tabpanel" className={cn('mt-4', className)}>
      {children}
    </div>
  );
}

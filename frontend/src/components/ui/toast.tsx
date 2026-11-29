import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { create } from 'zustand';
import { cn } from '@/lib/cn';

export type ToastVariant = 'default' | 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  durationMs: number;
}

interface ToastStore {
  toasts: ToastItem[];
  push: (toast: Omit<ToastItem, 'id' | 'durationMs'> & { durationMs?: number }) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (input) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const durationMs = input.durationMs ?? 4000;
    const item: ToastItem = {
      id,
      title: input.title,
      description: input.description,
      variant: input.variant,
      durationMs
    };
    set((state) => ({ toasts: [...state.toasts.slice(-4), item] }));

    if (durationMs > 0 && typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
      }, durationMs);
    }

    return id;
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  clear: () => set({ toasts: [] })
}));

export const toast = {
  show(title: string, description?: string, variant: ToastVariant = 'default', durationMs = 4000) {
    return useToastStore.getState().push({ title, description, variant, durationMs });
  },
  success(title: string, description?: string) {
    return useToastStore.getState().push({ title, description, variant: 'success' });
  },
  error(title: string, description?: string) {
    return useToastStore.getState().push({ title, description, variant: 'error', durationMs: 5500 });
  },
  warning(title: string, description?: string) {
    return useToastStore.getState().push({ title, description, variant: 'warning' });
  },
  info(title: string, description?: string) {
    return useToastStore.getState().push({ title, description, variant: 'info' });
  },
  dismiss(id: string) {
    useToastStore.getState().dismiss(id);
  }
};

const variantStyles: Record<ToastVariant, string> = {
  default: 'border-oxford-700 bg-oxford-800 text-white',
  success: 'border-success-border bg-white text-oxford-900',
  error: 'border-danger-border bg-white text-oxford-900',
  warning: 'border-warning-border bg-white text-oxford-900',
  info: 'border-info-border bg-white text-oxford-900'
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((item) => {
          const isDark = item.variant === 'default';
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-[12px] border p-3.5 shadow-dropdown',
                variantStyles[item.variant]
              )}
            >
              <span className="mt-0.5 shrink-0">
                {item.variant === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                ) : item.variant === 'error' ? (
                  <AlertCircle className="h-4 w-4 text-danger" />
                ) : item.variant === 'warning' ? (
                  <AlertTriangle className="h-4 w-4 text-warning" />
                ) : (
                  <Info className={cn('h-4 w-4', isDark ? 'text-oxford-200' : 'text-secondary')} />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold leading-snug">{item.title}</p>
                {item.description ? (
                  <p
                    className={cn(
                      'mt-0.5 text-xs leading-relaxed',
                      isDark ? 'text-oxford-100' : 'text-ink-muted'
                    )}
                  >
                    {item.description}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Close notification"
                className={cn(
                  'rounded-md p-1 transition-colors',
                  isDark
                    ? 'text-oxford-200 hover:bg-white/10 hover:text-white'
                    : 'text-ink-subtle hover:bg-ice-100 hover:text-oxford-800'
                )}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

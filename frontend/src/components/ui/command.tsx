import * as React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  CalendarPlus,
  CreditCard,
  LayoutDashboard,
  Pill,
  Receipt,
  Search,
  Settings,
  Stethoscope,
  UserPlus,
  Users
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/cn';

export interface CommandItem {
  id: string;
  label: string;
  description?: string;
  group: string;
  keywords?: string[];
  icon?: React.ReactNode;
  shortcut?: string;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  extraItems?: CommandItem[];
}

export function CommandPalette({ open, onOpenChange, extraItems = [] }: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = React.useState('');
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const defaultItems = React.useMemo<CommandItem[]>(
    () => [
      {
        id: 'nav-dashboard',
        label: 'Dashboard',
        description: 'Clinic overview & live operations',
        group: 'Navigation',
        icon: <LayoutDashboard className="h-4 w-4" />,
        onSelect: () => navigate('/')
      },
      {
        id: 'nav-patients',
        label: 'Patients Directory',
        description: 'Search registered patients & UHIDs',
        group: 'Navigation',
        icon: <Users className="h-4 w-4" />,
        onSelect: () => navigate('/patients')
      },
      {
        id: 'nav-appointments',
        label: 'Appointments',
        description: 'Calendar & scheduled visits',
        group: 'Navigation',
        icon: <CalendarPlus className="h-4 w-4" />,
        onSelect: () => navigate('/appointments')
      },
      {
        id: 'nav-opd',
        label: 'Live OPD Queue',
        description: 'Manage tokens & waiting room',
        group: 'Navigation',
        icon: <Activity className="h-4 w-4" />,
        onSelect: () => navigate('/opd')
      },
      {
        id: 'nav-consultation',
        label: 'Doctor Consultation',
        description: 'Clinical notes & prescriptions',
        group: 'Navigation',
        icon: <Stethoscope className="h-4 w-4" />,
        onSelect: () => navigate('/consultations')
      },
      {
        id: 'nav-pharmacy-pos',
        label: 'Pharmacy POS',
        description: 'Dispense medicines & counter sales',
        group: 'Navigation',
        icon: <Pill className="h-4 w-4" />,
        onSelect: () => navigate('/pharmacy/pos')
      },
      {
        id: 'nav-billing',
        label: 'Billing & Invoices',
        description: 'Invoices, collections & dues',
        group: 'Navigation',
        icon: <Receipt className="h-4 w-4" />,
        onSelect: () => navigate('/billing')
      },
      {
        id: 'nav-settings',
        label: 'Clinic Settings',
        description: 'Configure clinic preferences',
        group: 'Navigation',
        icon: <Settings className="h-4 w-4" />,
        onSelect: () => navigate('/settings')
      },
      {
        id: 'act-new-patient',
        label: 'Register New Patient',
        description: 'Create patient record & generate UHID',
        group: 'Quick Actions',
        keywords: ['create patient', 'add patient'],
        icon: <UserPlus className="h-4 w-4" />,
        onSelect: () => navigate('/patients/new')
      },
      {
        id: 'act-new-appointment',
        label: 'Book Appointment',
        description: 'Schedule a doctor slot',
        group: 'Quick Actions',
        icon: <CalendarPlus className="h-4 w-4" />,
        onSelect: () => navigate('/appointments/new')
      },
      {
        id: 'act-new-invoice',
        label: 'Create Invoice',
        description: 'Generate OPD or service invoice',
        group: 'Quick Actions',
        icon: <CreditCard className="h-4 w-4" />,
        onSelect: () => navigate('/billing/new')
      }
    ],
    [navigate]
  );

  const allItems = React.useMemo(
    () => [...extraItems, ...defaultItems],
    [extraItems, defaultItems]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.keywords?.some((kw) => kw.toLowerCase().includes(q))
    );
  }, [allItems, query]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, CommandItem[]>();
    for (const item of filtered) {
      const existing = map.get(item.group) ?? [];
      existing.push(item);
      map.set(item.group, existing);
    }
    return Array.from(map.entries());
  }, [filtered]);

  React.useEffect(() => {
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [open, onOpenChange]);

  React.useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelect = (item: CommandItem) => {
    onOpenChange(false);
    item.onSelect();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      onOpenChange(false);
      return;
    }
    if (filtered.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((idx) => (idx + 1) % filtered.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((idx) => (idx - 1 + filtered.length) % filtered.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = filtered[activeIndex];
      if (target) handleSelect(target);
    }
  };

  if (typeof document === 'undefined') return null;

  let runningIndex = -1;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 bg-oxford-900/40 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.15 }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-[14px] border border-border bg-white shadow-dropdown"
          >
            <div className="flex items-center gap-2.5 border-b border-border-subtle px-4 py-3">
              <Search className="h-4 w-4 text-ink-subtle" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search pages, actions, patients, or workflows..."
                className="flex-1 bg-transparent text-[13px] text-oxford-800 placeholder:text-ink-subtle focus:outline-none"
              />
              <kbd className="rounded-md border border-border bg-ice-100 px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                ESC
              </kbd>
            </div>

            <div className="max-h-[380px] overflow-y-auto p-2 clinic-scrollbar">
              {grouped.length === 0 ? (
                <div className="py-10 text-center text-xs text-ink-muted">
                  No matching commands found for “{query}”
                </div>
              ) : (
                grouped.map(([groupName, items]) => (
                  <div key={groupName} className="mb-2 last:mb-0">
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-subtle">
                      {groupName}
                    </div>
                    {items.map((item) => {
                      runningIndex += 1;
                      const currentIdx = runningIndex;
                      const isActive = currentIdx === activeIndex;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(currentIdx)}
                          onClick={() => handleSelect(item)}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-[9px] px-3 py-2 text-left transition-colors',
                            isActive ? 'bg-accent text-primary' : 'text-oxford-800 hover:bg-ice-50'
                          )}
                        >
                          <span
                            className={cn(
                              'flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]',
                              isActive ? 'bg-primary text-white' : 'bg-ice-100 text-secondary'
                            )}
                          >
                            {item.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold">{item.label}</p>
                            {item.description ? (
                              <p className="truncate text-[11px] text-ink-muted">{item.description}</p>
                            ) : null}
                          </div>
                          {item.shortcut ? (
                            <kbd className="rounded border border-border bg-white px-1.5 py-0.5 text-[10px] text-ink-muted">
                              {item.shortcut}
                            </kbd>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}

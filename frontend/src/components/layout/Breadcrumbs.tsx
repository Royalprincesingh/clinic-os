import { ChevronRight, Home } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/cn';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

const SEGMENT_LABELS: Record<string, string> = {
  patients: 'Patients',
  appointments: 'Appointments',
  opd: 'OPD Queue',
  consultations: 'Consultation',
  prescriptions: 'Prescriptions',
  'follow-ups': 'Follow-ups',
  services: 'Services',
  pharmacy: 'Pharmacy',
  medicines: 'Medicine Master',
  pos: 'Point of Sale',
  inventory: 'Inventory',
  purchases: 'Purchases',
  suppliers: 'Suppliers',
  sales: 'Sales History',
  returns: 'Returns',
  transfers: 'Stock Transfers',
  adjustments: 'Adjustments',
  expiry: 'Expiry Tracker',
  billing: 'Billing',
  finance: 'Finance',
  payments: 'Payments',
  dues: 'Pending Dues',
  refunds: 'Refunds',
  expenses: 'Expenses',
  cashbook: 'Cashbook',
  accounts: 'Accounts',
  'day-closing': 'Day Closing',
  hr: 'HR',
  doctors: 'Doctors',
  employees: 'Employees',
  attendance: 'Attendance',
  shifts: 'Shifts',
  leaves: 'Leaves',
  payroll: 'Payroll',
  'doctor-settlement': 'Doctor Settlement',
  admin: 'Administration',
  reports: 'Reports',
  notifications: 'Notifications',
  branches: 'Branches',
  users: 'Users & Permissions',
  'audit-logs': 'Audit Logs',
  support: 'Support',
  settings: 'Settings',
  new: 'New',
  edit: 'Edit'
};

export function Breadcrumbs({
  items,
  className
}: {
  items?: BreadcrumbItem[];
  className?: string;
}) {
  const location = useLocation();

  const computedItems: BreadcrumbItem[] = items
    ? items
    : (() => {
        const segments = location.pathname.split('/').filter(Boolean);
        return segments.map((segment, index) => {
          const path = `/${segments.slice(0, index + 1).join('/')}`;
          const isId = /^[a-f0-9]{24}$/i.test(segment) || /^[0-9a-f-]{12,}$/i.test(segment);
          const label = isId
            ? 'Details'
            : SEGMENT_LABELS[segment] ??
              segment.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
          return {
            label,
            to: index < segments.length - 1 ? path : undefined
          };
        });
      })();

  if (computedItems.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={cn('flex items-center gap-1.5 text-xs', className)}>
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-ink-muted transition-colors hover:text-primary"
      >
        <Home className="h-3.5 w-3.5" />
        <span className="sr-only sm:not-sr-only">Dashboard</span>
      </Link>

      {computedItems.map((item, idx) => {
        const isLast = idx === computedItems.length - 1;
        return (
          <div key={`${item.label}-${idx}`} className="flex items-center gap-1.5 min-w-0">
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-subtle" />
            {item.to && !isLast ? (
              <Link
                to={item.to}
                className="truncate font-medium text-ink-muted transition-colors hover:text-primary"
              >
                {item.label}
              </Link>
            ) : (
              <span className="truncate font-semibold text-oxford-800">{item.label}</span>
            )}
          </div>
        );
      })}
    </nav>
  );
}

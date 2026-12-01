import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeftRight,
  BadgeIndianRupee,
  BarChart3,
  BellRing,
  BookOpenCheck,
  Building2,
  CalendarClock,
  CalendarDays,
  FileText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  CreditCard,
  FileCheck2,
  FileClock,
  FileSpreadsheet,
  HeartPulse,
  HelpCircle,
  IndianRupee,
  Landmark,
  LayoutDashboard,
  Layers,
  ListChecks,
  Package,
  Pill,
  Plus,
  Receipt,
  Repeat,
  RotateCcw,
  Scale,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Stethoscope,
  Truck,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  X
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { PERMISSIONS, type Permission } from '@clinic-os/permissions';
import { cn } from '@/lib/cn';
import { useAuth } from '@/hooks/useAuth';
import { useClinicStore } from '@/stores/clinicStore';
import { useUiStore } from '@/stores/uiStore';

export interface NavItemConfig {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  permissions?: readonly Permission[];
  end?: boolean;
}

export interface NavGroupConfig {
  key: string;
  label: string;
  items: NavItemConfig[];
}

export const SIDEBAR_NAV_GROUPS: NavGroupConfig[] = [
  {
    key: 'overview',
    label: 'Overview',
    items: [
      {
        label: 'Dashboard',
        to: '/clinic/dashboard',
        icon: LayoutDashboard,
        end: true,
        permissions: [PERMISSIONS.DASHBOARD_VIEW]
      }
    ]
  },
  {
    key: 'billing',
    label: 'Billing',
    items: [
      {
        label: 'Create Bill',
        to: '/clinic/billing/invoice/new',
        icon: Plus,
        permissions: [PERMISSIONS.BILLING_READ,PERMISSIONS.BILLING_WRITE]
      },
      {
        label: 'All Bills',
        to: '/clinic/billing',
        end: true,
        icon: FileText,
        permissions: [PERMISSIONS.BILLING_READ]
      },
      {
        label: 'Payments',
        to: '/clinic/billing/payments',
        icon: CreditCard,
        permissions: [PERMISSIONS.BILLING_READ]
      },
      {
        label: 'Pending Dues',
        to: '/clinic/billing/pending-dues',
        icon: Clock,
        permissions: [PERMISSIONS.BILLING_READ]
      },
      {
        label: 'Refunds',
        to: '/clinic/billing/refunds',
        icon: RotateCcw,
        permissions: [PERMISSIONS.BILLING_READ]
      }
    ]
  },
  {
    key: 'master_data',
    label: 'Master Data',
    items: [
      {
        label: 'Patients',
        to: '/clinic/patients',
        icon: Users,
        permissions: [PERMISSIONS.PATIENTS_READ]
      },
      {
        label: 'Doctors',
        to: '/clinic/doctors',
        icon: Stethoscope,
        permissions: [PERMISSIONS.DOCTORS_READ]
      },
      {
        label: 'Services',
        to: '/clinic/services',
        icon: Activity,
        permissions: [PERMISSIONS.SERVICES_READ]
      },
      {
        label: 'Medicines',
        to: '/clinic/pharmacy/medicines',
        icon: Pill,
        permissions: [PERMISSIONS.PHARMACY_READ]
      }
    ]
  },
  {
    key: 'management',
    label: 'Management',
    items: [
      {
        label: 'Expenses',
        to: '/clinic/expenses',
        icon: Receipt,
        permissions: [PERMISSIONS.EXPENSES_READ]
      },
      {label:'Subscription & Support',to:'/clinic/support',icon:HelpCircle},
      {label:'Accounting',to:'/clinic/accounts',icon:Landmark,permissions:[PERMISSIONS.FINANCE_READ]},
      {
        label: 'Reports',
        to: '/clinic/reports',
        icon: BarChart3,
        permissions: [PERMISSIONS.REPORTS_VIEW]
      },
      {
        label: 'Users & Permissions',
        to: '/clinic/users',
        icon: UserCog,
        permissions: [PERMISSIONS.USERS_READ]
      },
      {
        label: 'Settings',
        to: '/clinic/settings',
        icon: Settings,
        permissions: [PERMISSIONS.SETTINGS_MANAGE]
      }
    ]
  }
];

function SidebarNavContent({
  collapsed,
  onNavigate
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { user } = useAuth();
  const location = useLocation();

  const visibleGroups = SIDEBAR_NAV_GROUPS.map((group) => {
    const items = group.items.filter((item) => {
      if (!item.permissions || item.permissions.length === 0) return true;
      if (!user) return false;
      if (user.role === 'clinic_owner') return true;
      return item.permissions.every((p) => (user.permissions ?? []).includes(p));
    });
    return { ...group, items };
  }).filter((group) => group.items.length > 0);

  return (
    <nav className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn("py-4 space-y-2",collapsed?"px-2":"px-3")}>
          {visibleGroups.map((group) => (
            <div key={group.key}>
              {!collapsed&&<h3 className="px-3 pt-3 pb-1.5 text-[10px] font-semibold text-ink-muted uppercase tracking-wider">{group.label}</h3>}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const hasAccess =
                    !item.permissions || item.permissions.length === 0
                      ? true
                      : !user
                        ? false
                        : user.role === 'clinic_owner'
                          ? true
                          : item.permissions.every((p) =>
                              (user.permissions ?? []).includes(p)
                            );
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      title={item.label}
                      aria-label={item.label}
                      className={({ isActive: active }) =>
                        cn(
                          'flex items-center gap-3 py-2.5 text-sm text-ink rounded-lg transition-colors',collapsed?'justify-center px-2':'px-3',
                          !hasAccess && 'text-ink-muted/40',
                          hasAccess &&
                            (active
                              ? 'bg-[#233876] text-white font-medium shadow-sm'
                              : 'text-ink hover:bg-ice-100 hover:text-ink')
                        )
                      }
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {!collapsed&&item.label}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, mobileDrawerOpen, setMobileDrawerOpen } =
    useUiStore();
  const { clinicName } = useClinicStore();

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className={cn("hidden xl:flex sticky top-0 h-dvh shrink-0 flex-col border-r border-border-subtle bg-white no-print z-20 transition-[width]",sidebarCollapsed?"w-[76px]":"w-64")}>
        <div className={cn("flex h-16 items-center justify-between border-b border-border-subtle",sidebarCollapsed?"px-2":"px-4")}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary text-white">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div className={cn("min-w-0",sidebarCollapsed&&"hidden")}>
              <p className="truncate font-heading text-sm font-bold text-oxford-900">Clinic OS</p>
              <p className="truncate text-[11px] text-ink-muted">{clinicName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed?"Expand sidebar":"Collapse sidebar"}
            className="rounded-[8px] p-1.5 text-ink-muted transition-colors hover:bg-ice-100 hover:text-oxford-800"
          >
            {sidebarCollapsed?<ChevronRight className="h-4 w-4"/>:<ChevronLeft className="h-4 w-4"/>}
          </button>
        </div>

        <SidebarNavContent collapsed={sidebarCollapsed} />

        {sidebarCollapsed ? (
          <div className="border-t border-border-subtle p-3 flex justify-center">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Expand sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-ice-50 text-ink-secondary hover:bg-accent hover:text-primary"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="border-t border-border-subtle px-4 py-3 text-[11px] text-ink-muted">
            <div className="flex items-center justify-between">
              <span className="font-medium text-oxford-800 truncate">{clinicName}</span>
            </div>
            <p className="mt-0.5 text-[10px] text-ink-subtle">Clinic & Pharmacy Billing v1.0</p>
            <p className="mt-1 text-[9px] text-ink-subtle leading-tight">
              Powered by Bharat Expert Gen Technologies Pvt. Ltd.
            </p>
          </div>
        )}
      </aside>

      {/* Mobile & Tablet Slide-over Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen ? (
          <div className="fixed inset-0 z-50 xl:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-oxford-900/45 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative z-10 flex h-full w-[264px] max-w-[85vw] flex-col bg-white shadow-dropdown"
            >
              <div className="flex h-16 items-center justify-between border-b border-border-subtle px-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary text-white">
                    <HeartPulse className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-heading text-sm font-bold text-oxford-900">Clinic OS</p>
                    <p className="truncate text-[11px] text-ink-muted">{clinicName}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-[8px] p-1.5 text-ink-muted hover:bg-ice-100 hover:text-oxford-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <SidebarNavContent collapsed={false} onNavigate={() => setMobileDrawerOpen(false)} />
              <div className="border-t border-border-subtle px-4 py-2.5 text-[10px] text-ink-subtle">
                Powered by Bharat Expert Gen Technologies Pvt. Ltd.
              </div>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

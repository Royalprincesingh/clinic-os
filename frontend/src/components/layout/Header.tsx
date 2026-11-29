import * as React from 'react';
import dayjs from 'dayjs';
import {
  Activity,
  Bell,
  Building2,
  CalendarPlus,
  Check,
  ChevronDown,
  LogOut,
  Menu,
  Pill,
  Plus,
  Receipt,
  Search,
  Settings,
  User,
  UserPlus,
  Wallet
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiGet, apiPatch } from '@/lib/api';
import { formatDateTime } from '@/lib/formatters';
import { useAuth } from '@/hooks/useAuth';
import { type BranchOption, useClinicStore } from '@/stores/clinicStore';
import { useUiStore } from '@/stores/uiStore';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/toast';

interface NotificationRecord {
  _id: string;
  title?: string;
  message: string;
  isRead?: boolean;
  readAt?: string;
  createdAt?: string;
}

export function Header() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const toggleMobileDrawer = useUiStore((s) => s.toggleMobileDrawer);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  const clinicName = useClinicStore((s) => s.clinicName);
  const branches = useClinicStore((s) => s.branches);
  const activeBranchId = useClinicStore((s) => s.activeBranchId);
  const setBranches = useClinicStore((s) => s.setBranches);
  const setActiveBranch = useClinicStore((s) => s.setActiveBranch);

  const { data: fetchedBranches } = useQuery({
    queryKey: ['header-branches'],
    queryFn: async () => {
      const res = await apiGet<BranchOption[]>('/branches');
      return Array.isArray(res) ? res : [];
    },
    staleTime: 5 * 60 * 1000,
    retry: 1
  });

  React.useEffect(() => {
    if (fetchedBranches && fetchedBranches.length > 0) {
      setBranches(fetchedBranches);
    }
  }, [fetchedBranches, setBranches]);

  const { data: notifications = [], refetch: refetchNotifications } = useQuery({
    queryKey: ['header-notifications', activeBranchId],
    queryFn: async () => {
      const res = await apiGet<NotificationRecord[]>('/notifications');
      return Array.isArray(res) ? res : [];
    },
    staleTime: 60 * 1000,
    retry: 0
  });

  const unreadCount = React.useMemo(
    () => notifications.filter((n) => !n.isRead && !n.readAt).length,
    [notifications]
  );

  const activeBranch = React.useMemo(
    () => branches.find((b) => b._id === activeBranchId || b.branchId === activeBranchId) ?? branches[0],
    [branches, activeBranchId]
  );

  const todayLabel = React.useMemo(() => dayjs().format('ddd, DD MMM YYYY'), []);

  const handleMarkRead = async (id: string) => {
    try {
      await apiPatch(`/notifications/${id}/read`, {});
      await refetchNotifications();
    } catch {
      // Silently ignore when backend notification record is already read or unavailable
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out', 'Your clinic session has been securely closed.');
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-white/95 px-4 backdrop-blur-sm sm:px-6 no-print">
      {/* Left: Mobile Drawer Button + Clinic / Branch Selector */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={toggleMobileDrawer}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-white text-oxford-800 hover:bg-ice-50 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="hidden sm:flex items-center gap-2 min-w-0">
          <span className="truncate font-heading text-sm font-bold text-oxford-900">
            {clinicName}
          </span>
          <span className="text-border">/</span>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="inline-flex h-9 max-w-[200px] items-center gap-2 rounded-[10px] border border-border bg-ice-50 px-3 text-xs font-semibold text-oxford-800 transition-colors hover:border-oxford-200 hover:bg-accent/60"
              >
                <Building2 className="h-3.5 w-3.5 shrink-0 text-secondary" />
                <span className="truncate">{activeBranch?.name ?? 'Main Branch'}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="left" className="w-60">
              <DropdownMenuLabel>Switch Active Branch</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {branches.map((branch) => {
                const isSelected = branch._id === activeBranch?._id;
                return (
                  <DropdownMenuItem
                    key={branch._id}
                    onClick={() => {
                      setActiveBranch(branch._id);
                      toast.info('Branch switched', `Active context: ${branch.name}`);
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-oxford-800">{branch.name}</p>
                        {branch.city ? (
                          <p className="truncate text-[11px] text-ink-muted">{branch.city}</p>
                        ) : null}
                      </div>
                      {isSelected ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
                    </div>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
      </div>

      {/* Center: Global Search (Cmd+K) */}
      <div className="hidden md:flex flex-1 max-w-md justify-center">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex h-9 w-full items-center justify-between gap-3 rounded-[10px] border border-border bg-ice-50 px-3.5 text-left text-xs text-ink-muted transition-all hover:border-oxford-200 hover:bg-white"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 text-ink-subtle" />
            <span className="truncate">Search patients, appointments, billing, pharmacy...</span>
          </span>
          <kbd className="hidden xl:inline-flex items-center rounded-md border border-border bg-white px-1.5 py-0.5 text-[10px] font-semibold text-ink-subtle">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right: Date, Quick Create, Notifications, User Profile */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Global search"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-white text-ink-secondary hover:bg-ice-50 md:hidden"
        >
          <Search className="h-4 w-4" />
        </button>

        <div className="hidden xl:flex items-center rounded-[10px] border border-border-subtle bg-ice-50 px-3 py-1.5 text-xs font-medium text-ink-secondary">
          {todayLabel}
        </div>

        {/* Quick Create Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
              <span className="hidden sm:inline">Quick Create</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="right" className="w-56">
            <DropdownMenuLabel>Quick Workflows</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              icon={<UserPlus className="h-4 w-4" />}
              onClick={() => navigate('/patients/new')}
            >
              Register Patient
            </DropdownMenuItem>
            <DropdownMenuItem
              icon={<CalendarPlus className="h-4 w-4" />}
              onClick={() => navigate('/appointments/new')}
            >
              Book Appointment
            </DropdownMenuItem>
            <DropdownMenuItem
              icon={<Activity className="h-4 w-4" />}
              onClick={() => navigate('/opd')}
            >
              Generate Token
            </DropdownMenuItem>
            <DropdownMenuItem
              icon={<Receipt className="h-4 w-4" />}
              onClick={() => navigate('/billing/new')}
            >
              Create Invoice
            </DropdownMenuItem>
            <DropdownMenuItem
              icon={<Pill className="h-4 w-4" />}
              onClick={() => navigate('/pharmacy/pos')}
            >
              Medicine Sale
            </DropdownMenuItem>
            <DropdownMenuItem
              icon={<Wallet className="h-4 w-4" />}
              onClick={() => navigate('/finance/expenses')}
            >
              Add Expense
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Notifications Bell */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-white text-ink-secondary transition-colors hover:bg-ice-50 hover:text-primary"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : null}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="right" className="w-80">
            <div className="flex items-center justify-between px-2.5 py-1.5">
              <span className="text-xs font-bold text-oxford-800">Notifications</span>
              {unreadCount > 0 ? (
                <Badge variant="secondary">{unreadCount} unread</Badge>
              ) : (
                <span className="text-[11px] text-ink-subtle">All caught up</span>
              )}
            </div>
            <DropdownMenuSeparator />
            <div className="max-h-72 overflow-y-auto space-y-1 clinic-scrollbar">
              {notifications.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-ink-muted">
                  No recent notifications yet.
                </div>
              ) : (
                notifications.slice(0, 8).map((item) => {
                  const isUnread = !item.isRead && !item.readAt;
                  return (
                    <DropdownMenuItem
                      key={item._id}
                      onClick={() => handleMarkRead(item._id)}
                      className={isUnread ? 'bg-ice-50/80' : undefined}
                    >
                      <div className="space-y-0.5 whitespace-normal">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-oxford-800">
                            {item.title ?? 'Clinic Alert'}
                          </span>
                          {isUnread ? (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                          ) : null}
                        </div>
                        <p className="text-[11px] text-ink-muted line-clamp-2">{item.message}</p>
                        {item.createdAt ? (
                          <p className="text-[10px] text-ink-subtle">
                            {formatDateTime(item.createdAt)}
                          </p>
                        ) : null}
                      </div>
                    </DropdownMenuItem>
                  );
                })
              )}
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/admin/notifications')}>
              <span className="text-center text-xs font-semibold text-secondary w-full block">
                View all notifications
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User Avatar + Profile Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-[10px] border border-border bg-white p-1 pr-2.5 transition-colors hover:border-oxford-200 hover:bg-ice-50"
            >
              <Avatar name={user?.name ?? 'Clinic Staff'} src={user?.avatarUrl} size="sm" />
              <div className="hidden md:block text-left leading-tight">
                <p className="max-w-[110px] truncate text-xs font-semibold text-oxford-900">
                  {user?.name ?? 'Clinic User'}
                </p>
                <p className="max-w-[110px] truncate text-[10px] capitalize text-ink-muted">
                  {(user?.role ?? 'staff').replace(/_/g, ' ')}
                </p>
              </div>
              <ChevronDown className="hidden md:block h-3.5 w-3.5 text-ink-muted" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="right" className="w-56">
            <div className="px-2.5 py-2">
              <p className="truncate text-xs font-bold text-oxford-900">{user?.name}</p>
              <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              icon={<User className="h-4 w-4" />}
              onClick={() => navigate('/settings?tab=profile')}
            >
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem
              icon={<Settings className="h-4 w-4" />}
              onClick={() => navigate('/settings')}
            >
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              danger
              icon={<LogOut className="h-4 w-4" />}
              onClick={handleLogout}
            >
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

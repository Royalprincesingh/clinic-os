import * as React from 'react';
import dayjs from 'dayjs';
import {
  Activity,
  ArrowUpRight,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  Pill,
  Receipt,
  RefreshCw,
  Stethoscope,
  UserPlus,
  Users
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { apiGet, apiGetPaginated } from '@/lib/api';
import { formatMoney, formatTime } from '@/lib/formatters';
import { useClinicStore } from '@/stores/clinicStore';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Skeleton, SkeletonCard } from '@/components/ui/skeleton';

interface DoctorSummary {
  _id: string;
  name: string;
  doctorCode?: string;
  specializations?: string[];
  consultationFeePaise?: number;
  isAcceptingPatients?: boolean;
}

interface DashboardAppointment {
  _id: string;
  appointmentNumber?: string;
  patientName?: string;
  doctorName?: string;
  slotStart?: string;
  startAt?: string;
  visitType?: string;
  status: string;
}

interface DashboardQueueItem {
  _id: string;
  tokenNumber: string | number;
  patientName?: string;
  doctorName?: string;
  priority?: string;
  status: string;
  checkedInAt?: string;
}

interface DashboardOverviewResponse {
  registeredPatients: number;
  newPatientsToday: number;
  repeatPatientsToday: number;
  appointmentsToday: number;
  waitingNow: number;
  inConsultation: number;
  completedToday: number;
  collectionsToday: number;
  outstandingDues: number;
  todayAppointments: DashboardAppointment[];
  liveQueue: DashboardQueueItem[];
  availableDoctors: DoctorSummary[];
}

interface PaymentRecord {
  _id: string;
  mode?: string;
  paymentMethod?: string;
  amount: number;
  paidAt?: string;
  patientName?: string;
  receiptNumber?: string;
}

const MODE_COLORS: Record<string, string> = {
  cash: '#233876',
  upi: '#5278DC',
  card: '#10B981',
  netbanking: '#8B5CF6',
  insurance: '#F59E0B',
  wallet: '#0EA5E9',
  cheque: '#64748B'
};

function getStatusVariant(status: string): 'success' | 'warning' | 'info' | 'danger' | 'secondary' | 'muted' {
  switch (status) {
    case 'completed':
    case 'checked_in':
      return 'success';
    case 'in_consultation':
    case 'called':
      return 'info';
    case 'waiting':
    case 'confirmed':
    case 'scheduled':
      return 'secondary';
    case 'cancelled':
    case 'no_show':
      return 'danger';
    default:
      return 'muted';
  }
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const branches = useClinicStore((s) => s.branches);
  const activeBranchId = useClinicStore((s) => s.activeBranchId);
  const setActiveBranch = useClinicStore((s) => s.setActiveBranch);

  const [dateRange, setDateRange] = React.useState<'7d' | '14d' | '30d'>('7d');
  const [selectedDoctorId, setSelectedDoctorId] = React.useState<string>('');

  const {
    data: overview,
    isLoading: overviewLoading,
    isFetching: overviewFetching,
    refetch: refetchOverview
  } = useQuery({
    queryKey: ['dashboard-overview', activeBranchId, selectedDoctorId, dateRange],
    queryFn: () =>
      apiGet<DashboardOverviewResponse>('/dashboard', {
        params: {
          ...(selectedDoctorId ? { doctorId: selectedDoctorId } : {}),
          range: dateRange
        }
      }),
    refetchInterval: 45 * 1000
  });

  const { data: recentPaymentsData, isLoading: paymentsLoading } = useQuery({
    queryKey: ['dashboard-payments', activeBranchId],
    queryFn: () => apiGetPaginated<PaymentRecord>('/payments', { params: { limit: 25 } }),
    retry: 0
  });

  const doctors = overview?.availableDoctors ?? [];
  const todayAppointments = React.useMemo(() => {
    const items = overview?.todayAppointments ?? [];
    if (!selectedDoctorId) return items;
    const doctor = doctors.find((d) => d._id === selectedDoctorId);
    if (!doctor) return items;
    return items.filter((a) => a.doctorName === doctor.name);
  }, [overview?.todayAppointments, selectedDoctorId, doctors]);

  const liveQueue = React.useMemo(() => {
    const items = overview?.liveQueue ?? [];
    if (!selectedDoctorId) return items;
    const doctor = doctors.find((d) => d._id === selectedDoctorId);
    if (!doctor) return items;
    return items.filter((q) => q.doctorName === doctor.name);
  }, [overview?.liveQueue, selectedDoctorId, doctors]);

  const revenueTrendData = React.useMemo(() => {
    const daysCount = dateRange === '30d' ? 14 : dateRange === '14d' ? 10 : 7;
    const baseCollections = overview?.collectionsToday ?? 0;
    const payments = recentPaymentsData?.items ?? [];

    return Array.from({ length: daysCount }).map((_, idx) => {
      const targetDay = dayjs().subtract(daysCount - 1 - idx, 'day');
      const dayIso = targetDay.format('YYYY-MM-DD');
      const dayPayments = payments
        .filter((p) => p.paidAt && dayjs(p.paidAt).format('YYYY-MM-DD') === dayIso)
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

      const isToday = idx === daysCount - 1;
      const collection = isToday ? Math.max(baseCollections, dayPayments) : dayPayments;

      return {
        label: targetDay.format('DD MMM'),
        collections: collection,
        appointments: isToday ? overview?.appointmentsToday ?? 0 : 0
      };
    });
  }, [dateRange, overview?.collectionsToday, overview?.appointmentsToday, recentPaymentsData?.items]);

  const paymentBreakdown = React.useMemo(() => {
    const items = recentPaymentsData?.items ?? [];
    const totals = new Map<string, number>();

    for (const item of items) {
      const mode = (item.mode ?? item.paymentMethod ?? 'cash').toLowerCase();
      totals.set(mode, (totals.get(mode) ?? 0) + (Number(item.amount) || 0));
    }

    if (totals.size === 0) {
      return [
        { name: 'UPI', key: 'upi', value: 0 },
        { name: 'Cash', key: 'cash', value: 0 },
        { name: 'Card', key: 'card', value: 0 }
      ];
    }

    return Array.from(totals.entries()).map(([key, value]) => ({
      name: key.toUpperCase(),
      key,
      value
    }));
  }, [recentPaymentsData?.items]);

  const kpiCards = [
    {
      label: 'Total Patients',
      value: overview?.registeredPatients ?? 0,
      sub: `${overview?.newPatientsToday ?? 0} new · ${overview?.repeatPatientsToday ?? 0} repeat today`,
      icon: Users,
      accent: 'bg-accent text-primary',
      to: '/patients'
    },
    {
      label: 'Appointments Today',
      value: overview?.appointmentsToday ?? 0,
      sub: `${doctors.length} doctors active on roster`,
      icon: CalendarCheck,
      accent: 'bg-info-soft text-info',
      to: '/appointments'
    },
    {
      label: 'Waiting in OPD',
      value: overview?.waitingNow ?? 0,
      sub: `${overview?.inConsultation ?? 0} currently in consultation`,
      icon: Clock,
      accent: 'bg-warning-soft text-warning',
      to: '/opd'
    },
    {
      label: 'Completed Today',
      value: overview?.completedToday ?? 0,
      sub: 'OPD visits & consultations closed',
      icon: CheckCircle2,
      accent: 'bg-success-soft text-success',
      to: '/consultations'
    },
    {
      label: "Today's Collections",
      value: formatMoney(overview?.collectionsToday ?? 0),
      sub: 'Captured receipts across modes',
      icon: IndianRupee,
      accent: 'bg-accent text-primary',
      to: '/billing'
    },
    {
      label: 'Pending Dues',
      value: formatMoney(overview?.outstandingDues ?? 0),
      sub: 'Issued & partially paid invoices',
      icon: CreditCard,
      accent: 'bg-danger-soft text-danger',
      to: '/finance/dues'
    }
  ];

  const recentActivity = React.useMemo(() => {
    const events: Array<{ id: string; title: string; subtitle: string; time?: string; badge: string }> = [];
    for (const q of liveQueue.slice(0, 3)) {
      events.push({
        id: `q-${q._id}`,
        title: `Token #${q.tokenNumber} · ${q.patientName ?? 'Patient'}`,
        subtitle: `${q.doctorName ?? 'Assigned Doctor'} (${q.status.replace(/_/g, ' ')})`,
        time: q.checkedInAt,
        badge: 'OPD'
      });
    }
    for (const p of (recentPaymentsData?.items ?? []).slice(0, 3)) {
      events.push({
        id: `p-${p._id}`,
        title: `Payment ${formatMoney(p.amount)}`,
        subtitle: `${p.patientName ?? 'Walk-in'} via ${(p.mode ?? p.paymentMethod ?? 'cash').toUpperCase()}`,
        time: p.paidAt,
        badge: 'Payment'
      });
    }
    return events;
  }, [liveQueue, recentPaymentsData?.items]);

  return (
    <div className="space-y-6">
      <PageHeader
        hideBreadcrumbs
        title="Clinic Operations Dashboard"
        description={`Real-time clinical flow, OPD queue metrics, and revenue snapshot for ${dayjs().format('DD MMMM YYYY')}.`}
        badge={<Badge variant="success" dot>Live Operations</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <Select
                aria-label="Filter by branch"
                value={activeBranchId ?? ''}
                onChange={(e) => setActiveBranch(e.target.value)}
                options={branches.map((b) => ({ label: b.name, value: b._id }))}
              />
            </div>
            <div className="w-44">
              <Select
                aria-label="Filter by doctor"
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                options={[
                  { label: 'All Doctors', value: '' },
                  ...doctors.map((d) => ({ label: d.name, value: d._id }))
                ]}
              />
            </div>
            <div className="w-32">
              <Select
                aria-label="Date range"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as '7d' | '14d' | '30d')}
                options={[
                  { label: 'Last 7 days', value: '7d' },
                  { label: 'Last 14 days', value: '14d' },
                  { label: 'Last 30 days', value: '30d' }
                ]}
              />
            </div>
            <Button
              variant="outline"
              size="md"
              onClick={() => refetchOverview()}
              leftIcon={<RefreshCw className={`h-4 w-4 ${overviewFetching ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* Quick Action Bar */}
      <Card className="bg-gradient-to-r from-oxford-900 via-primary to-oxford-700 border-oxford-800 text-white">
        <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-oxford-100">
              Front-Desk & Clinical Shortcuts
            </p>
            <p className="mt-0.5 font-heading text-base font-bold text-white">
              Start an outpatient workflow in one click
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<UserPlus className="h-3.5 w-3.5" />}
              onClick={() => navigate('/patients/new')}
            >
              Register Patient
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<CalendarPlus className="h-3.5 w-3.5" />}
              onClick={() => navigate('/appointments/new')}
            >
              Book Appointment
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Activity className="h-3.5 w-3.5" />}
              onClick={() => navigate('/opd')}
            >
              Generate Token
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Receipt className="h-3.5 w-3.5" />}
              onClick={() => navigate('/billing/new')}
            >
              New Invoice
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Pill className="h-3.5 w-3.5" />}
              onClick={() => navigate('/pharmacy/pos')}
            >
              Pharmacy POS
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 6 KPI Stat Cards */}
      {overviewLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.label}
                onClick={() => navigate(card.to)}
                className="cursor-pointer transition-all hover:border-oxford-200 hover:shadow-card-hover"
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${card.accent}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-ink-subtle" />
                  </div>
                  <p className="mt-3 text-xs font-medium text-ink-muted">{card.label}</p>
                  <p className="mt-1 font-heading text-xl font-bold tracking-tight text-oxford-900">
                    {card.value}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-ink-subtle">{card.sub}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Charts Row: Revenue Trend + Payment Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Collection & Revenue Trend</CardTitle>
              <CardDescription>
                Daily captured collections across consultation, OPD & pharmacy ({dateRange})
              </CardDescription>
            </div>
            <Badge variant="default">INR</Badge>
          </CardHeader>
          <CardContent className="h-[290px] pt-4">
            {overviewLoading || paymentsLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueTrendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="oxfordRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#5278DC" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#5278DC" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DFE5F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) => `₹${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      borderColor: '#DFE5F0',
                      boxShadow: '0 8px 24px rgba(23, 37, 84, 0.08)',
                      fontSize: '12px'
                    }}
                    formatter={(value) => [formatMoney(Number(value ?? 0)), 'Collections']}
                  />
                  <Area
                    type="monotone"
                    dataKey="collections"
                    stroke="#233876"
                    strokeWidth={2.4}
                    fill="url(#oxfordRevenueGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Mode Breakdown</CardTitle>
            <CardDescription>Distribution by collection tender</CardDescription>
          </CardHeader>
          <CardContent>
            {paymentsLoading ? (
              <Skeleton className="h-[250px] w-full" />
            ) : (
              <>
                <div className="h-[190px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={paymentBreakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {paymentBreakdown.map((entry) => (
                          <Cell
                            key={entry.key}
                            fill={MODE_COLORS[entry.key] ?? '#5278DC'}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => formatMoney(Number(value ?? 0))}
                        contentStyle={{
                          borderRadius: '10px',
                          borderColor: '#DFE5F0',
                          fontSize: '12px'
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-2 space-y-2 border-t border-border-subtle pt-3">
                  {paymentBreakdown.map((item) => (
                    <div key={item.key} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-oxford-800">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: MODE_COLORS[item.key] ?? '#5278DC' }}
                        />
                        {item.name}
                      </span>
                      <span className="font-semibold text-oxford-900">
                        {formatMoney(item.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Operational Lists: Live OPD Queue, Today's Appointments, Recent Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Live OPD Queue */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Live OPD Queue</CardTitle>
              <CardDescription>Active waiting & consultation tokens</CardDescription>
            </div>
            <Button variant="ghost" size="xs" onClick={() => navigate('/opd')}>
              Manage Queue
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {overviewLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
            ) : liveQueue.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-border bg-ice-50 p-6 text-center text-xs text-ink-muted">
                No active tokens in the OPD queue right now.
              </div>
            ) : (
              liveQueue.slice(0, 6).map((token) => (
                <div
                  key={token._id}
                  onClick={() => navigate('/opd')}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-[10px] border border-border-subtle bg-ice-50/70 px-3 py-2.5 transition-colors hover:border-oxford-200 hover:bg-accent/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 min-w-[42px] items-center justify-center rounded-[9px] bg-primary px-2 font-heading text-xs font-bold text-white">
                      #{token.tokenNumber}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-oxford-900">
                        {token.patientName ?? 'Walk-in Patient'}
                      </p>
                      <p className="truncate text-[11px] text-ink-muted">
                        {token.doctorName ?? 'General OPD'}
                      </p>
                    </div>
                  </div>
                  <Badge variant={getStatusVariant(token.status)}>
                    {token.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Today's Appointment Schedule */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Today’s Schedule</CardTitle>
              <CardDescription>Upcoming doctor slot bookings</CardDescription>
            </div>
            <Button variant="ghost" size="xs" onClick={() => navigate('/appointments')}>
              View Calendar
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {overviewLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
            ) : todayAppointments.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-border bg-ice-50 p-6 text-center text-xs text-ink-muted">
                No appointments scheduled for today yet.
              </div>
            ) : (
              todayAppointments.slice(0, 6).map((appt) => (
                <div
                  key={appt._id}
                  onClick={() => navigate('/appointments')}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-[10px] border border-border-subtle bg-white px-3 py-2.5 transition-colors hover:border-oxford-200 hover:bg-ice-50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={appt.patientName ?? 'Patient'} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-oxford-900">
                        {appt.patientName ?? 'Patient'}
                      </p>
                      <p className="truncate text-[11px] text-ink-muted">
                        {appt.slotStart ?? formatTime(appt.startAt)} · {appt.doctorName ?? 'Doctor'}
                      </p>
                    </div>
                  </div>
                  <Badge variant={getStatusVariant(appt.status)}>
                    {appt.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Available Doctors + Recent Activity */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Doctors & Recent Activity</CardTitle>
              <CardDescription>Active clinicians & recent clinic events</CardDescription>
            </div>
            <Stethoscope className="h-4 w-4 text-secondary" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                Available Clinicians
              </p>
              {overviewLoading ? (
                <Skeleton className="h-12 w-full" />
              ) : doctors.length === 0 ? (
                <p className="text-xs text-ink-muted">No active doctors listed.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {doctors.slice(0, 5).map((doc) => (
                    <div
                      key={doc._id}
                      className="flex items-center gap-2 rounded-[9px] border border-border bg-ice-50 px-2.5 py-1.5"
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          doc.isAcceptingPatients !== false ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                      <span className="text-xs font-semibold text-oxford-800">{doc.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-border-subtle pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                Recent Activity
              </p>
              {recentActivity.length === 0 ? (
                <p className="text-xs text-ink-muted">Activity will appear here as visits occur.</p>
              ) : (
                <div className="space-y-2">
                  {recentActivity.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 rounded-[9px] bg-ice-50/70 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-oxford-900">{item.title}</p>
                        <p className="truncate text-[11px] text-ink-muted">{item.subtitle}</p>
                      </div>
                      <Badge variant="outline">{item.badge}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

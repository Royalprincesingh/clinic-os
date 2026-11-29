import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Calendar,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Layers,
  Pill,
  Printer,
  Receipt,
  Search,
  ShieldCheck,
  Stethoscope,
  TrendingUp,
  UserCheck,
  Users,
  Wallet
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { api } from '@/api';
import { formatPaise, formatDate, formatDateTime } from '@/utils/formatters';
import { useClinicStore } from '@/stores/clinicStore';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';

const THEME_COLORS = ['#233876', '#5278DC', '#0D9488', '#B45309', '#DC2626', '#8B5CF6'];

export type ReportType =
  | 'billing'
  | 'payment'
  | 'pharmacy'
  | 'doctors'
  | 'patients'
  | 'expenses'
  | 'gst'
  | 'closing'
  | 'business'
  | 'activity';

const REPORT_TABS: Array<{ id: ReportType; label: string; icon: any }> = [
  { id: 'billing', label: '1. Billing Reports', icon: FileText },
  { id: 'payment', label: '2. Payment Reports', icon: CreditCard },
  { id: 'pharmacy', label: '3. Pharmacy Sales', icon: Pill },
  { id: 'doctors', label: '4. Doctor Billing', icon: Stethoscope },
  { id: 'patients', label: '5. Patient Billing', icon: Users },
  { id: 'expenses', label: '6. Expense Reports', icon: Receipt },
  { id: 'gst', label: '7. GST Reports', icon: Layers },
  { id: 'closing', label: '8. Cash Closings', icon: Wallet },
  { id: 'business', label: '9. Business Summary', icon: TrendingUp },
  { id: 'activity', label: '10. User Activity', icon: ShieldCheck }
];

export default function ReportsHubPage() {
  const { clinicName, activeBranchId, branches } = useClinicStore();
  const currentBranch = branches.find((b) => b._id === activeBranchId || b.branchId === activeBranchId) || branches[0];

  const [activeTab, setActiveTab] = React.useState<ReportType>('billing');
  const [dateRange, setDateRange] = React.useState<string>('this_month');
  const [customFromDate, setCustomFromDate] = React.useState<string>('');
  const [customToDate, setCustomToDate] = React.useState<string>('');

  const filterParams = React.useMemo(() => {
    return {
      branchId: currentBranch?._id,
      fromDate: dateRange === 'custom' ? customFromDate : undefined,
      toDate: dateRange === 'custom' ? customToDate : undefined
    };
  }, [currentBranch, dateRange, customFromDate, customToDate]);

  // Queries
  const { data: billingReport, isLoading: loadingBilling } = useQuery({
    queryKey: ['report-billing', filterParams],
    queryFn: () => api.getBillingReport(filterParams),
    enabled: activeTab === 'billing'
  });

  const { data: businessOverview, isLoading: loadingBusiness } = useQuery({
    queryKey: ['report-business', filterParams],
    queryFn: () => api.getBusinessOverviewReport(filterParams),
    enabled: activeTab === 'business'
  });

  const { data: paymentsData, isLoading: loadingPayments } = useQuery({
    queryKey: ['report-payments', filterParams],
    queryFn: () => api.listPayments({ page: 1, limit: 100 }),
    enabled: activeTab === 'payment'
  });

  const { data: pharmacyReport, isLoading: loadingPharmacy } = useQuery({
    queryKey: ['report-pharmacy', filterParams],
    queryFn: () => api.getPharmacyReport(filterParams),
    enabled: activeTab === 'pharmacy'
  });

  const { data: doctorReport, isLoading: loadingDoctors } = useQuery({
    queryKey: ['report-doctors', filterParams],
    queryFn: () => api.getDoctorReport(filterParams),
    enabled: activeTab === 'doctors'
  });

  const { data: patientReport, isLoading: loadingPatients } = useQuery({
    queryKey: ['report-patients', filterParams],
    queryFn: () => api.getPatientReport(filterParams),
    enabled: activeTab === 'patients'
  });

  const { data: expenseStats, isLoading: loadingExpenses } = useQuery({
    queryKey: ['report-expenses', filterParams],
    queryFn: () => api.getExpenseStats(filterParams),
    enabled: activeTab === 'expenses'
  });

  const { data: gstReport, isLoading: loadingGst } = useQuery({
    queryKey: ['report-gst', filterParams],
    queryFn: () => api.getGstReport(filterParams),
    enabled: activeTab === 'gst'
  });

  const { data: closingsData, isLoading: loadingClosings } = useQuery({
    queryKey: ['report-closings', filterParams],
    queryFn: () => api.listCashClosings({ page: 1, limit: 50 }),
    enabled: activeTab === 'closing'
  });

  const { data: auditLogsData, isLoading: loadingActivity } = useQuery({
    queryKey: ['report-activity', filterParams],
    queryFn: () => api.getAuditLogs({ page: 1, limit: 50 }),
    enabled: activeTab === 'activity'
  });

  const exportCurrentReportCSV = () => {
    let headers: string[] = [];
    let rows: any[][] = [];

    if (activeTab === 'billing' && billingReport?.byPaymentStatus) {
      headers = ['Payment Status', 'Count', 'Total Amount (INR)'];
      rows = billingReport.byPaymentStatus.map((s: any) => [
        s._id,
        s.count,
        (s.totalPaise / 100).toFixed(2)
      ]);
    } else if (activeTab === 'payment' && paymentsData?.data) {
      headers = ['Receipt #', 'Date', 'Patient', 'Method', 'Amount (INR)', 'Type'];
      rows = paymentsData.data.map((p: any) => [
        p.receiptNumber,
        formatDate(p.paymentDate || p.createdAt),
        p.patientName || 'Walk-in',
        p.paymentMethod,
        (p.amountPaise / 100).toFixed(2),
        p.isAdvance ? 'Advance' : 'Invoice Payment'
      ]);
    } else if (activeTab === 'gst' && gstReport?.hsnSummary) {
      headers = ['HSN/SAC Code', 'Description', 'GST Rate %', 'Taxable (INR)', 'CGST (INR)', 'SGST (INR)', 'IGST (INR)', 'Total Tax (INR)'];
      rows = gstReport.hsnSummary.map((h: any) => [
        h.hsnSacCode,
        `"${(h.description || '').replace(/"/g, '""')}"`,
        `${h.taxRatePercent}%`,
        (h.taxableAmountPaise / 100).toFixed(2),
        (h.cgstAmountPaise / 100).toFixed(2),
        (h.sgstAmountPaise / 100).toFixed(2),
        (h.igstAmountPaise / 100).toFixed(2),
        (h.totalTaxPaise / 100).toFixed(2)
      ]);
    } else if (activeTab === 'closing' && closingsData?.data) {
      headers = ['Session #', 'Counter', 'Closed At', 'Opening Float (INR)', 'Expected (INR)', 'Counted (INR)', 'Discrepancy (INR)'];
      rows = closingsData.data.map((c: any) => [
        c.sessionNumber,
        c.counterName,
        formatDate(c.closedAt),
        (c.openingCashBalancePaise / 100).toFixed(2),
        (c.expectedClosingCashPaise / 100).toFixed(2),
        (c.actualClosingCashPaise / 100).toFixed(2),
        (c.discrepancyPaise / 100).toFixed(2)
      ]);
    } else {
      headers = ['Report', 'Generated Date', 'Clinic'];
      rows = [[activeTab, new Date().toISOString(), clinicName]];
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `clinic_report_${activeTab}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Centralized Business & Financial Reports"
        description="Comprehensive audit-grade financial statements, tax registers, operational summaries, and revenue analytics"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportCurrentReportCSV}
              className="gap-1.5 border-border"
            >
              <Download className="w-4 h-4 text-ink-muted" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="gap-1.5 border-border"
            >
              <Printer className="w-4 h-4 text-ink-muted" />
              Print Report
            </Button>
          </div>
        }
      />

      {/* Date Filter & Control Bar */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-ink-muted uppercase">Period Filter:</span>
          <div className="w-48">
            <Select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              options={[
                { value: 'today', label: 'Today' },
                { value: 'yesterday', label: 'Yesterday' },
                { value: 'this_week', label: 'This Week' },
                { value: 'this_month', label: 'This Month' },
                { value: 'last_month', label: 'Last Month' },
                { value: 'this_year', label: 'This Financial Year' },
                { value: 'custom', label: 'Custom Date Range' }
              ]}
            />
          </div>
        </div>

        {dateRange === 'custom' && (
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={customFromDate}
              onChange={(e) => setCustomFromDate(e.target.value)}
              className="w-36 text-xs h-9 bg-background border-border"
            />
            <span className="text-xs text-ink-muted">to</span>
            <Input
              type="date"
              value={customToDate}
              onChange={(e) => setCustomToDate(e.target.value)}
              className="w-36 text-xs h-9 bg-background border-border"
            />
          </div>
        )}
      </div>

      {/* 10 Report Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-border">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-ink-muted hover:text-ink hover:bg-ice-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* REPORT CONTENT VIEWPORTS */}

      {/* 1. BILLING REPORTS */}
      {activeTab === 'billing' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Gross Invoiced Revenue</span>
                <h3 className="text-xl font-bold text-ink mt-1">
                  {formatPaise(billingReport?.summary?.totalBilledPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Collected Payments</span>
                <h3 className="text-xl font-bold text-success mt-1">
                  {formatPaise(billingReport?.summary?.totalPaidPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Outstanding Patient Dues</span>
                <h3 className="text-xl font-bold text-warning mt-1">
                  {formatPaise(billingReport?.summary?.totalDuePaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Total Invoices</span>
                <h3 className="text-xl font-bold text-ink mt-1">
                  {billingReport?.summary?.invoicesCount || 0}
                </h3>
              </CardContent>
            </Card>
          </div>

          <div className="bg-surface rounded-xl border border-border shadow-xs p-6 space-y-4">
            <h4 className="font-bold text-ink text-sm">Invoice Status Breakdown</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Invoice Count</th>
                    <th className="py-3 px-4">Billed Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(billingReport?.byPaymentStatus || []).map((s: any) => (
                    <tr key={s._id} className="hover:bg-ice-50/50">
                      <td className="py-3 px-4 capitalize font-semibold text-ink">{s._id}</td>
                      <td className="py-3 px-4 text-ink-muted">{s.count}</td>
                      <td className="py-3 px-4 font-bold text-ink">{formatPaise(s.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. PAYMENT REPORTS */}
      {activeTab === 'payment' && (
        <div className="space-y-6">
          <div className="bg-surface rounded-xl border border-border shadow-xs p-6 space-y-4">
            <h4 className="font-bold text-ink text-sm">Collected Payment Register</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Receipt #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Patient</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(paymentsData?.data || []).map((p: any) => (
                    <tr key={p._id} className="hover:bg-ice-50/50">
                      <td className="py-3 px-4 font-mono font-medium text-primary text-xs">{p.receiptNumber}</td>
                      <td className="py-3 px-4 text-xs text-ink">{formatDate(p.paymentDate || p.createdAt)}</td>
                      <td className="py-3 px-4 font-medium text-ink">{p.patientName || 'Walk-in'}</td>
                      <td className="py-3 px-4 capitalize text-xs font-semibold text-ink">{p.paymentMethod}</td>
                      <td className="py-3 px-4 font-bold text-ink">{formatPaise(p.amountPaise)}</td>
                      <td className="py-3 px-4">
                        <Badge variant={p.isAdvance ? 'info' : 'outline'}>
                          {p.isAdvance ? 'Advance' : 'Bill Payment'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. PHARMACY SALES */}
      {activeTab === 'pharmacy' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Pharmacy Sales Revenue</span>
                <h3 className="text-xl font-bold text-ink mt-1">
                  {formatPaise(pharmacyReport?.summary?.totalPharmacySalesPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Pharmacy Bills Dispensed</span>
                <h3 className="text-xl font-bold text-primary mt-1">
                  {pharmacyReport?.summary?.pharmacyBillsCount || 0}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Avg Pharmacy Bill</span>
                <h3 className="text-xl font-bold text-ink mt-1">
                  {pharmacyReport?.summary?.pharmacyBillsCount
                    ? formatPaise(Math.round((pharmacyReport?.summary?.totalPharmacySalesPaise || 0) / pharmacyReport.summary.pharmacyBillsCount))
                    : '₹0'}
                </h3>
              </CardContent>
            </Card>
          </div>

          <div className="bg-surface rounded-xl border border-border shadow-xs p-6 space-y-4">
            <h4 className="font-bold text-ink text-sm">Top Dispensed Medicines</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Medicine Item</th>
                    <th className="py-3 px-4">Units Sold</th>
                    <th className="py-3 px-4">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(pharmacyReport?.topItems || []).map((item: any, i: number) => (
                    <tr key={i} className="hover:bg-ice-50/50">
                      <td className="py-3 px-4 font-semibold text-ink">{item._id || 'Medicine'}</td>
                      <td className="py-3 px-4 text-ink-muted">{item.quantity}</td>
                      <td className="py-3 px-4 font-bold text-ink">{formatPaise(item.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. DOCTOR BILLING */}
      {activeTab === 'doctors' && (
        <div className="space-y-6">
          <div className="bg-surface rounded-xl border border-border shadow-xs p-6 space-y-4">
            <h4 className="font-bold text-ink text-sm">Doctor Revenue Productivity (Billing Only, Zero Commission)</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Doctor</th>
                    <th className="py-3 px-4">Consultations Billed</th>
                    <th className="py-3 px-4">Consultation Revenue</th>
                    <th className="py-3 px-4">Procedure Revenue</th>
                    <th className="py-3 px-4">Total Revenue Generated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(doctorReport?.doctors || []).map((doc: any) => (
                    <tr key={doc._id} className="hover:bg-ice-50/50">
                      <td className="py-3 px-4 font-semibold text-ink">{doc.doctorName || 'Doctor'}</td>
                      <td className="py-3 px-4 text-ink-muted">{doc.consultationCount || 0}</td>
                      <td className="py-3 px-4 font-medium text-ink">{formatPaise(doc.consultationRevenuePaise || 0)}</td>
                      <td className="py-3 px-4 font-medium text-ink">{formatPaise(doc.procedureRevenuePaise || 0)}</td>
                      <td className="py-3 px-4 font-bold text-primary">{formatPaise((doc.consultationRevenuePaise || 0) + (doc.procedureRevenuePaise || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. PATIENT BILLING */}
      {activeTab === 'patients' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Active Patient Accounts</span>
                <h3 className="text-xl font-bold text-ink mt-1">
                  {patientReport?.summary?.totalPatients || 0}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">New Registrations in Period</span>
                <h3 className="text-xl font-bold text-success mt-1">
                  {patientReport?.summary?.newPatientsInPeriod || 0}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Total Outstanding Dues</span>
                <h3 className="text-xl font-bold text-warning mt-1">
                  {formatPaise(patientReport?.summary?.totalOutstandingPaise || 0)}
                </h3>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* 6. EXPENSE REPORTS */}
      {activeTab === 'expenses' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Total Operating Expenses</span>
                <h3 className="text-xl font-bold text-ink mt-1">
                  {formatPaise(expenseStats?.totalAmountPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Cash Drawer Expenses</span>
                <h3 className="text-xl font-bold text-primary mt-1">
                  {formatPaise(expenseStats?.cashExpensesPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Online / Bank Expenses</span>
                <h3 className="text-xl font-bold text-secondary mt-1">
                  {formatPaise(expenseStats?.onlineExpensesPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Total Expense Records</span>
                <h3 className="text-xl font-bold text-ink mt-1">
                  {expenseStats?.totalCount || 0}
                </h3>
              </CardContent>
            </Card>
          </div>

          <div className="bg-surface rounded-xl border border-border shadow-xs p-6 space-y-4">
            <h4 className="font-bold text-ink text-sm">Disbursements by Category</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Category Head</th>
                    <th className="py-3 px-4">Bills Count</th>
                    <th className="py-3 px-4">Total Disbursed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(expenseStats?.byCategory || []).map((cat: any) => (
                    <tr key={cat._id} className="hover:bg-ice-50/50">
                      <td className="py-3 px-4 font-semibold text-ink">{cat._id}</td>
                      <td className="py-3 px-4 text-ink-muted">{cat.count}</td>
                      <td className="py-3 px-4 font-bold text-ink">{formatPaise(cat.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 7. GST REPORTS */}
      {activeTab === 'gst' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Total Taxable Value</span>
                <h3 className="text-xl font-bold text-ink mt-1">
                  {formatPaise(gstReport?.summary?.totalTaxablePaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">CGST Collected</span>
                <h3 className="text-xl font-bold text-primary mt-1">
                  {formatPaise(gstReport?.summary?.totalCgstPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">SGST Collected</span>
                <h3 className="text-xl font-bold text-secondary mt-1">
                  {formatPaise(gstReport?.summary?.totalSgstPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Total GST Output</span>
                <h3 className="text-xl font-bold text-success mt-1">
                  {formatPaise(gstReport?.summary?.totalTaxPaise || 0)}
                </h3>
              </CardContent>
            </Card>
          </div>

          <div className="bg-surface rounded-xl border border-border shadow-xs p-6 space-y-4">
            <h4 className="font-bold text-ink text-sm">HSN / SAC Tax Register (GSTR-1 Ready)</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">HSN / SAC Code</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">GST Rate</th>
                    <th className="py-3 px-4">Taxable Value</th>
                    <th className="py-3 px-4">CGST</th>
                    <th className="py-3 px-4">SGST</th>
                    <th className="py-3 px-4">Total Tax</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(gstReport?.hsnSummary || []).map((hsn: any) => (
                    <tr key={hsn.hsnSacCode} className="hover:bg-ice-50/50">
                      <td className="py-3 px-4 font-mono font-semibold text-primary">{hsn.hsnSacCode}</td>
                      <td className="py-3 px-4 font-medium text-ink">{hsn.description}</td>
                      <td className="py-3 px-4 font-semibold text-ink">{hsn.taxRatePercent}%</td>
                      <td className="py-3 px-4 font-bold text-ink">{formatPaise(hsn.taxableAmountPaise)}</td>
                      <td className="py-3 px-4 text-ink-muted">{formatPaise(hsn.cgstAmountPaise)}</td>
                      <td className="py-3 px-4 text-ink-muted">{formatPaise(hsn.sgstAmountPaise)}</td>
                      <td className="py-3 px-4 font-bold text-success">{formatPaise(hsn.totalTaxPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 8. CASH CLOSINGS */}
      {activeTab === 'closing' && (
        <div className="space-y-6">
          <div className="bg-surface rounded-xl border border-border shadow-xs p-6 space-y-4">
            <h4 className="font-bold text-ink text-sm">Cash Counter Closings History & Variance Register</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Session #</th>
                    <th className="py-3 px-4">Counter</th>
                    <th className="py-3 px-4">Closing Time</th>
                    <th className="py-3 px-4">Opening Float</th>
                    <th className="py-3 px-4">Expected Cash</th>
                    <th className="py-3 px-4">Counted Cash</th>
                    <th className="py-3 px-4">Discrepancy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(closingsData?.data || []).map((c: any) => (
                    <tr key={c._id} className="hover:bg-ice-50/50">
                      <td className="py-3 px-4 font-mono font-semibold text-primary">{c.sessionNumber}</td>
                      <td className="py-3 px-4 text-ink">{c.counterName}</td>
                      <td className="py-3 px-4 text-ink-muted text-xs">{formatDateTime(c.closedAt)}</td>
                      <td className="py-3 px-4 font-medium text-ink">{formatPaise(c.openingCashBalancePaise || 0)}</td>
                      <td className="py-3 px-4 font-medium text-ink">{formatPaise(c.expectedClosingCashPaise || 0)}</td>
                      <td className="py-3 px-4 font-bold text-ink">{formatPaise(c.actualClosingCashPaise || 0)}</td>
                      <td className="py-3 px-4">
                        <Badge variant={c.discrepancyPaise === 0 || !c.discrepancyPaise ? 'success' : 'danger'}>
                          {c.discrepancyPaise === 0 || !c.discrepancyPaise ? 'Exact Match' : formatPaise(c.discrepancyPaise)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 9. BUSINESS SUMMARY */}
      {activeTab === 'business' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Total Cash Inflows</span>
                <h3 className="text-xl font-bold text-success mt-1">
                  {formatPaise(businessOverview?.collections?.totalCollectionsPaise || 0)}
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">Real collected money across all modes</p>
              </CardContent>
            </Card>

            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Total Operating Disbursements</span>
                <h3 className="text-xl font-bold text-danger mt-1">
                  {formatPaise(businessOverview?.expenses?.totalExpensesPaise || 0)}
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">Paid clinical & facility expenses</p>
              </CardContent>
            </Card>

            <Card className="border-border shadow-xs bg-surface">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-ink-muted uppercase">Net Recorded Cash Movement</span>
                <h3 className="text-xl font-bold text-primary mt-1">
                  {formatPaise(
                    (businessOverview?.collections?.totalCollectionsPaise || 0) -
                    (businessOverview?.expenses?.totalExpensesPaise || 0)
                  )}
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">Actual net cash growth in period</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* 10. USER ACTIVITY */}
      {activeTab === 'activity' && (
        <div className="space-y-6">
          <div className="bg-surface rounded-xl border border-border shadow-xs p-6 space-y-4">
            <h4 className="font-bold text-ink text-sm">Security & Audit Activity Logs</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Module</th>
                    <th className="py-3 px-4">Summary</th>
                    <th className="py-3 px-4">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(auditLogsData?.data || []).map((log: any) => (
                    <tr key={log._id} className="hover:bg-ice-50/50">
                      <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                      <td className="py-3 px-4 font-semibold text-ink uppercase text-xs">{log.action}</td>
                      <td className="py-3 px-4 text-primary font-medium text-xs">{log.module}</td>
                      <td className="py-3 px-4 text-ink text-xs">{log.summary}</td>
                      <td className="py-3 px-4">
                        <Badge variant={log.severity === 'warning' ? 'warning' : 'outline'} className="text-[10px]">
                          {log.severity || 'info'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

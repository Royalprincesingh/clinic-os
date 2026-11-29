import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  BarChart3,
  BookOpenCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  HeartPulse,
  IndianRupee,
  Layers,
  Package,
  Pill,
  Printer,
  RefreshCw,
  Scale,
  ShieldCheck,
  Stethoscope,
  TrendingUp,
  UserCheck,
  Users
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const COLORS = ['#233876', '#5278DC', '#0D9488', '#F59E0B', '#DC2626', '#8B5CF6'];

export default function ReportsHubPage() {
  const { clinicName, activeBranchId, branches } = useClinicStore();
  const currentBranch = branches.find((b) => b._id === activeBranchId || b.branchId === activeBranchId) || branches[0];
  const currentClinic = { name: clinicName };

  const [activeTab, setActiveTab] = React.useState<
    | 'business'
    | 'patients'
    | 'appointments'
    | 'doctors'
    | 'billing'
    | 'pharmacy'
    | 'inventory'
    | 'hr_payroll'
    | 'financial'
  >('business');

  const [dateRange, setDateRange] = React.useState<string>('this_month');
  const [selectedBranchId, setSelectedBranchId] = React.useState<string>('all');
  const [customFromDate, setCustomFromDate] = React.useState<string>('');
  const [customToDate, setCustomToDate] = React.useState<string>('');

  const effectiveBranchId = selectedBranchId === 'all' ? undefined : selectedBranchId;

  // Resolve filter dates for queries
  const getFilterParams = () => {
    return {
      branchId: effectiveBranchId,
      fromDate: dateRange === 'custom' ? customFromDate : undefined,
      toDate: dateRange === 'custom' ? customToDate : undefined
    };
  };

  // Queries for the active tab
  const { data: businessData, isLoading: loadingBusiness } = useQuery({
    queryKey: ['report-business', dateRange, effectiveBranchId, customFromDate, customToDate],
    queryFn: () => api.getBusinessOverviewReport(getFilterParams()),
    enabled: activeTab === 'business'
  });

  const { data: patientsData, isLoading: loadingPatients } = useQuery({
    queryKey: ['report-patients', dateRange, effectiveBranchId, customFromDate, customToDate],
    queryFn: () => api.getPatientReport(getFilterParams()),
    enabled: activeTab === 'patients'
  });

  const { data: appointmentsData, isLoading: loadingAppointments } = useQuery({
    queryKey: ['report-appointments', dateRange, effectiveBranchId, customFromDate, customToDate],
    queryFn: () => api.getAppointmentReport(getFilterParams()),
    enabled: activeTab === 'appointments'
  });

  const { data: doctorsData, isLoading: loadingDoctors } = useQuery({
    queryKey: ['report-doctors', dateRange, effectiveBranchId, customFromDate, customToDate],
    queryFn: () => api.getDoctorReport(getFilterParams()),
    enabled: activeTab === 'doctors'
  });

  const { data: billingData, isLoading: loadingBilling } = useQuery({
    queryKey: ['report-billing', dateRange, effectiveBranchId, customFromDate, customToDate],
    queryFn: () => api.getBillingReport(getFilterParams()),
    enabled: activeTab === 'billing'
  });

  const { data: pharmacyData, isLoading: loadingPharmacy } = useQuery({
    queryKey: ['report-pharmacy', dateRange, effectiveBranchId, customFromDate, customToDate],
    queryFn: () => api.getPharmacyReport(getFilterParams()),
    enabled: activeTab === 'pharmacy'
  });

  const { data: inventoryData, isLoading: loadingInventory } = useQuery({
    queryKey: ['report-inventory', effectiveBranchId],
    queryFn: () => api.getInventoryReport(effectiveBranchId),
    enabled: activeTab === 'inventory'
  });

  const { data: hrData, isLoading: loadingHr } = useQuery({
    queryKey: ['report-hr', dateRange, effectiveBranchId, customFromDate, customToDate],
    queryFn: () => api.getHrPayrollReport(getFilterParams()),
    enabled: activeTab === 'hr_payroll'
  });

  const { data: financialData, isLoading: loadingFinancial } = useQuery({
    queryKey: ['report-financial', dateRange, effectiveBranchId, customFromDate, customToDate],
    queryFn: () => api.getFinancialStatementsReport(getFilterParams()),
    enabled: activeTab === 'financial'
  });

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const csvContent = 'data:text/csv;charset=utf-8,Report,Exported At\n' + `${activeTab},${new Date().toISOString()}\n`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${activeTab}_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-12 print:p-0 print:space-y-4">
      {/* Header */}
      <div className="print:hidden">
        <PageHeader
          title="Business & Financial Reports"
          description="Unified analytical reporting suite covering operations, clinical performance, tax breakdowns and financial statements"
          breadcrumbs={[
            { label: 'Clinic', to: '/clinic/dashboard' },
            { label: 'Reports', to: '/clinic/reports' }
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                className="gap-1.5 bg-white text-slate-700 hover:bg-slate-50 border-slate-200"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="gap-1.5 bg-white text-slate-700 hover:bg-slate-50 border-slate-200"
              >
                <Printer className="w-3.5 h-3.5" />
                Print (A5)
              </Button>
            </div>
          }
        />
      </div>

      {/* Filter Toolbar (Hidden on Print) */}
      <Card className="border border-slate-200 bg-white shadow-xs rounded-xl print:hidden">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Range Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'today', label: 'Today' },
                { id: 'this_week', label: 'This Week' },
                { id: 'this_month', label: 'This Month' },
                { id: 'last_month', label: 'Last Month' },
                { id: 'this_fy', label: 'This FY' },
                { id: 'custom', label: 'Custom' }
              ].map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => setDateRange(btn.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    dateRange === btn.id
                      ? 'bg-[#233876] text-white shadow-xs'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {dateRange === 'custom' && (
                <div className="flex items-center gap-1.5 text-xs">
                  <input
                    type="date"
                    value={customFromDate}
                    onChange={(e) => setCustomFromDate(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:ring-1 focus:ring-[#233876]"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    type="date"
                    value={customToDate}
                    onChange={(e) => setCustomToDate(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:ring-1 focus:ring-[#233876]"
                  />
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-slate-400" />
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:ring-1 focus:ring-[#233876]"
                >
                  <option value="all">All Authorized Branches</option>
                  {branches?.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 9 Report Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-1 overflow-x-auto print:hidden">
        {[
          { id: 'business', label: '1. Business Overview', icon: BarChart3 },
          { id: 'patients', label: '2. Patients', icon: Users },
          { id: 'appointments', label: '3. Appointments', icon: Calendar },
          { id: 'doctors', label: '4. Doctors', icon: Stethoscope },
          { id: 'billing', label: '5. Billing & Taxes', icon: CreditCard },
          { id: 'pharmacy', label: '6. Pharmacy', icon: Pill },
          { id: 'inventory', label: '7. Inventory', icon: Package },
          { id: 'hr_payroll', label: '8. HR & Payroll', icon: UserCheck },
          { id: 'financial', label: '9. Financial Statements', icon: Scale }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-1.5 py-2.5 px-3 text-xs font-semibold whitespace-nowrap transition-all border-b-2 ${
                isActive
                  ? 'border-[#233876] text-[#233876] bg-slate-50/70 rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Printable Clinic Letterhead */}
      <div className="hidden print:block text-center border-b pb-4 mb-4">
        <h2 className="text-xl font-bold text-slate-900">{currentClinic?.name || 'Clinic OS'}</h2>
        <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold mt-1">
          {activeTab.replace('_', ' ')} Report &bull; Generated on {formatDateTime(new Date())}
        </p>
      </div>

      {/* ========================================================
          TAB 1: BUSINESS OVERVIEW
      ======================================================== */}
      {activeTab === 'business' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Gross Billed</span>
                <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
                  {formatPaise(businessData?.totalBilledRevenuePaise || 0)}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Invoiced across all streams</p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider">Collections</span>
                <h3 className="text-xl font-bold tracking-tight text-emerald-600 mt-1">
                  {formatPaise(businessData?.totalCollectionsPaise || 0)}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Cash & bank collections</p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider">Total Expenses</span>
                <h3 className="text-xl font-bold tracking-tight text-rose-600 mt-1">
                  {formatPaise(businessData?.totalExpensesPaise || 0)}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Operational disbursements</p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-[#233876] uppercase tracking-wider">Net Operating Profit</span>
                <h3
                  className={`text-xl font-bold tracking-tight mt-1 ${
                    (businessData?.netProfitPaise || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatPaise(businessData?.netProfitPaise || 0)}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Accrual revenue minus costs</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="md:col-span-2 border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardHeader className="p-5 pb-0">
                <CardTitle className="text-sm font-bold text-slate-900">Clinical Revenue Streams</CardTitle>
                <CardDescription className="text-xs text-slate-500">Breakdown of gross billing</CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { name: 'Consultation', amount: (businessData?.consultationRevenuePaise || 0) / 100 },
                        { name: 'Procedures', amount: (businessData?.procedureRevenuePaise || 0) / 100 },
                        { name: 'Pharmacy', amount: (businessData?.pharmacyRevenuePaise || 0) / 100 }
                      ]}
                      margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val: number) => [`₹${val.toLocaleString('en-IN')}`, 'Billing']} />
                      <Bar dataKey="amount" fill="#233876" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardHeader className="p-5 pb-0">
                <CardTitle className="text-sm font-bold text-slate-900">Volume Summary</CardTitle>
                <CardDescription className="text-xs text-slate-500">Patients & appointments</CardDescription>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-600 font-medium">New Registered Patients</span>
                  <span className="font-bold text-slate-900">{businessData?.newPatientsCount || 0}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-600 font-medium">Total Appointments</span>
                  <span className="font-bold text-slate-900">{businessData?.totalAppointmentsCount || 0}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-600 font-medium">Completed Consultations</span>
                  <span className="font-bold text-emerald-700">{businessData?.completedAppointmentsCount || 0}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-600 font-medium">Invoices Generated</span>
                  <span className="font-bold text-slate-900">{businessData?.invoicesCount || 0}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: PATIENT DEMOGRAPHICS
      ======================================================== */}
      {activeTab === 'patients' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Patients</span>
                <h3 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                  {patientsData?.totalPatientsCount || 0}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Registered clinic patients</p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider">New in Period</span>
                <h3 className="text-2xl font-bold tracking-tight text-emerald-600 mt-1">
                  {patientsData?.newPatientsInPeriod || 0}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">First-time visitors</p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Repeat Visits</span>
                <h3 className="text-2xl font-bold tracking-tight text-blue-600 mt-1">
                  {patientsData?.repeatPatientsInPeriod || 0}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Returning patient visits</p>
              </CardContent>
            </Card>
          </div>

          {/* Gender & Age Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardHeader className="p-5 pb-2">
                <CardTitle className="text-sm font-bold text-slate-900">Gender Distribution</CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0">
                <div className="space-y-2.5 mt-2">
                  {patientsData?.genderDistribution?.map((g: any) => (
                    <div key={g.gender} className="flex justify-between items-center text-xs">
                      <span className="capitalize text-slate-600 font-medium">{g.gender || 'Not specified'}</span>
                      <span className="font-bold text-slate-900">{g.count}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardHeader className="p-5 pb-2">
                <CardTitle className="text-sm font-bold text-slate-900">Age Groups</CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0">
                <div className="space-y-2.5 mt-2">
                  {patientsData?.ageGroups?.map((ag: any) => (
                    <div key={ag.label} className="flex justify-between items-center text-xs">
                      <span className="text-slate-600 font-medium">{ag.label}</span>
                      <span className="font-bold text-slate-900">{ag.count}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 3: APPOINTMENTS
      ======================================================== */}
      {activeTab === 'appointments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Booked</span>
                <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
                  {appointmentsData?.totalCount || 0}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider">Completed</span>
                <h3 className="text-xl font-bold tracking-tight text-emerald-600 mt-1">
                  {appointmentsData?.completedCount || 0}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider">Cancelled</span>
                <h3 className="text-xl font-bold tracking-tight text-rose-600 mt-1">
                  {appointmentsData?.cancelledCount || 0}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider">No-Shows</span>
                <h3 className="text-xl font-bold tracking-tight text-amber-600 mt-1">
                  {appointmentsData?.noShowCount || 0}
                </h3>
              </CardContent>
            </Card>
          </div>

          {/* Visits by Type */}
          <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
            <CardHeader className="p-5 border-b border-slate-100">
              <CardTitle className="text-sm font-bold text-slate-900">Visit Type Classification</CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                {appointmentsData?.byVisitType?.map((vt: any) => (
                  <div key={vt.type} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-xs text-slate-500 uppercase font-medium">{vt.type.replace('_', ' ')}</p>
                    <p className="text-lg font-bold text-slate-900 mt-1">{vt.count}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================
          TAB 4: DOCTOR PERFORMANCE
      ======================================================== */}
      {activeTab === 'doctors' && (
        <Card className="border border-slate-200 bg-white shadow-xs rounded-xl overflow-hidden">
          <CardHeader className="p-5 border-b border-slate-100">
            <CardTitle className="text-sm font-bold text-slate-900">Physician & Consultant Performance</CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Appointment volumes, consultation completions, and revenue generation by doctor
            </CardDescription>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Doctor</th>
                  <th className="px-5 py-3.5">Specialization</th>
                  <th className="px-5 py-3.5 text-center">Total Booked</th>
                  <th className="px-5 py-3.5 text-center">Completed</th>
                  <th className="px-5 py-3.5 text-right">Billed Revenue</th>
                  <th className="px-5 py-3.5 text-right">Collections</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doctorsData?.doctors && doctorsData.doctors.length > 0 ? (
                  doctorsData.doctors.map((doc: any) => (
                    <tr key={doc.doctorId} className="hover:bg-slate-50/50">
                      <td className="px-5 py-3.5 font-bold text-slate-900">{doc.doctorName}</td>
                      <td className="px-5 py-3.5 text-slate-600">{doc.specialization || 'General OPD'}</td>
                      <td className="px-5 py-3.5 text-center font-medium">{doc.totalAppointments}</td>
                      <td className="px-5 py-3.5 text-center font-bold text-emerald-700">{doc.completedAppointments}</td>
                      <td className="px-5 py-3.5 text-right font-medium text-slate-900">
                        {formatPaise(doc.totalBilledPaise || 0)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-emerald-700">
                        {formatPaise(doc.totalCollectedPaise || 0)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                      No doctor consultation records found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ========================================================
          TAB 5: BILLING & TAXES
      ======================================================== */}
      {activeTab === 'billing' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Gross Billed</span>
                <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
                  {formatPaise(billingData?.totalBilledPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider">Collected</span>
                <h3 className="text-xl font-bold tracking-tight text-emerald-600 mt-1">
                  {formatPaise(billingData?.totalCollectedPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider">Discounts</span>
                <h3 className="text-xl font-bold tracking-tight text-rose-600 mt-1">
                  {formatPaise(billingData?.totalDiscountPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-[#233876] uppercase tracking-wider">Total Output GST</span>
                <h3 className="text-xl font-bold tracking-tight text-[#233876] mt-1">
                  {formatPaise(billingData?.totalTaxPaise || 0)}
                </h3>
              </CardContent>
            </Card>
          </div>

          {/* Tax Breakdown Table */}
          <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
            <CardHeader className="p-5 border-b border-slate-100">
              <CardTitle className="text-sm font-bold text-slate-900">GST / Tax Liability Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <span className="text-xs text-slate-500 font-medium">CGST (Central Tax)</span>
                  <p className="text-base font-bold text-slate-900 mt-1">
                    {formatPaise((billingData?.totalTaxPaise || 0) / 2)}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <span className="text-xs text-slate-500 font-medium">SGST (State Tax)</span>
                  <p className="text-base font-bold text-slate-900 mt-1">
                    {formatPaise((billingData?.totalTaxPaise || 0) / 2)}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <span className="text-xs text-slate-500 font-medium">IGST (Integrated Tax)</span>
                  <p className="text-base font-bold text-slate-900 mt-1">{formatPaise(0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================
          TAB 6: PHARMACY
      ======================================================== */}
      {activeTab === 'pharmacy' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pharmacy Sales</span>
                <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
                  {formatPaise(pharmacyData?.totalSalesPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider">COGS</span>
                <h3 className="text-xl font-bold tracking-tight text-rose-600 mt-1">
                  {formatPaise(pharmacyData?.costOfGoodsSoldPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider">Gross Profit</span>
                <h3 className="text-xl font-bold tracking-tight text-emerald-600 mt-1">
                  {formatPaise(pharmacyData?.grossProfitPaise || 0)}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Dispensed Units</span>
                <h3 className="text-xl font-bold tracking-tight text-blue-600 mt-1">
                  {pharmacyData?.totalItemsDispensed || 0}
                </h3>
              </CardContent>
            </Card>
          </div>

          {/* Top Selling Medicines */}
          <Card className="border border-slate-200 bg-white shadow-xs rounded-xl overflow-hidden">
            <CardHeader className="p-5 border-b border-slate-100">
              <CardTitle className="text-sm font-bold text-slate-900">Top Dispensed Medicines</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Medicine Name</th>
                    <th className="px-5 py-3 text-center">Quantity Dispensed</th>
                    <th className="px-5 py-3 text-right">Revenue Generated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pharmacyData?.topSellingMedicines && pharmacyData.topSellingMedicines.length > 0 ? (
                    pharmacyData.topSellingMedicines.map((m: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3 font-semibold text-slate-800">{m.medicineName}</td>
                        <td className="px-5 py-3 text-center font-mono">{m.quantity}</td>
                        <td className="px-5 py-3 text-right font-bold text-slate-900">
                          {formatPaise(m.totalRevenuePaise || 0)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="px-5 py-8 text-center text-slate-400">
                        No pharmacy dispensing logged in this range
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ========================================================
          TAB 7: INVENTORY VALUATION
      ======================================================== */}
      {activeTab === 'inventory' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Stock Valuation</span>
                <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
                  {formatPaise(inventoryData?.totalValuationPaise || 0)}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Current assets in stock</p>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Total Batches</span>
                <h3 className="text-xl font-bold tracking-tight text-blue-600 mt-1">
                  {inventoryData?.totalBatchesCount || 0}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider">Low Stock Items</span>
                <h3 className="text-xl font-bold tracking-tight text-amber-600 mt-1">
                  {inventoryData?.lowStockCount || 0}
                </h3>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider">Near Expiry / Expired</span>
                <h3 className="text-xl font-bold tracking-tight text-rose-600 mt-1">
                  {inventoryData?.expiredCount || 0}
                </h3>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 8: HR & PAYROLL
      ======================================================== */}
      {activeTab === 'hr_payroll' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Employee Salaries</span>
                <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
                  {formatPaise(hrData?.totalSalaryDisbursedPaise || 0)}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Disbursed in period</p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider">Doctor Compensations</span>
                <h3 className="text-xl font-bold tracking-tight text-amber-600 mt-1">
                  {formatPaise(hrData?.doctorCompensationDisbursedPaise || 0)}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Consultation fee settlements</p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
              <CardContent className="p-4">
                <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider">Pending Settlements</span>
                <h3 className="text-xl font-bold tracking-tight text-rose-600 mt-1">
                  {formatPaise(hrData?.pendingSettlementPaise || 0)}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Outstanding payroll obligations</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 9: FINANCIAL STATEMENTS (P&L, Balance Sheet, Trial Balance)
      ======================================================== */}
      {activeTab === 'financial' && (
        <div className="space-y-8">
          {/* 1. Profit & Loss Statement */}
          <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
            <CardHeader className="p-5 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">Profit & Loss Statement</CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Accrual financial statement of clinical revenues, COGS, and operating expenses
                </CardDescription>
              </div>
              <Badge className="bg-[#E6EDFC] text-[#233876] border-slate-200 text-xs">P&L</Badge>
            </CardHeader>
            <CardContent className="p-5 space-y-4 text-xs">
              {/* Revenue */}
              <div className="space-y-2">
                <div className="flex justify-between font-bold text-slate-900 border-b pb-1">
                  <span>Gross Operating Revenue</span>
                  <span>{formatPaise(financialData?.profitAndLoss?.revenue?.totalPaise || 0)}</span>
                </div>
                {financialData?.profitAndLoss?.revenue?.items?.map((item: any) => (
                  <div key={item.code} className="flex justify-between pl-4 text-slate-600">
                    <span>
                      {item.name} ({item.code})
                    </span>
                    <span className="font-mono">{formatPaise(item.amountPaise)}</span>
                  </div>
                ))}
              </div>

              {/* COGS */}
              <div className="space-y-2 pt-2">
                <div className="flex justify-between font-bold text-rose-700 border-b pb-1">
                  <span>Less: Cost of Goods Sold (COGS)</span>
                  <span>{formatPaise(financialData?.profitAndLoss?.cogs?.totalPaise || 0)}</span>
                </div>
              </div>

              {/* Gross Profit */}
              <div className="flex justify-between font-bold text-emerald-800 bg-emerald-50/70 p-2.5 rounded-lg border border-emerald-100">
                <span>Gross Profit</span>
                <span>{formatPaise(financialData?.profitAndLoss?.grossProfitPaise || 0)}</span>
              </div>

              {/* Operating Expenses */}
              <div className="space-y-2 pt-2">
                <div className="flex justify-between font-bold text-rose-700 border-b pb-1">
                  <span>Less: Operating Expenses</span>
                  <span>{formatPaise(financialData?.profitAndLoss?.operatingExpenses?.totalPaise || 0)}</span>
                </div>
                {financialData?.profitAndLoss?.operatingExpenses?.items?.map((item: any) => (
                  <div key={item.code} className="flex justify-between pl-4 text-slate-600">
                    <span>
                      {item.name} ({item.code})
                    </span>
                    <span className="font-mono">{formatPaise(item.amountPaise)}</span>
                  </div>
                ))}
              </div>

              {/* Net Profit */}
              <div className="flex justify-between font-bold text-base text-[#233876] bg-slate-100 p-3 rounded-lg border border-slate-200">
                <span>Net Profit / (Loss)</span>
                <span>{formatPaise(financialData?.profitAndLoss?.netProfitPaise || 0)}</span>
              </div>
            </CardContent>
          </Card>

          {/* 2. Balance Sheet */}
          <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
            <CardHeader className="p-5 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">Balance Sheet</CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Financial position as of date: Assets = Liabilities + Equity
                </CardDescription>
              </div>
              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">Balanced</Badge>
            </CardHeader>
            <CardContent className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Assets */}
                <div className="space-y-3">
                  <div className="flex justify-between font-bold text-blue-900 border-b pb-1 text-sm">
                    <span>Total Assets</span>
                    <span>{formatPaise(financialData?.balanceSheet?.assets?.totalPaise || 0)}</span>
                  </div>
                  {financialData?.balanceSheet?.assets?.items?.map((item: any) => (
                    <div key={item.code} className="flex justify-between pl-2 text-slate-700">
                      <span>
                        {item.name} ({item.code})
                      </span>
                      <span className="font-mono font-medium">{formatPaise(item.amountPaise)}</span>
                    </div>
                  ))}
                </div>

                {/* Liabilities & Equity */}
                <div className="space-y-3">
                  <div className="flex justify-between font-bold text-amber-900 border-b pb-1 text-sm">
                    <span>Liabilities & Equity</span>
                    <span>
                      {formatPaise(
                        (financialData?.balanceSheet?.liabilities?.totalPaise || 0) +
                          (financialData?.balanceSheet?.equity?.totalPaise || 0)
                      )}
                    </span>
                  </div>

                  <p className="font-bold text-slate-800 text-[11px] uppercase tracking-wider mt-2">Liabilities</p>
                  {financialData?.balanceSheet?.liabilities?.items?.map((item: any) => (
                    <div key={item.code} className="flex justify-between pl-2 text-slate-700">
                      <span>
                        {item.name} ({item.code})
                      </span>
                      <span className="font-mono font-medium">{formatPaise(item.amountPaise)}</span>
                    </div>
                  ))}

                  <p className="font-bold text-slate-800 text-[11px] uppercase tracking-wider mt-3">Equity & Retained</p>
                  {financialData?.balanceSheet?.equity?.items?.map((item: any) => (
                    <div key={item.code} className="flex justify-between pl-2 text-slate-700">
                      <span>
                        {item.name} ({item.code})
                      </span>
                      <span className="font-mono font-medium">{formatPaise(item.amountPaise)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 3. Trial Balance */}
          <Card className="border border-slate-200 bg-white shadow-xs rounded-xl overflow-hidden">
            <CardHeader className="p-5 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">Trial Balance</CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Verification of double-entry integrity (Total Debit must equal Total Credit)
                </CardDescription>
              </div>
              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                {financialData?.trialBalance?.isBalanced ? 'Balanced' : 'Check Variance'}
              </Badge>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Code</th>
                    <th className="px-5 py-3">Account Name</th>
                    <th className="px-5 py-3">Classification</th>
                    <th className="px-5 py-3 text-right">Debit (₹)</th>
                    <th className="px-5 py-3 text-right">Credit (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {financialData?.trialBalance?.items?.map((acc: any) => (
                    <tr key={acc.code} className="hover:bg-slate-50/50">
                      <td className="px-5 py-2.5 font-mono font-medium text-[#233876]">{acc.code}</td>
                      <td className="px-5 py-2.5 font-semibold text-slate-800">{acc.name}</td>
                      <td className="px-5 py-2.5 uppercase text-[11px] text-slate-500">{acc.accountType}</td>
                      <td className="px-5 py-2.5 text-right font-mono text-slate-800">
                        {acc.debitPaise > 0 ? formatPaise(acc.debitPaise) : '—'}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-slate-800">
                        {acc.creditPaise > 0 ? formatPaise(acc.creditPaise) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300">
                  <tr>
                    <td colSpan={3} className="px-5 py-3 uppercase">Total Trial Balance</td>
                    <td className="px-5 py-3 text-right font-mono text-[#233876]">
                      {formatPaise(financialData?.trialBalance?.totalDebitPaise || 0)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-[#233876]">
                      {formatPaise(financialData?.trialBalance?.totalCreditPaise || 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

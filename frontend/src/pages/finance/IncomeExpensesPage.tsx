import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Receipt,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  IndianRupee,
  Layers,
  Download,
  FileSpreadsheet,
  Calendar,
  AlertCircle,
  CreditCard,
  Banknote,
  Clock,
  Edit2,
  Trash2,
  Bell,
  Check
} from 'lucide-react';
import { api } from '@/api';
import { formatPaise, rupeesToPaise, formatDate } from '@/utils/formatters';
import { useClinicStore } from '@/stores/clinicStore';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

const PAYMENT_METHODS = [
  { value: 'all', label: 'All Payment Methods' },
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'other', label: 'Other' }
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'paid', label: 'Paid' },
  { value: 'approved', label: 'Approved' },
  { value: 'submitted', label: 'Unpaid / Pending' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'rejected', label: 'Rejected' }
];

export default function IncomeExpensesPage() {
  const queryClient = useQueryClient();
  const { clinicName, activeBranchId, branches } = useClinicStore();
  const currentBranch = branches.find((b) => b._id === activeBranchId || b.branchId === activeBranchId) || branches[0];

  const [activeTab, setActiveTab] = React.useState<'expenses' | 'categories' | 'reminders'>('expenses');
  const [page, setPage] = React.useState(1);
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = React.useState<string>('all');
  const [search, setSearch] = React.useState('');

  // Modals state
  const [isRecordModalOpen, setIsRecordModalOpen] = React.useState(false);
  const [payingExpense, setPayingExpense] = React.useState<any | null>(null);
  const [payMethod, setPayMethod] = React.useState('cash');
  const [payRef, setPayRef] = React.useState('');

  const [cancellingExpense, setCancellingExpense] = React.useState<any | null>(null);
  const [cancelReason, setCancelReason] = React.useState('');

  // Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<any | null>(null);
  const [catCode, setCatCode] = React.useState('');
  const [catName, setCatName] = React.useState('');
  const [catBudget, setCatBudget] = React.useState<number | ''>('');

  // Recurring Reminder Modal State
  const [isReminderModalOpen, setIsReminderModalOpen] = React.useState(false);
  const [remTitle, setRemTitle] = React.useState('');
  const [remCatId, setRemCatId] = React.useState('');
  const [remAmount, setRemAmount] = React.useState<number | ''>(5000);
  const [remFrequency, setRemFrequency] = React.useState<'monthly' | 'weekly' | 'quarterly' | 'yearly'>('monthly');
  const [remDueDay, setRemDueDay] = React.useState<number>(1);
  const [remNotes, setRemNotes] = React.useState('');

  // Form State for Expense
  const [title, setTitle] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [amountRupees, setAmountRupees] = React.useState<number | ''>('');
  const [taxRupees, setTaxRupees] = React.useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = React.useState('cash');
  const [paymentStatus, setPaymentStatus] = React.useState<'paid' | 'submitted'>('paid');
  const [vendorName, setVendorName] = React.useState('');
  const [vendorInvoiceNumber, setVendorInvoiceNumber] = React.useState('');
  const [expenseDate, setExpenseDate] = React.useState(new Date().toISOString().split('T')[0] || '');
  const [notes, setNotes] = React.useState('');

  // 1. Fetch Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: () => api.listExpenseCategories()
  });

  // 2. Fetch Expenses List
  const { data: expensesData, isLoading } = useQuery({
    queryKey: [
      'expenses-list',
      page,
      statusFilter,
      categoryFilter,
      paymentMethodFilter,
      currentBranch?._id,
      search
    ],
    queryFn: () =>
      api.listExpenses({
        page,
        limit: 15,
        status: statusFilter === 'all' ? undefined : statusFilter,
        categoryId: categoryFilter === 'all' ? undefined : categoryFilter,
        paymentMethod: paymentMethodFilter === 'all' ? undefined : paymentMethodFilter,
        branchId: currentBranch?._id,
        search: search.trim() || undefined
      })
  });

  // 3. Fetch Expense Stats
  const { data: statsData } = useQuery({
    queryKey: ['expense-stats', currentBranch?._id],
    queryFn: () => api.getExpenseStats({ branchId: currentBranch?._id })
  });

  // 4. Fetch Recurring Reminders
  const { data: reminders = [] } = useQuery({
    queryKey: ['expense-reminders', currentBranch?._id],
    queryFn: () => api.listRecurringReminders({ branchId: currentBranch?._id })
  });

  const expenses = expensesData?.data || [];
  const meta = expensesData?.meta;

  // Mutations
  const createMutation = useMutation({
    mutationFn: (payload: any) => api.createExpense(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-list'] });
      queryClient.invalidateQueries({ queryKey: ['expense-stats'] });
      setIsRecordModalOpen(false);
      resetExpenseForm();
    }
  });

  const payMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) => api.recordExpensePayment(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-list'] });
      queryClient.invalidateQueries({ queryKey: ['expense-stats'] });
      setPayingExpense(null);
    }
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.cancelExpense(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-list'] });
      queryClient.invalidateQueries({ queryKey: ['expense-stats'] });
      setCancellingExpense(null);
      setCancelReason('');
    }
  });

  const saveCategoryMutation = useMutation({
    mutationFn: async () => {
      if (editingCategory) {
        return api.updateExpenseCategory(editingCategory._id, {
          name: catName.trim(),
          monthlyBudgetPaise: catBudget ? Math.round(Number(catBudget) * 100) : 0
        });
      } else {
        return api.createExpenseCategory({
          code: catCode.trim().toUpperCase(),
          name: catName.trim(),
          monthlyBudgetPaise: catBudget ? Math.round(Number(catBudget) * 100) : 0
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-categories'] });
      setIsCategoryModalOpen(false);
    }
  });

  const toggleCategoryMutation = useMutation({
    mutationFn: (cat: any) =>
      api.updateExpenseCategory(cat._id, { isActive: !cat.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-categories'] });
    }
  });

  const saveReminderMutation = useMutation({
    mutationFn: async () => {
      return api.createRecurringReminder({
        categoryId: remCatId || categories[0]?._id,
        title: remTitle.trim(),
        expectedAmountPaise: Math.round(Number(remAmount || 0) * 100),
        frequency: remFrequency,
        dueDay: Number(remDueDay) || 1,
        notes: remNotes.trim() || undefined
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-reminders'] });
      setIsReminderModalOpen(false);
      setRemTitle('');
      setRemAmount(5000);
      setRemNotes('');
    }
  });

  const deleteReminderMutation = useMutation({
    mutationFn: (id: string) => api.deleteRecurringReminder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-reminders'] });
    }
  });

  const resetExpenseForm = () => {
    setTitle('');
    setCategoryId('');
    setAmountRupees('');
    setTaxRupees('');
    setPaymentMethod('cash');
    setPaymentStatus('paid');
    setVendorName('');
    setVendorInvoiceNumber('');
    setExpenseDate(new Date().toISOString().split('T')[0] || '');
    setNotes('');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amountRupees || amountRupees <= 0) return;

    const netPaise = rupeesToPaise(Number(amountRupees));
    const taxPaise = taxRupees ? rupeesToPaise(Number(taxRupees)) : 0;
    const totalPaise = netPaise + taxPaise;

    createMutation.mutate({
      title,
      categoryId: categoryId || categories[0]?._id,
      branchId: currentBranch?._id,
      amountPaise: netPaise,
      taxAmountPaise: taxPaise,
      totalAmountPaise: totalPaise,
      paymentMethod,
      autoApprove: paymentStatus === 'paid',
      vendorName: vendorName || undefined,
      vendorInvoiceNumber: vendorInvoiceNumber || undefined,
      expenseDate,
      notes: notes || undefined
    });
  };

  const exportExpensesCSV = () => {
    if (expenses.length === 0) return;
    const headers = ['Expense Number', 'Date', 'Category', 'Description', 'Vendor', 'Amount (INR)', 'Payment Method', 'Status'];
    const rows = expenses.map((exp: any) => [
      exp.expenseNumber,
      formatDate(exp.expenseDate),
      exp.categoryId?.name || 'General',
      `"${(exp.description || '').replace(/"/g, '""')}"`,
      `"${(exp.vendorName || '').replace(/"/g, '""')}"`,
      (exp.totalAmountPaise / 100).toFixed(2),
      exp.paymentMethod,
      exp.status
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r: any[]) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `clinic_expenses_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
      case 'approved':
        return <Badge variant="success">Paid</Badge>;
      case 'submitted':
        return <Badge variant="warning">Unpaid / Pending</Badge>;
      case 'cancelled':
      case 'rejected':
        return <Badge variant="danger">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Expense Management"
        description="Record disbursements, vendor payables, recurring overhead reminders, and category allocations"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportExpensesCSV}
              className="gap-1.5 border-border"
            >
              <Download className="w-4 h-4 text-ink-muted" />
              Export CSV
            </Button>
            <Button
              onClick={() => setIsRecordModalOpen(true)}
              size="sm"
              className="gap-1.5 bg-primary hover:bg-primary-hover text-white shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add Expense
            </Button>
          </div>
        }
      />

      {/* Primary Financial Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <Card className="border-border shadow-xs bg-surface">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Today's Expenses</span>
            <h3 className="text-xl font-bold tracking-tight text-ink mt-1.5">
              {formatPaise(statsData?.todayExpensesPaise || 0)}
            </h3>
            <p className="text-[11px] text-ink-muted mt-0.5">Disbursed today</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-surface">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">This Month's</span>
            <h3 className="text-xl font-bold tracking-tight text-ink mt-1.5">
              {formatPaise(statsData?.thisMonthExpensesPaise || 0)}
            </h3>
            <p className="text-[11px] text-ink-muted mt-0.5">Current month total</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-surface">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Cash Expenses</span>
            <h3 className="text-xl font-bold tracking-tight text-primary mt-1.5">
              {formatPaise(statsData?.cashExpensesPaise || 0)}
            </h3>
            <p className="text-[11px] text-ink-muted mt-0.5">From cash drawer</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-surface">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Online Expenses</span>
            <h3 className="text-xl font-bold tracking-tight text-secondary mt-1.5">
              {formatPaise(statsData?.onlineExpensesPaise || 0)}
            </h3>
            <p className="text-[11px] text-ink-muted mt-0.5">UPI / Card / Bank</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-surface col-span-2 sm:col-span-1">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Pending Payments</span>
            <h3 className="text-xl font-bold tracking-tight text-warning mt-1.5">
              {formatPaise(statsData?.pendingExpensesPaise || 0)}
            </h3>
            <p className="text-[11px] text-ink-muted mt-0.5">{statsData?.pendingCount || 0} bills pending</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs Row */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab('expenses')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'expenses'
              ? 'bg-primary text-white shadow-xs'
              : 'text-ink-muted hover:text-ink hover:bg-ice-100'
          }`}
        >
          All Expenses
        </button>
        <button
          onClick={() => setActiveTab('categories')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'categories'
              ? 'bg-primary text-white shadow-xs'
              : 'text-ink-muted hover:text-ink hover:bg-ice-100'
          }`}
        >
          Category Master ({categories.length})
        </button>
        <button
          onClick={() => setActiveTab('reminders')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'reminders'
              ? 'bg-primary text-white shadow-xs'
              : 'text-ink-muted hover:text-ink hover:bg-ice-100'
          }`}
        >
          Recurring Reminders ({reminders.length})
        </button>
      </div>

      {/* TAB 1: ALL EXPENSES */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search expense, vendor, bill #..."
                className="pl-9 bg-background border-border text-xs"
              />
            </div>

            <div className="w-40">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={STATUS_OPTIONS}
              />
            </div>

            <div className="w-48">
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Categories' },
                  ...categories.map((c: any) => ({ value: c._id, label: c.name }))
                ]}
              />
            </div>

            <div className="w-40">
              <Select
                value={paymentMethodFilter}
                onChange={(e) => setPaymentMethodFilter(e.target.value)}
                options={PAYMENT_METHODS}
              />
            </div>
          </div>

          {/* Expenses Table */}
          <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Expense #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Description / Payee</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-ink-muted">
                        Loading expenses...
                      </td>
                    </tr>
                  ) : expenses.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-ink-muted">
                        <Receipt className="w-10 h-10 mx-auto text-ink-muted/40 mb-3" />
                        <p className="font-medium text-ink">No expenses found</p>
                        <p className="text-xs mt-1">Record clinic operating expenses to keep financial ledgers accurate.</p>
                      </td>
                    </tr>
                  ) : (
                    expenses.map((exp: any) => (
                      <tr key={exp._id} className="hover:bg-ice-50/50 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-primary text-xs">
                          {exp.expenseNumber}
                        </td>
                        <td className="py-3 px-4 text-xs text-ink whitespace-nowrap">
                          {formatDate(exp.expenseDate)}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-xs bg-ice-100 text-primary font-medium border border-primary/10">
                            {exp.categoryId?.name || 'General'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-ink line-clamp-1">{exp.description}</div>
                          {exp.vendorName && (
                            <div className="text-xs text-ink-muted">Payee: {exp.vendorName}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold text-ink whitespace-nowrap">
                          {formatPaise(exp.totalAmountPaise)}
                        </td>
                        <td className="py-3 px-4 capitalize text-xs text-ink font-medium">
                          {exp.paymentMethod?.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4">
                          {getStatusBadge(exp.status)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                          {exp.status === 'submitted' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setPayingExpense(exp);
                                setPayMethod('cash');
                                setPayRef('');
                              }}
                              className="text-xs text-success border-success/30 hover:bg-success/10 h-7 px-2"
                            >
                              Record Pay
                            </Button>
                          )}
                          {exp.status !== 'cancelled' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setCancellingExpense(exp);
                                setCancelReason('');
                              }}
                              className="text-xs text-danger hover:bg-danger/10 h-7 px-2"
                            >
                              Cancel
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORY MASTER */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-surface p-4 rounded-xl border border-border shadow-xs">
            <div>
              <h4 className="font-semibold text-ink text-sm">Expense Categories (16 Default Categories)</h4>
              <p className="text-xs text-ink-muted">Configurable clinical and operational disbursement heads</p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingCategory(null);
                setCatCode('');
                setCatName('');
                setCatBudget('');
                setIsCategoryModalOpen(true);
              }}
              className="bg-primary hover:bg-primary-hover text-white text-xs gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              New Category
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {categories.map((cat: any) => (
              <Card key={cat._id} className="border-border shadow-xs bg-surface">
                <CardContent className="p-4 space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="font-mono text-[11px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                      {cat.code}
                    </span>
                    <Badge
                      variant={cat.isActive !== false ? 'success' : 'outline'}
                      className="cursor-pointer select-none text-[10px]"
                      onClick={() => toggleCategoryMutation.mutate(cat)}
                    >
                      {cat.isActive !== false ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <h5 className="font-bold text-ink text-sm">{cat.name}</h5>
                  <div className="text-xs text-ink-muted flex items-center justify-between pt-1 border-t border-border">
                    <span>Monthly Cap:</span>
                    <span className="font-semibold text-ink">
                      {cat.monthlyBudgetPaise ? formatPaise(cat.monthlyBudgetPaise) : 'No limit'}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: RECURRING REMINDERS */}
      {activeTab === 'reminders' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-surface p-4 rounded-xl border border-border shadow-xs">
            <div>
              <h4 className="font-semibold text-ink text-sm">Recurring Overhead Reminders</h4>
              <p className="text-xs text-ink-muted">Scheduled alerts for rent, utilities, salaries, and routine obligations</p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setRemTitle('');
                setRemCatId(categories[0]?._id || '');
                setRemAmount(5000);
                setRemFrequency('monthly');
                setRemDueDay(1);
                setRemNotes('');
                setIsReminderModalOpen(true);
              }}
              className="bg-primary hover:bg-primary-hover text-white text-xs gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Reminder
            </Button>
          </div>

          <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Reminder Title</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Expected Amount</th>
                  <th className="py-3 px-4">Frequency</th>
                  <th className="py-3 px-4">Due Date / Cycle</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reminders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-ink-muted">
                      <Bell className="w-10 h-10 mx-auto text-ink-muted/40 mb-3" />
                      <p className="font-medium text-ink">No recurring reminders scheduled</p>
                      <p className="text-xs mt-1">Configure monthly clinic rent, electricity or staff salary alerts.</p>
                    </td>
                  </tr>
                ) : (
                  reminders.map((rem: any) => (
                    <tr key={rem._id} className="hover:bg-ice-50/50">
                      <td className="py-3 px-4 font-semibold text-ink">
                        {rem.title}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-primary">
                        {rem.categoryName}
                      </td>
                      <td className="py-3 px-4 font-bold text-ink">
                        ₹{(rem.expectedAmountPaise / 100).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 capitalize text-xs text-ink">
                        {rem.frequency}
                      </td>
                      <td className="py-3 px-4 text-xs text-ink">
                        Day {rem.dueDay} of cycle ({formatDate(rem.nextDueDate)})
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={rem.isActive ? 'success' : 'outline'}>
                          {rem.isActive ? 'Active' : 'Paused'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteReminderMutation.mutate(rem._id)}
                          className="text-danger hover:bg-danger/10 h-7 px-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Expense Dialog */}
      <Dialog open={isRecordModalOpen} onOpenChange={setIsRecordModalOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Add Operating Expense</DialogTitle>
            <DialogDescription>
              Record clinic disbursements with vendor and payment method details.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Description / Expense Title *</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Clinic Premises Monthly Rent"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Expense Category *</label>
                <Select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  options={categories.map((c: any) => ({ value: c._id, label: c.name }))}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Expense Date *</label>
                <Input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Base Amount (₹) *</label>
                <Input
                  type="number"
                  min="1"
                  step="0.01"
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="5000"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">GST / Tax Amount (₹)</label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={taxRupees}
                  onChange={(e) => setTaxRupees(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="0"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Vendor / Payee Name</label>
                <Input
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  placeholder="e.g. Landlord Name / Supplier"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Vendor Bill #</label>
                <Input
                  value={vendorInvoiceNumber}
                  onChange={(e) => setVendorInvoiceNumber(e.target.value)}
                  placeholder="e.g. INV-2026-99"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Payment Method *</label>
                <Select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  options={PAYMENT_METHODS.filter((m) => m.value !== 'all')}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Payment Status *</label>
                <Select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as any)}
                  options={[
                    { value: 'paid', label: 'Paid Immediately' },
                    { value: 'submitted', label: 'Unpaid / Pending Payment' }
                  ]}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Notes / Reference</label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes or cheque / transaction ID"
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsRecordModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!title || !amountRupees || createMutation.isPending}
                className="bg-primary hover:bg-primary-hover text-white"
              >
                {createMutation.isPending ? 'Recording...' : 'Save Expense'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record Payment Dialog */}
      <Dialog open={!!payingExpense} onOpenChange={() => setPayingExpense(null)}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Record Payment for {payingExpense?.expenseNumber}</DialogTitle>
            <DialogDescription>
              Mark this expense as paid and select the payment disbursement method.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3 bg-ice-50 rounded-lg text-sm border border-border">
              <div className="font-semibold text-ink">{payingExpense?.description}</div>
              <div className="text-xs text-ink-muted mt-0.5">Payee: {payingExpense?.vendorName || 'General'}</div>
              <div className="text-base font-bold text-primary mt-2">
                Amount: {payingExpense && formatPaise(payingExpense.totalAmountPaise)}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Disbursement Method *</label>
              <Select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                options={PAYMENT_METHODS.filter((m) => m.value !== 'all')}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Payment Reference / UTR #</label>
              <Input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="e.g. UTR12345678 or Cheque 9988"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPayingExpense(null)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                payMutation.mutate({
                  id: payingExpense._id,
                  payload: { paymentMethod: payMethod, paymentReference: payRef }
                })
              }
              disabled={payMutation.isPending}
              className="bg-success hover:bg-success/90 text-white"
            >
              Confirm Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Expense Dialog */}
      <Dialog open={!!cancellingExpense} onOpenChange={() => setCancellingExpense(null)}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Cancel Expense {cancellingExpense?.expenseNumber}</DialogTitle>
            <DialogDescription>
              Provide a valid reason for cancelling this expense record.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Cancellation Reason *</label>
              <Input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Duplicate bill, incorrect payee, or cancelled purchase"
                required
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCancellingExpense(null)}>
              Back
            </Button>
            <Button
              onClick={() =>
                cancelMutation.mutate({
                  id: cancellingExpense._id,
                  reason: cancelReason.trim() || 'Cancelled by user'
                })
              }
              disabled={!cancelReason.trim() || cancelMutation.isPending}
              className="bg-danger hover:bg-danger/90 text-white"
            >
              Cancel Expense
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Category Dialog */}
      <Dialog open={isCategoryModalOpen} onOpenChange={setIsCategoryModalOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>{editingCategory ? 'Edit Category' : 'New Expense Category'}</DialogTitle>
            <DialogDescription>
              Create configurable disbursement heads for reporting.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {!editingCategory && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Category Code *</label>
                <Input
                  value={catCode}
                  onChange={(e) => setCatCode(e.target.value.toUpperCase())}
                  placeholder="e.g. LAB_EXPENSE"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Category Name *</label>
              <Input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Diagnostic Lab Charges"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Monthly Budget Cap (₹)</label>
              <Input
                type="number"
                min="0"
                value={catBudget}
                onChange={(e) => setCatBudget(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="e.g. 50000"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsCategoryModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveCategoryMutation.mutate()}
              disabled={(!editingCategory && !catCode) || !catName || saveCategoryMutation.isPending}
              className="bg-primary hover:bg-primary-hover text-white"
            >
              Save Category
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Reminder Dialog */}
      <Dialog open={isReminderModalOpen} onOpenChange={setIsReminderModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Setup Recurring Expense Reminder</DialogTitle>
            <DialogDescription>
              Receive in-app alerts when routine overhead expenses fall due.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Reminder Title *</label>
              <Input
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="e.g. Clinic Monthly Rent"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Category *</label>
                <Select
                  value={remCatId}
                  onChange={(e) => setRemCatId(e.target.value)}
                  options={categories.map((c: any) => ({ value: c._id, label: c.name }))}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Expected Amount (₹) *</label>
                <Input
                  type="number"
                  min="1"
                  value={remAmount}
                  onChange={(e) => setRemAmount(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="30000"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Frequency *</label>
                <Select
                  value={remFrequency}
                  onChange={(e) => setRemFrequency(e.target.value as any)}
                  options={[
                    { value: 'monthly', label: 'Monthly' },
                    { value: 'quarterly', label: 'Quarterly' },
                    { value: 'yearly', label: 'Yearly' },
                    { value: 'weekly', label: 'Weekly' }
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Due Day of Month (1–31) *</label>
                <Input
                  type="number"
                  min="1"
                  max="31"
                  value={remDueDay}
                  onChange={(e) => setRemDueDay(Number(e.target.value) || 1)}
                  placeholder="1"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Notes</label>
              <Input
                value={remNotes}
                onChange={(e) => setRemNotes(e.target.value)}
                placeholder="e.g. Pay by RTGS before 5th of each month"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsReminderModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveReminderMutation.mutate()}
              disabled={!remTitle || !remAmount || saveReminderMutation.isPending}
              className="bg-primary hover:bg-primary-hover text-white"
            >
              Save Reminder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

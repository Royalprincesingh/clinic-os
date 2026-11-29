import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  IndianRupee,
  Layers,
  Plus,
  Receipt,
  Search,
  Trash2,
  X,
  XCircle
} from 'lucide-react';
import { api } from '@/api';
import { formatPaise, rupeesToPaise, formatDate } from '@/utils/formatters';
import { useClinicStore } from '@/stores/clinicStore';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export default function IncomeExpensesPage() {
  const queryClient = useQueryClient();
  const { clinicName, activeBranchId, branches } = useClinicStore();
  const currentBranch = branches.find((b) => b._id === activeBranchId || b.branchId === activeBranchId) || branches[0];
  const currentClinic = { name: clinicName };

  const [page, setPage] = React.useState(1);
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = React.useState<string>('all');
  const [search, setSearch] = React.useState('');
  const [selectedBranchId, setSelectedBranchId] = React.useState<string>('all');

  // Modals state
  const [isRecordModalOpen, setIsRecordModalOpen] = React.useState(false);
  const [rejectingExpenseId, setRejectingExpenseId] = React.useState<string | null>(null);
  const [rejectReason, setRejectReason] = React.useState('');

  // Form State
  const [title, setTitle] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [amountRupees, setAmountRupees] = React.useState<number | ''>('');
  const [taxRupees, setTaxRupees] = React.useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = React.useState('bank_transfer');
  const [vendorName, setVendorName] = React.useState('');
  const [vendorInvoiceNumber, setVendorInvoiceNumber] = React.useState('');
  const [expenseDate, setExpenseDate] = React.useState(new Date().toISOString().split('T')[0] || '');
  const [notes, setNotes] = React.useState('');
  const [formBranchId, setFormBranchId] = React.useState('');

  React.useEffect(() => {
    if (currentBranch?._id && !formBranchId) {
      setFormBranchId(currentBranch._id);
    }
  }, [currentBranch, formBranchId]);

  const effectiveBranchId = selectedBranchId === 'all' ? undefined : selectedBranchId;

  // 1. Fetch Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: () => api.listExpenseCategories()
  });

  // 2. Fetch Expenses List
  const { data: expensesData, isLoading, refetch } = useQuery({
    queryKey: [
      'expenses-list',
      page,
      statusFilter,
      categoryFilter,
      paymentMethodFilter,
      effectiveBranchId,
      search
    ],
    queryFn: () =>
      api.listExpenses({
        page,
        limit: 15,
        status: statusFilter === 'all' ? undefined : statusFilter,
        categoryId: categoryFilter === 'all' ? undefined : categoryFilter,
        paymentMethod: paymentMethodFilter === 'all' ? undefined : paymentMethodFilter,
        branchId: effectiveBranchId,
        search: search.trim() || undefined
      })
  });

  // 3. Fetch Expense Stats
  const { data: statsData } = useQuery({
    queryKey: ['expense-stats', effectiveBranchId],
    queryFn: () => api.getExpenseStats({ branchId: effectiveBranchId })
  });

  // Create Mutation
  const createMutation = useMutation({
    mutationFn: (payload: any) => api.createExpense(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-list'] });
      queryClient.invalidateQueries({ queryKey: ['expense-stats'] });
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] });
      setIsRecordModalOpen(false);
      resetForm();
    }
  });

  // Approve Mutation
  const approveMutation = useMutation({
    mutationFn: (id: string) => api.approveExpense(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-list'] });
      queryClient.invalidateQueries({ queryKey: ['expense-stats'] });
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] });
    }
  });

  // Reject Mutation
  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.rejectExpense(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses-list'] });
      queryClient.invalidateQueries({ queryKey: ['expense-stats'] });
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] });
      setRejectingExpenseId(null);
      setRejectReason('');
    }
  });

  const resetForm = () => {
    setTitle('');
    setCategoryId('');
    setAmountRupees('');
    setTaxRupees('');
    setPaymentMethod('bank_transfer');
    setVendorName('');
    setVendorInvoiceNumber('');
    setExpenseDate(new Date().toISOString().split('T')[0] || '');
    setNotes('');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !categoryId || !amountRupees || amountRupees <= 0) return;

    const netPaise = rupeesToPaise(Number(amountRupees));
    const taxPaise = taxRupees ? rupeesToPaise(Number(taxRupees)) : 0;
    const totalPaise = netPaise + taxPaise;

    createMutation.mutate({
      title,
      categoryId,
      branchId: formBranchId || currentBranch?._id,
      amountPaise: netPaise,
      taxAmountPaise: taxPaise,
      totalAmountPaise: totalPaise,
      paymentMethod,
      vendorName: vendorName || undefined,
      vendorInvoiceNumber: vendorInvoiceNumber || undefined,
      expenseDate,
      notes: notes || undefined
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
      case 'paid':
        return <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">Approved</Badge>;
      case 'submitted':
        return <Badge className="bg-amber-50 text-amber-700 border-amber-200">Pending Review</Badge>;
      case 'rejected':
        return <Badge className="bg-rose-50 text-rose-700 border-rose-200">Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Income & Expenses"
        description="Manage clinic disbursements, vendor payments, tax deductions and automated ledger journal postings"
        breadcrumbs={[
          { label: 'Clinic', to: '/clinic/dashboard' },
          { label: 'Finance', to: '/clinic/finance/dashboard' },
          { label: 'Expenses', to: '/clinic/finance/expenses' }
        ]}
        actions={
          <Button
            onClick={() => setIsRecordModalOpen(true)}
            size="sm"
            className="gap-1.5 bg-[#233876] hover:bg-[#1B2C60] text-white"
          >
            <Plus className="w-4 h-4" />
            Record Expense
          </Button>
        }
      />

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Approved Expenses</span>
            <h3 className="text-2xl font-bold tracking-tight text-slate-900 mt-2">
              {formatPaise(statsData?.totalApprovedPaise || 0)}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Disbursed across selected branch</p>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Pending Approvals</span>
            <h3 className="text-2xl font-bold tracking-tight text-amber-600 mt-2">
              {formatPaise(statsData?.pendingApprovalAmountPaise || 0)}
            </h3>
            <p className="text-xs text-slate-500 mt-1">{statsData?.pendingApprovalCount || 0} bills awaiting review</p>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Input GST / Tax Paid</span>
            <h3 className="text-2xl font-bold tracking-tight text-slate-900 mt-2">
              {formatPaise(statsData?.totalTaxPaidPaise || 0)}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Eligible for GST tax input credit</p>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Recorded Bills</span>
            <h3 className="text-2xl font-bold tracking-tight text-slate-900 mt-2">
              {statsData?.totalBillsCount || 0}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Operating expense items</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search expense, vendor, bill #..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              />
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              >
                <option value="all">All Statuses</option>
                <option value="submitted">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>

              {/* Category Filter */}
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              >
                <option value="all">All Categories</option>
                {categories.map((c: any) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>

              {/* Payment Mode */}
              <select
                value={paymentMethodFilter}
                onChange={(e) => setPaymentMethodFilter(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              >
                <option value="all">All Modes</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="cheque">Cheque</option>
              </select>

              {/* Branch Filter */}
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              >
                <option value="all">All Branches</option>
                {branches?.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Expenses Table */}
      <Card className="border border-slate-200 bg-white shadow-xs rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/75 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Expense #</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Title & Category</th>
                <th className="px-5 py-3.5">Vendor / Bill #</th>
                <th className="px-5 py-3.5">Payment Mode</th>
                <th className="px-5 py-3.5 text-right">Amount (Excl. Tax)</th>
                <th className="px-5 py-3.5 text-right">GST / Tax</th>
                <th className="px-5 py-3.5 text-right">Total Disbursed</th>
                <th className="px-5 py-3.5 text-center">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="px-5 py-10 text-center text-slate-400">
                    Loading expenses...
                  </td>
                </tr>
              ) : expensesData?.data && expensesData.data.length > 0 ? (
                expensesData.data.map((exp: any) => (
                  <tr key={exp._id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3.5 font-mono font-medium text-[#233876]">{exp.expenseNumber}</td>
                    <td className="px-5 py-3.5 text-slate-600">{formatDate(exp.expenseDate)}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{exp.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {exp.categoryId?.name || exp.categoryName || 'General'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-800">{exp.vendorName || '—'}</p>
                      {exp.vendorInvoiceNumber && (
                        <p className="text-[11px] font-mono text-slate-400">Bill: {exp.vendorInvoiceNumber}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="uppercase text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                        {exp.paymentMethod.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-700">{formatPaise(exp.amountPaise)}</td>
                    <td className="px-5 py-3.5 text-right text-slate-500">{formatPaise(exp.taxAmountPaise || 0)}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-slate-900">
                      {formatPaise(exp.totalAmountPaise)}
                    </td>
                    <td className="px-5 py-3.5 text-center">{getStatusBadge(exp.status)}</td>
                    <td className="px-5 py-3.5 text-right">
                      {exp.status === 'submitted' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => approveMutation.mutate(exp._id)}
                            disabled={approveMutation.isPending}
                            className="h-7 px-2 text-[11px] text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100"
                          >
                            <Check className="w-3 h-3 mr-1" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRejectingExpenseId(exp._id)}
                            className="h-7 px-2 text-[11px] text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100"
                          >
                            <X className="w-3 h-3 mr-1" />
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {exp.status === 'approved' ? 'Journal Posted' : 'Closed'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} className="px-5 py-12 text-center text-slate-400">
                    No expense records found matching current criteria
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Record Expense Modal */}
      <Dialog open={isRecordModalOpen} onOpenChange={setIsRecordModalOpen}>
        <DialogContent className="max-w-md bg-white rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Record Clinic Expense</DialogTitle>
            <DialogDescription className="text-slate-500 text-xs">
              Disbursements approved here automatically create double-entry journal postings to the corresponding cash/bank and expense ledgers.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4 py-2">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Expense Title / Description *</label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Clinic electricity bill, Gloves & sanitizers"
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Category *</label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-slate-200 text-xs bg-white text-slate-800 focus:ring-1 focus:ring-[#233876]"
                >
                  <option value="">Select Category</option>
                  {categories.map((c: any) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Branch *</label>
                <select
                  value={formBranchId}
                  onChange={(e) => setFormBranchId(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-slate-200 text-xs bg-white text-slate-800 focus:ring-1 focus:ring-[#233876]"
                >
                  {branches?.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Net Amount (₹) *</label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value ? parseFloat(e.target.value) : '')}
                  placeholder="0.00"
                  className="text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">GST / Tax Amount (₹)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={taxRupees}
                  onChange={(e) => setTaxRupees(e.target.value ? parseFloat(e.target.value) : '')}
                  placeholder="0.00"
                  className="text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-slate-200 text-xs bg-white text-slate-800 focus:ring-1 focus:ring-[#233876]"
                >
                  <option value="bank_transfer">Bank Transfer (NEFT/RTGS)</option>
                  <option value="cash">Cash in Hand</option>
                  <option value="upi">UPI / QR</option>
                  <option value="card">Debit / Credit Card</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Expense Date</label>
                <Input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Vendor / Payee</label>
                <Input
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  placeholder="e.g. State Electricity Board"
                  className="text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Vendor Bill / Invoice #</label>
                <Input
                  value={vendorInvoiceNumber}
                  onChange={(e) => setVendorInvoiceNumber(e.target.value)}
                  placeholder="e.g. INV-2026-99"
                  className="text-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Notes / Remarks</label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes..."
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsRecordModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createMutation.isPending}
                className="bg-[#233876] hover:bg-[#1B2C60] text-white"
              >
                {createMutation.isPending ? 'Saving...' : 'Save & Submit'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reject Reason Dialog */}
      <Dialog open={!!rejectingExpenseId} onOpenChange={(open) => !open && setRejectingExpenseId(null)}>
        <DialogContent className="max-w-sm bg-white rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Reject Expense</DialogTitle>
            <DialogDescription className="text-slate-500 text-xs">
              State the reason for rejecting this expense claim.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Input
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Incorrect tax invoice attached"
              className="text-xs"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setRejectingExpenseId(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!rejectReason.trim() || rejectMutation.isPending}
              onClick={() => {
                if (rejectingExpenseId) {
                  rejectMutation.mutate({ id: rejectingExpenseId, reason: rejectReason.trim() });
                }
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

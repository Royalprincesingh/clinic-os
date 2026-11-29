import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  IndianRupee,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  X
} from 'lucide-react';
import { api } from '@/api';
import { formatPaise, rupeesToPaise, formatDate, formatDateTime } from '@/utils/formatters';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export default function RefundsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = React.useState(1);
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [search, setSearch] = React.useState('');

  const [isRequestModalOpen, setIsRequestModalOpen] = React.useState(false);
  const [invoiceId, setInvoiceId] = React.useState('');
  const [patientId, setPatientId] = React.useState('');
  const [amountRupees, setAmountRupees] = React.useState<number | ''>('');
  const [reason, setReason] = React.useState('');
  const [refundMethod, setRefundMethod] = React.useState('cash');

  const { data: refundsData, isLoading, refetch } = useQuery({
    queryKey: ['refunds-list', page],
    queryFn: () => api.listRefunds({ page, limit: 20 })
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.approveRefund(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['refunds-list'] });
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] });
    }
  });

  const processMutation = useMutation({
    mutationFn: (id: string) => api.processRefund(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['refunds-list'] });
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] });
    }
  });

  const requestMutation = useMutation({
    mutationFn: (payload: any) => api.requestRefund(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['refunds-list'] });
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] });
      setIsRequestModalOpen(false);
      setInvoiceId('');
      setPatientId('');
      setAmountRupees('');
      setReason('');
    }
  });

  const refunds: any[] = refundsData?.data || [];
  const filteredRefunds = refunds.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchReason = r.reason?.toLowerCase().includes(q);
      const matchNumber = r.refundNumber?.toLowerCase().includes(q);
      if (!matchReason && !matchNumber) return false;
    }
    return true;
  });

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceId || !patientId || !amountRupees || amountRupees <= 0) return;

    requestMutation.mutate({
      invoiceId,
      patientId,
      refundAmount: Number(amountRupees),
      reason,
      refundMethod
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Refunds"
        description="Manage patient bill refunds, service cancellations, approval workflows and disbursement processing"
        breadcrumbs={[
          { label: 'Clinic', to: '/clinic/dashboard' },
          { label: 'Finance', to: '/clinic/finance/dashboard' },
          { label: 'Refunds', to: '/clinic/finance/refunds' }
        ]}
        actions={
          <Button
            size="sm"
            onClick={() => setIsRequestModalOpen(true)}
            className="gap-1.5 bg-[#233876] hover:bg-[#1B2C60] text-white"
          >
            <Plus className="w-4 h-4" />
            Request Refund
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search refund #, reason..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              >
                <option value="all">All Statuses</option>
                <option value="requested">Requested</option>
                <option value="approved">Approved</option>
                <option value="completed">Completed</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Refunds Table */}
      <Card className="border border-slate-200 bg-white shadow-xs rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/75 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Refund #</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Invoice ID</th>
                <th className="px-5 py-3.5">Reason</th>
                <th className="px-5 py-3.5">Payment Mode</th>
                <th className="px-5 py-3.5 text-right">Refund Amount</th>
                <th className="px-5 py-3.5 text-center">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    Loading refunds...
                  </td>
                </tr>
              ) : filteredRefunds.length > 0 ? (
                filteredRefunds.map((r: any) => (
                  <tr key={r._id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3.5 font-mono font-medium text-[#233876]">
                      {r.refundNumber || 'REF-' + r._id.slice(-6).toUpperCase()}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{formatDate(r.createdAt)}</td>
                    <td className="px-5 py-3.5 font-mono text-slate-600">
                      {r.invoiceId ? (typeof r.invoiceId === 'string' ? r.invoiceId.slice(-8) : r.invoiceId.invoiceNumber || 'INV') : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 max-w-xs truncate">{r.reason || 'Patient refund'}</td>
                    <td className="px-5 py-3.5">
                      <span className="uppercase text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                        {r.refundMethod || 'cash'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-rose-600">
                      {formatPaise(r.refundAmountPaise || (r.refundAmount ? r.refundAmount * 100 : 0))}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <Badge
                        variant="outline"
                        className={
                          r.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                            : r.status === 'approved'
                            ? 'bg-blue-50 text-blue-700 border-blue-200 text-[10px]'
                            : r.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200 text-[10px]'
                            : 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]'
                        }
                      >
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {r.status === 'requested' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => approveMutation.mutate(r._id)}
                          disabled={approveMutation.isPending}
                          className="h-7 px-2 text-[11px] text-blue-700 bg-blue-50 border-blue-200 hover:bg-blue-100"
                        >
                          Approve
                        </Button>
                      )}
                      {r.status === 'approved' && (
                        <Button
                          size="sm"
                          onClick={() => processMutation.mutate(r._id)}
                          disabled={processMutation.isPending}
                          className="h-7 px-2 text-[11px] bg-emerald-700 hover:bg-emerald-800 text-white"
                        >
                          Disburse / Settle
                        </Button>
                      )}
                      {r.status === 'completed' && (
                        <span className="text-[11px] text-emerald-600 font-medium">Settled</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    No refund records found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Request Refund Modal */}
      <Dialog open={isRequestModalOpen} onOpenChange={setIsRequestModalOpen}>
        <DialogContent className="max-w-md bg-white rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Initiate Patient Refund</DialogTitle>
            <DialogDescription className="text-slate-500 text-xs">
              Requires administrative review before fund disbursement from cash or bank accounts.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRequestSubmit} className="space-y-4 py-2">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Invoice ID / Number *</label>
              <Input
                required
                value={invoiceId}
                onChange={(e) => setInvoiceId(e.target.value)}
                placeholder="Target Invoice ID"
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Patient ID *</label>
              <Input
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                placeholder="Patient ID"
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Refund Amount (₹) *</label>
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
                <label className="text-xs font-medium text-slate-700 block mb-1">Disbursement Mode</label>
                <select
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-slate-200 text-xs bg-white text-slate-800 focus:ring-1 focus:ring-[#233876]"
                >
                  <option value="cash">Cash in Hand</option>
                  <option value="bank_transfer">Bank Transfer (NEFT/UPI)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Refund Reason *</label>
              <Input
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Cancelled consultation, Overbilled procedure"
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsRequestModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={requestMutation.isPending}
                className="bg-[#233876] hover:bg-[#1B2C60] text-white"
              >
                {requestMutation.isPending ? 'Submitting...' : 'Submit Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

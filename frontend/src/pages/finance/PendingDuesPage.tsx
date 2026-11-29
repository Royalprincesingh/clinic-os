import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Filter,
  IndianRupee,
  Phone,
  Receipt,
  Search,
  User,
  MessageSquare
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
import { WhatsAppShareModal, type WhatsAppShareData } from '@/components/common/WhatsAppShareModal';

export default function PendingDuesPage() {
  const queryClient = useQueryClient();
  const { activeBranchId, branches } = useClinicStore();
  const currentBranch = branches.find((b) => b._id === activeBranchId || b.branchId === activeBranchId) || branches[0];

  const [selectedBranchId, setSelectedBranchId] = React.useState<string>('all');
  const [selectedBucket, setSelectedBucket] = React.useState<string>('all');
  const [search, setSearch] = React.useState('');

  // Collect Due Modal State
  const [collectingPatient, setCollectingPatient] = React.useState<any | null>(null);
  const [collectAmountRupees, setCollectAmountRupees] = React.useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = React.useState('cash');
  const [transactionRef, setTransactionRef] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [whatsAppData, setWhatsAppData] = React.useState<WhatsAppShareData | null>(null);

  const effectiveBranchId = selectedBranchId === 'all' ? undefined : selectedBranchId;

  const { data: duesData, isLoading, refetch } = useQuery({
    queryKey: ['pending-dues', effectiveBranchId],
    queryFn: () => api.getPendingDues(effectiveBranchId)
  });

  const collectMutation = useMutation({
    mutationFn: (payload: any) => api.collectPendingDue(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-dues'] });
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] });
      setCollectingPatient(null);
      setCollectAmountRupees('');
      setTransactionRef('');
      setNotes('');
    }
  });

  const handleCollectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingPatient || !collectAmountRupees || collectAmountRupees <= 0) return;

    collectMutation.mutate({
      patientId: collectingPatient.patientId,
      branchId: effectiveBranchId || currentBranch?._id,
      amount: Number(collectAmountRupees),
      method: paymentMethod,
      transactionReference: transactionRef || undefined,
      notes: notes || undefined
    });
  };

  // Filter patients by bucket and search
  const patientsList: any[] = duesData?.patients || [];
  const filteredPatients = patientsList.filter((p) => {
    if (selectedBucket !== 'all' && p.ageingBucket !== selectedBucket) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = p.patientName?.toLowerCase().includes(q);
      const matchUhid = p.patientUhid?.toLowerCase().includes(q);
      const matchPhone = p.patientMobile?.includes(q);
      if (!matchName && !matchUhid && !matchPhone) return false;
    }
    return true;
  });

  const buckets = duesData?.buckets || {
    days0_30: 0,
    days31_60: 0,
    days61_90: 0,
    days90Plus: 0
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Pending Patient Dues"
        description="Accounts receivable ageing analysis, patient outstanding balances, and settlement collection"
        breadcrumbs={[
          { label: 'Clinic', to: '/clinic/dashboard' },
          { label: 'Finance', to: '/clinic/finance/dashboard' },
          { label: 'Pending Dues', to: '/clinic/finance/pending-dues' }
        ]}
        actions={
          <div className="flex items-center gap-2">
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#233876]"
            >
              <option value="all">All Branches</option>
              {branches?.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Ageing Buckets Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Outstanding */}
        <Card
          onClick={() => setSelectedBucket('all')}
          className={`cursor-pointer border bg-white shadow-xs rounded-xl transition-all ${
            selectedBucket === 'all' ? 'ring-2 ring-[#233876] border-transparent' : 'border-slate-200'
          }`}
        >
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Receivables</span>
            <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
              {formatPaise(duesData?.totalOutstandingPaise || 0)}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">{patientsList.length} total debtor patients</p>
          </CardContent>
        </Card>

        {/* 0-30 Days */}
        <Card
          onClick={() => setSelectedBucket('0_30')}
          className={`cursor-pointer border bg-white shadow-xs rounded-xl transition-all ${
            selectedBucket === '0_30' ? 'ring-2 ring-emerald-600 border-transparent' : 'border-slate-200'
          }`}
        >
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider">0 – 30 Days</span>
            <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
              {formatPaise(buckets.days0_30 || 0)}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">Current billing cycle</p>
          </CardContent>
        </Card>

        {/* 31-60 Days */}
        <Card
          onClick={() => setSelectedBucket('31_60')}
          className={`cursor-pointer border bg-white shadow-xs rounded-xl transition-all ${
            selectedBucket === '31_60' ? 'ring-2 ring-blue-600 border-transparent' : 'border-slate-200'
          }`}
        >
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">31 – 60 Days</span>
            <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
              {formatPaise(buckets.days31_60 || 0)}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">1 month overdue</p>
          </CardContent>
        </Card>

        {/* 61-90 Days */}
        <Card
          onClick={() => setSelectedBucket('61_90')}
          className={`cursor-pointer border bg-white shadow-xs rounded-xl transition-all ${
            selectedBucket === '61_90' ? 'ring-2 ring-amber-600 border-transparent' : 'border-slate-200'
          }`}
        >
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider">61 – 90 Days</span>
            <h3 className="text-xl font-bold tracking-tight text-amber-700 mt-1">
              {formatPaise(buckets.days61_90 || 0)}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">2 months overdue</p>
          </CardContent>
        </Card>

        {/* 90+ Days */}
        <Card
          onClick={() => setSelectedBucket('90_plus')}
          className={`cursor-pointer border bg-white shadow-xs rounded-xl transition-all ${
            selectedBucket === '90_plus' ? 'ring-2 ring-rose-600 border-transparent' : 'border-slate-200'
          }`}
        >
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider">90+ Days</span>
            <h3 className="text-xl font-bold tracking-tight text-rose-600 mt-1">
              {formatPaise(buckets.days90Plus || 0)}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">Critical debt risk</p>
          </CardContent>
        </Card>
      </div>

      {/* Patients Dues Table */}
      <Card className="border border-slate-200 bg-white shadow-xs rounded-xl overflow-hidden">
        <CardHeader className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by patient name, UHID, mobile..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#233876]"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">
              Showing <span className="font-semibold text-slate-800">{filteredPatients.length}</span> patient(s)
            </span>
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/75 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Patient Details</th>
                <th className="px-5 py-3.5">Mobile</th>
                <th className="px-5 py-3.5">Oldest Invoice Date</th>
                <th className="px-5 py-3.5">Ageing Bracket</th>
                <th className="px-5 py-3.5 text-right">Total Invoiced</th>
                <th className="px-5 py-3.5 text-right">Total Paid</th>
                <th className="px-5 py-3.5 text-right">Outstanding Due</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    Loading pending dues...
                  </td>
                </tr>
              ) : filteredPatients.length > 0 ? (
                filteredPatients.map((patient: any) => (
                  <tr key={patient.patientId} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{patient.patientName}</p>
                      <p className="text-[11px] font-mono text-slate-400">{patient.patientUhid || 'UHID —'}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 font-mono">
                      {patient.patientMobile || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {patient.oldestInvoiceDate ? formatDate(patient.oldestInvoiceDate) : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant="outline"
                        className={
                          patient.ageingBucket === '90_plus'
                            ? 'bg-rose-50 text-rose-700 border-rose-200 text-[10px]'
                            : patient.ageingBucket === '61_90'
                            ? 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]'
                            : patient.ageingBucket === '31_60'
                            ? 'bg-blue-50 text-blue-700 border-blue-200 text-[10px]'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                        }
                      >
                        {patient.ageingBucket?.replace('_', ' ') || '0-30 days'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-700">
                      {formatPaise(patient.totalBilledPaise || 0)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-emerald-600">
                      {formatPaise(patient.totalPaidPaise || 0)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-amber-700">
                      {formatPaise(patient.totalOutstandingPaise || 0)}
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-1 whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setWhatsAppData({
                            patientName: patient.patientName,
                            patientMobile: patient.patientMobile,
                            invoiceNumber: patient.oldestInvoiceNumber || 'DUES',
                            totalAmountPaise: patient.totalBilledPaise,
                            paidAmountPaise: patient.totalPaidPaise,
                            dueAmountPaise: patient.totalOutstandingPaise,
                            type: 'due_reminder'
                          })
                        }
                        className="h-7 px-2 text-xs text-[#25D366] hover:bg-[#25D366]/10"
                      >
                        <MessageSquare className="w-3.5 h-3.5 mr-1" />
                        WhatsApp
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setCollectingPatient(patient);
                          setCollectAmountRupees(patient.totalOutstandingPaise / 100);
                        }}
                        className="h-7 px-2.5 text-xs bg-[#233876] hover:bg-[#1B2C60] text-white"
                      >
                        Collect Due
                      </Button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    No outstanding patient dues matching current filter
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Collect Payment Modal */}
      <Dialog open={!!collectingPatient} onOpenChange={(open) => !open && setCollectingPatient(null)}>
        <DialogContent className="max-w-md bg-white rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Collect Patient Outstanding Due</DialogTitle>
            <DialogDescription className="text-slate-500 text-xs">
              Record receipt towards outstanding balance for{' '}
              <span className="font-semibold text-slate-800">{collectingPatient?.patientName}</span> (Total Due:{' '}
              {formatPaise(collectingPatient?.totalOutstandingPaise || 0)}).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCollectSubmit} className="space-y-4 py-2">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Collection Amount (₹) *</label>
              <Input
                type="number"
                step="0.01"
                required
                value={collectAmountRupees}
                onChange={(e) => setCollectAmountRupees(e.target.value ? parseFloat(e.target.value) : '')}
                placeholder="0.00"
                className="text-xs"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Can be full or partial settlement against unpaid bills.
              </span>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Payment Method *</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full h-9 px-3 rounded-md border border-slate-200 text-xs bg-white text-slate-800 focus:ring-1 focus:ring-[#233876]"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI / QR Code</option>
                <option value="card">Credit / Debit Card</option>
                <option value="bank_transfer">Direct Bank Transfer</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Transaction Ref #</label>
              <Input
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="UPI UTR, Card Auth Code, or Cheque #"
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Notes</label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional receipt notes..."
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setCollectingPatient(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={collectMutation.isPending}
                className="bg-[#233876] hover:bg-[#1B2C60] text-white"
              >
                {collectMutation.isPending ? 'Processing...' : 'Confirm Receipt & Print'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* WhatsApp Due Reminder Modal */}
      <WhatsAppShareModal
        isOpen={!!whatsAppData}
        onClose={() => setWhatsAppData(null)}
        data={whatsAppData}
      />
    </div>
  );
}

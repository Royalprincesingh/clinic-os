import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  DollarSign,
  FileSpreadsheet,
  IndianRupee,
  Layers,
  Lock,
  Printer,
  RefreshCw,
  Wallet
} from 'lucide-react';
import { api } from '@/api';
import { formatPaise, rupeesToPaise, formatDate, formatDateTime } from '@/utils/formatters';
import { useClinicStore } from '@/stores/clinicStore';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

const CURRENCY_DENOMINATIONS = [
  { label: '₹2,000 Notes', value: 2000 },
  { label: '₹500 Notes', value: 500 },
  { label: '₹200 Notes', value: 200 },
  { label: '₹100 Notes', value: 100 },
  { label: '₹50 Notes', value: 50 },
  { label: '₹20 Notes', value: 20 },
  { label: '₹10 Notes', value: 10 },
  { label: '₹5 Notes', value: 5 },
  { label: 'Coins (Total ₹)', value: 1 }
];

export default function DayClosingPage() {
  const queryClient = useQueryClient();
  const { clinicName, activeBranchId, branches } = useClinicStore();
  const currentBranch = branches.find((b) => b._id === activeBranchId || b.branchId === activeBranchId) || branches[0];
  const currentClinic = { name: clinicName };

  const [selectedBranchId, setSelectedBranchId] = React.useState<string>(
    currentBranch?._id || ''
  );
  const [closingDate, setClosingDate] = React.useState<string>(
    new Date().toISOString().split('T')[0] || ''
  );

  // Denominations count state: { [value]: count }
  const [counts, setCounts] = React.useState<Record<number, number>>({
    2000: 0,
    500: 0,
    200: 0,
    100: 0,
    50: 0,
    20: 0,
    10: 0,
    5: 0,
    1: 0
  });

  const [handoverTo, setHandoverTo] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [isSuccessMessageVisible, setIsSuccessMessageVisible] = React.useState(false);

  // Calculate counted physical cash
  const actualCashRupees = CURRENCY_DENOMINATIONS.reduce((sum, d) => {
    return sum + (counts[d.value] || 0) * d.value;
  }, 0);
  const actualCashPaise = rupeesToPaise(actualCashRupees);

  // Fetch Current Cashbook status for Expected Cash Balance
  const { data: cashbookData, isLoading: isLoadingExpected } = useQuery({
    queryKey: ['day-closing-expected', selectedBranchId, closingDate],
    queryFn: () =>
      api.getCashbook({
        branchId: selectedBranchId || undefined,
        fromDate: closingDate,
        toDate: closingDate
      })
  });

  // Fetch Past Closings
  const { data: pastClosingsData, isLoading: isLoadingClosings } = useQuery({
    queryKey: ['past-cash-closings'],
    queryFn: () => api.listCashClosings({ page: 1, limit: 10 })
  });

  const expectedCashPaise = cashbookData?.closingBalancePaise || 0;
  const variancePaise = actualCashPaise - expectedCashPaise;

  const submitClosingMutation = useMutation({
    mutationFn: (payload: any) => api.createCashClosing(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['past-cash-closings'] });
      queryClient.invalidateQueries({ queryKey: ['cashbook'] });
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] });
      setIsSuccessMessageVisible(true);
      setTimeout(() => setIsSuccessMessageVisible(false), 5000);
      // Reset form
      setCounts({ 2000: 0, 500: 0, 200: 0, 100: 0, 50: 0, 20: 0, 10: 0, 5: 0, 1: 0 });
      setNotes('');
    }
  });

  const handleCountChange = (value: number, rawInput: string) => {
    const parsed = parseInt(rawInput, 10);
    setCounts((prev) => ({
      ...prev,
      [value]: isNaN(parsed) || parsed < 0 ? 0 : parsed
    }));
  };

  const handleSubmitClosing = (e: React.FormEvent) => {
    e.preventDefault();
    submitClosingMutation.mutate({
      branchId: selectedBranchId || currentBranch?._id,
      closingDate,
      countedCashPaise: actualCashPaise,
      expectedCashPaise,
      variancePaise,
      denominations: counts,
      handoverTo: handoverTo || undefined,
      notes: notes || undefined
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Day Cash Closing"
        description="End-of-day physical cash verification, denomination counting, drawer reconciliation and sign-off"
        breadcrumbs={[
          { label: 'Clinic', to: '/clinic/dashboard' },
          { label: 'Finance', to: '/clinic/finance/dashboard' },
          { label: 'Day Closing', to: '/clinic/finance/day-closing' }
        ]}
      />

      {isSuccessMessageVisible && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>Day closing has been successfully recorded and locked in the audit log.</span>
        </div>
      )}

      {/* Main Closing Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Denomination Counter (2 Cols) */}
        <Card className="lg:col-span-2 border border-slate-200 bg-white shadow-xs rounded-xl">
          <CardHeader className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-slate-900">Currency Denomination Sheet</CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Count notes and coins physically present in the clinic drawer
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Closing Date:</span>
              <input
                type="date"
                value={closingDate}
                onChange={(e) => setClosingDate(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              />
            </div>
          </CardHeader>
          <CardContent className="p-5">
            <form onSubmit={handleSubmitClosing} className="space-y-4">
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                <div className="grid grid-cols-12 bg-slate-50/75 p-3 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <div className="col-span-5">Denomination</div>
                  <div className="col-span-3 text-center">Count / Pieces</div>
                  <div className="col-span-4 text-right">Subtotal (₹)</div>
                </div>

                {CURRENCY_DENOMINATIONS.map((d) => {
                  const pieceCount = counts[d.value] || 0;
                  const lineTotalRupees = pieceCount * d.value;

                  return (
                    <div key={d.value} className="grid grid-cols-12 p-2.5 items-center hover:bg-slate-50/50 text-xs">
                      <div className="col-span-5 font-medium text-slate-800">{d.label}</div>
                      <div className="col-span-3 flex justify-center">
                        <input
                          type="number"
                          min="0"
                          value={pieceCount === 0 ? '' : pieceCount}
                          onChange={(e) => handleCountChange(d.value, e.target.value)}
                          placeholder="0"
                          className="w-20 text-center py-1 px-2 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-[#233876]"
                        />
                      </div>
                      <div className="col-span-4 text-right font-mono font-semibold text-slate-900">
                        {lineTotalRupees.toLocaleString('en-IN', {
                          style: 'currency',
                          currency: 'INR',
                          maximumFractionDigits: 0
                        })}
                      </div>
                    </div>
                  );
                })}

                <div className="grid grid-cols-12 p-3 bg-slate-50/90 items-center text-xs font-bold border-t border-slate-200">
                  <div className="col-span-5 text-slate-900 uppercase">Total Physical Cash Counted</div>
                  <div className="col-span-3 text-center text-slate-500 font-normal">
                    {Object.values(counts).reduce((s, c) => s + c, 0)} pieces
                  </div>
                  <div className="col-span-4 text-right font-mono text-base text-[#233876]">
                    {actualCashRupees.toLocaleString('en-IN', {
                      style: 'currency',
                      currency: 'INR',
                      maximumFractionDigits: 0
                    })}
                  </div>
                </div>
              </div>

              {/* Handover & Notes Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Handed Over To</label>
                  <Input
                    value={handoverTo}
                    onChange={(e) => setHandoverTo(e.target.value)}
                    placeholder="e.g. Clinic Owner / Night Manager"
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Closing Notes / Discrepancy Reason</label>
                  <Input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Rounded coins shortage, verified with till"
                    className="text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  disabled={submitClosingMutation.isPending}
                  className="bg-[#233876] hover:bg-[#1B2C60] text-white gap-2"
                >
                  <Lock className="w-4 h-4" />
                  {submitClosingMutation.isPending ? 'Verifying & Saving...' : 'Lock & Save Day Closing'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* System Reconciliation Summary Widget (1 Col) */}
        <div className="space-y-4">
          <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
            <CardHeader className="p-5 pb-2 border-b border-slate-100">
              <CardTitle className="text-sm font-bold text-slate-900">System Cash Reconciliation</CardTitle>
              <CardDescription className="text-xs text-slate-500">Live comparison with database transactions</CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium">Physical Cash Counted</span>
                  <span className="font-bold text-slate-900">{formatPaise(actualCashPaise)}</span>
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium">System Expected Cash</span>
                  <span className="font-bold text-slate-900">{formatPaise(expectedCashPaise)}</span>
                </div>

                <div className="h-px bg-slate-100" />

                {/* Variance Display */}
                <div className="p-3 rounded-lg border flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Closing Variance</p>
                    <p className="text-[11px] text-slate-400">
                      {variancePaise === 0
                        ? 'Exact match between drawer & books'
                        : variancePaise > 0
                        ? 'Cash drawer has excess cash'
                        : 'Cash drawer has a cash deficit'}
                    </p>
                  </div>
                  <div>
                    {variancePaise === 0 ? (
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">Balanced (₹0)</Badge>
                    ) : variancePaise > 0 ? (
                      <Badge className="bg-blue-50 text-blue-700 border-blue-200">
                        Surplus +{formatPaise(variancePaise)}
                      </Badge>
                    ) : (
                      <Badge className="bg-rose-50 text-rose-700 border-rose-200">
                        Shortage -{formatPaise(Math.abs(variancePaise))}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 border border-slate-100 space-y-1.5">
                <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Clinic Audit Trail
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Saving this closing locks the session, archives currency denominations, and records the closing timestamp
                  in accordance with double-entry audit standards.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Past Day Closings Table */}
      <Card className="border border-slate-200 bg-white shadow-xs rounded-xl overflow-hidden">
        <CardHeader className="p-5 border-b border-slate-100">
          <CardTitle className="text-sm font-bold text-slate-900">Recent Day Closing History</CardTitle>
          <CardDescription className="text-xs text-slate-500">
            Audit record of drawer closings, variances, and handover personnel
          </CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/75 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Closing Date</th>
                <th className="px-5 py-3">Closed At</th>
                <th className="px-5 py-3 text-right">Counted Cash</th>
                <th className="px-5 py-3 text-right">Expected Cash</th>
                <th className="px-5 py-3 text-center">Variance</th>
                <th className="px-5 py-3">Handover To</th>
                <th className="px-5 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoadingClosings ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Loading past closings...
                  </td>
                </tr>
              ) : pastClosingsData?.data && pastClosingsData.data.length > 0 ? (
                pastClosingsData.data.map((c: any) => (
                  <tr key={c._id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3 font-medium text-slate-900">{formatDate(c.closingDate || c.createdAt)}</td>
                    <td className="px-5 py-3 text-slate-500">{formatDateTime(c.createdAt)}</td>
                    <td className="px-5 py-3 text-right font-medium text-slate-900">
                      {formatPaise(c.countedCashPaise || c.actualCashPaise || 0)}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-700">
                      {formatPaise(c.expectedCashPaise || 0)}
                    </td>
                    <td className="px-5 py-3 text-center">
                      {(c.variancePaise || 0) === 0 ? (
                        <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">Balanced</Badge>
                      ) : (c.variancePaise || 0) > 0 ? (
                        <Badge className="bg-blue-50 text-blue-700 border-blue-200 text-[10px]">
                          +{formatPaise(c.variancePaise)}
                        </Badge>
                      ) : (
                        <Badge className="bg-rose-50 text-rose-700 border-rose-200 text-[10px]">
                          -{formatPaise(Math.abs(c.variancePaise))}
                        </Badge>
                      )}
                    </td>
                    <td className="px-5 py-3 text-slate-700">{c.handoverTo || '—'}</td>
                    <td className="px-5 py-3 text-slate-500 max-w-xs truncate">{c.notes || '—'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    No day closing records logged yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

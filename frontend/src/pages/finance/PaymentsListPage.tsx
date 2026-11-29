import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  IndianRupee,
  Printer,
  Receipt,
  Search,
  Wallet,
  AlertTriangle,
  Lock,
  Unlock,
  Coins,
  ArrowDownRight,
  ArrowUpRight,
  FileSpreadsheet,
  Check,
  X
} from 'lucide-react';
import { api, type CashSessionRecord, type CashClosingRecord } from '@/api';
import { formatPaise, rupeesToPaise, formatDate, formatDateTime } from '@/utils/formatters';
import { useClinicStore } from '@/stores/clinicStore';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

const CURRENCY_DENOMINATIONS = [
  { label: '₹2,000 Notes', value: 2000 },
  { label: '₹500 Notes', value: 500 },
  { label: '₹200 Notes', value: 200 },
  { label: '₹100 Notes', value: 100 },
  { label: '₹50 Notes', value: 50 },
  { label: '₹20 Notes', value: 20 },
  { label: '₹10 Notes', value: 10 },
  { label: 'Coins (Total ₹)', value: 1 }
];

export default function PaymentsListPage() {
  const queryClient = useQueryClient();
  const { clinicName, activeBranchId, branches } = useClinicStore();
  const currentBranch = branches.find((b) => b._id === activeBranchId || b.branchId === activeBranchId) || branches[0];

  const [activeTab, setActiveTab] = React.useState<
    'all' | 'cash' | 'upi' | 'card' | 'bank_transfer' | 'advance' | 'closing'
  >('all');
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');

  // Cash Closing Denomination Counter State
  const [counts, setCounts] = React.useState<Record<number, number>>({
    2000: 0,
    500: 0,
    200: 0,
    100: 0,
    50: 0,
    20: 0,
    10: 0,
    1: 0
  });

  // Modal States
  const [isOpenCounterModalOpen, setIsOpenCounterModalOpen] = React.useState(false);
  const [openingFloatRupees, setOpeningFloatRupees] = React.useState<number | ''>(2000);
  const [counterName, setCounterName] = React.useState('Main Cash Counter 1');

  const [discrepancyReason, setDiscrepancyReason] = React.useState('');
  const [selectedReceiptForPrint, setSelectedReceiptForPrint] = React.useState<any | null>(null);
  const [selectedClosingForPrint, setSelectedClosingForPrint] = React.useState<any | null>(null);

  // 1. Fetch Payments List
  const { data: paymentsData, isLoading: isLoadingPayments } = useQuery({
    queryKey: ['payments-list', page, currentBranch?._id],
    queryFn: () => api.listPayments({ page, limit: 50 })
  });

  // 2. Fetch Active Cash Sessions
  const { data: cashSessions = [], refetch: refetchSessions } = useQuery({
    queryKey: ['cash-sessions-list', currentBranch?._id],
    queryFn: () => api.listCashSessions()
  });

  // 3. Fetch Past Cash Closings
  const { data: closingsData, refetch: refetchClosings } = useQuery({
    queryKey: ['past-cash-closings', currentBranch?._id],
    queryFn: () => api.listCashClosings({ page: 1, limit: 20 })
  });

  const payments = paymentsData?.data || [];
  const pastClosings = closingsData?.data || [];

  // Active open cash session
  const activeSession = cashSessions.find((s) => s.status === 'open');

  // Counted Cash Calculation
  const countedCashRupees = CURRENCY_DENOMINATIONS.reduce((sum, d) => {
    return sum + (counts[d.value] || 0) * d.value;
  }, 0);
  const countedCashPaise = rupeesToPaise(countedCashRupees);

  // Expected Cash calculation from session
  const expectedCashPaise = activeSession?.expectedClosingCashPaise || (activeSession?.openingCashBalancePaise || 0);
  const discrepancyPaise = countedCashPaise - expectedCashPaise;

  // Mutations
  const openCounterMutation = useMutation({
    mutationFn: async () => {
      return api.openCashSession({
        counterName: counterName.trim(),
        openingCashBalancePaise: rupeesToPaise(Number(openingFloatRupees) || 0)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cash-sessions-list'] });
      setIsOpenCounterModalOpen(false);
      setOpeningFloatRupees(2000);
    }
  });

  const closeCounterMutation = useMutation({
    mutationFn: async () => {
      if (!activeSession) return;
      return api.closeCashSession(activeSession._id, countedCashPaise);
    },
    onSuccess: (closedSession) => {
      queryClient.invalidateQueries({ queryKey: ['cash-sessions-list'] });
      queryClient.invalidateQueries({ queryKey: ['past-cash-closings'] });
      setSelectedClosingForPrint(closedSession);
      // Reset denominations
      setCounts({ 2000: 0, 500: 0, 200: 0, 100: 0, 50: 0, 20: 0, 10: 0, 1: 0 });
      setDiscrepancyReason('');
    }
  });

  // Filter Payments
  const filteredPayments = payments.filter((p: any) => {
    if (activeTab === 'cash' && p.paymentMethod !== 'cash') return false;
    if (activeTab === 'upi' && p.paymentMethod !== 'upi') return false;
    if (activeTab === 'card' && p.paymentMethod !== 'card') return false;
    if (activeTab === 'bank_transfer' && p.paymentMethod !== 'bank_transfer') return false;
    if (activeTab === 'advance' && !p.isAdvance && p.paymentType !== 'advance') return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchReceipt = p.receiptNumber?.toLowerCase().includes(q);
      const matchPatient = p.patientName?.toLowerCase().includes(q) || p.patientId?.name?.toLowerCase().includes(q);
      const matchRef = p.transactionReference?.toLowerCase().includes(q);
      if (!matchReceipt && !matchPatient && !matchRef) return false;
    }
    return true;
  });

  const totalCollectedPaise = filteredPayments.reduce((sum: number, p: any) => sum + (p.amountPaise || 0), 0);

  const printDocument = () => {
    window.print();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Payments & Cash Counter Management"
        description="Monitor multi-mode patient collections, patient advances, and daily shift cash counter closings"
        actions={
          <div className="flex items-center gap-2">
            {!activeSession ? (
              <Button
                onClick={() => setIsOpenCounterModalOpen(true)}
                size="sm"
                className="bg-primary hover:bg-primary-hover text-white gap-1.5 shadow-sm"
              >
                <Unlock className="w-4 h-4" />
                Open Cash Counter
              </Button>
            ) : (
              <Button
                onClick={() => setActiveTab('closing')}
                size="sm"
                variant="outline"
                className="gap-1.5 border-success text-success bg-success/5"
              >
                <Clock className="w-4 h-4" />
                Active Counter: {activeSession.counterName}
              </Button>
            )}
          </div>
        }
      />

      {/* Tabs Row */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        {[
          { key: 'all', label: 'All Payments' },
          { key: 'cash', label: 'Cash' },
          { key: 'upi', label: 'UPI / QR' },
          { key: 'card', label: 'Card' },
          { key: 'bank_transfer', label: 'Bank Transfer' },
          { key: 'advance', label: 'Patient Advances' },
          { key: 'closing', label: 'Daily Cash Closing' }
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === tab.key
                ? 'bg-primary text-white shadow-xs'
                : 'text-ink-muted hover:text-ink hover:bg-ice-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1 TO 6: PAYMENTS LIST */}
      {activeTab !== 'closing' && (
        <div className="space-y-4">
          {/* Search Bar & Summary */}
          <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by receipt #, patient name, or transaction ref..."
                className="pl-9 bg-background border-border text-xs"
              />
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="text-ink-muted">Total Filtered:</span>
              <span className="text-sm font-bold text-ink">{formatPaise(totalCollectedPaise)}</span>
            </div>
          </div>

          {/* Payments Table */}
          <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Receipt #</th>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Patient</th>
                    <th className="py-3 px-4">Method / Mode</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoadingPayments ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-ink-muted">
                        Loading payment receipts...
                      </td>
                    </tr>
                  ) : filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-ink-muted">
                        <Receipt className="w-10 h-10 mx-auto text-ink-muted/40 mb-3" />
                        <p className="font-medium text-ink">No payment records found</p>
                        <p className="text-xs mt-1">Payments collected against billing invoices and advances appear here.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p: any) => (
                      <tr key={p._id} className="hover:bg-ice-50/50 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-primary text-xs">
                          {p.receiptNumber}
                        </td>
                        <td className="py-3 px-4 text-xs text-ink whitespace-nowrap">
                          {formatDateTime(p.createdAt || p.paymentDate)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-ink">{p.patientName || p.patientId?.name || 'Walk-in Patient'}</div>
                          {p.patientMobile && (
                            <div className="text-xs text-ink-muted">{p.patientMobile}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 capitalize text-xs">
                          <span className="font-semibold text-ink">{p.paymentMethod}</span>
                          {p.transactionReference && (
                            <div className="text-[11px] text-ink-muted font-mono">{p.transactionReference}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-bold text-ink whitespace-nowrap">
                          {formatPaise(p.amountPaise)}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={p.isAdvance ? 'info' : 'outline'}>
                            {p.isAdvance ? 'Advance' : 'Invoice Payment'}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedReceiptForPrint(p)}
                            className="text-primary hover:bg-accent h-7 px-2 text-xs"
                          >
                            <Printer className="w-3.5 h-3.5 mr-1" />
                            A5 Slip
                          </Button>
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

      {/* TAB 7: DAILY CASH COUNTER CLOSING */}
      {activeTab === 'closing' && (
        <div className="space-y-6">
          {/* Active Shift Card */}
          {activeSession ? (
            <Card className="border-border shadow-xs bg-surface overflow-hidden">
              <div className="bg-primary/5 p-4 border-b border-border flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-success/10 text-success flex items-center justify-center font-bold">
                    <Unlock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-ink text-base">Active Shift: {activeSession.counterName}</h4>
                    <p className="text-xs text-ink-muted">Opened at {formatDateTime(activeSession.openedAt)} by {activeSession.cashierNameSnapshot}</p>
                  </div>
                </div>
                <Badge variant="success">Counter Open</Badge>
              </div>

              <CardContent className="p-6 space-y-6">
                {/* Mathematical Cash Movement Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-background border border-border">
                    <span className="text-[11px] font-semibold text-ink-muted uppercase">1. Opening Cash Float</span>
                    <h4 className="text-xl font-bold text-ink mt-1">
                      {formatPaise(activeSession.openingCashBalancePaise)}
                    </h4>
                  </div>

                  <div className="p-4 rounded-xl bg-background border border-border">
                    <span className="text-[11px] font-semibold text-ink-muted uppercase">2. Cash Collections</span>
                    <h4 className="text-xl font-bold text-success mt-1">
                      {formatPaise(activeSession.cashReceiptPaise || 0)}
                    </h4>
                  </div>

                  <div className="p-4 rounded-xl bg-background border border-border">
                    <span className="text-[11px] font-semibold text-ink-muted uppercase">3. Cash Outflows / Exp</span>
                    <h4 className="text-xl font-bold text-danger mt-1">
                      {formatPaise((activeSession.cashExpensePaise || 0) + (activeSession.cashRefundPaise || 0))}
                    </h4>
                  </div>

                  <div className="p-4 rounded-xl bg-primary/10 border border-primary/20">
                    <span className="text-[11px] font-bold text-primary uppercase">Expected Closing Cash</span>
                    <h4 className="text-xl font-bold text-primary mt-1">
                      {formatPaise(expectedCashPaise)}
                    </h4>
                  </div>
                </div>

                {/* Physical Cash Denomination Calculator */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-ink text-sm flex items-center gap-1.5">
                        <Coins className="w-4 h-4 text-primary" />
                        Physical Cash Drawer Count (Denominations)
                      </h5>
                      <p className="text-xs text-ink-muted">Count physical cash notes in drawer to verify against expected amount</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-ink-muted font-medium">Counted Physical Total:</span>
                      <div className="text-xl font-bold text-ink">₹{countedCashRupees.toLocaleString('en-IN')}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-background p-4 rounded-xl border border-border">
                    {CURRENCY_DENOMINATIONS.map((denom) => (
                      <div key={denom.value} className="space-y-1">
                        <label className="text-[11px] font-semibold text-ink flex justify-between">
                          <span>{denom.label}</span>
                          <span className="text-ink-muted">₹{(counts[denom.value] || 0) * denom.value}</span>
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={counts[denom.value] || ''}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            setCounts((prev) => ({ ...prev, [denom.value]: val }));
                          }}
                          placeholder="0"
                          className="bg-surface border-border text-xs h-8"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Discrepancy Indicator & Mandatory Reason */}
                <div className="p-4 rounded-xl border border-border bg-surface flex flex-col md:flex-row items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-semibold text-ink-muted uppercase">Counter Variance (Discrepancy)</span>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-2xl font-bold text-ink">
                        {discrepancyPaise === 0 ? '₹0.00 (Balanced)' : formatPaise(Math.abs(discrepancyPaise))}
                      </span>
                      {discrepancyPaise === 0 ? (
                        <Badge variant="success">Exact Match</Badge>
                      ) : discrepancyPaise > 0 ? (
                        <Badge variant="warning">Cash Surplus (+{formatPaise(discrepancyPaise)})</Badge>
                      ) : (
                        <Badge variant="danger">Cash Shortage (-{formatPaise(Math.abs(discrepancyPaise))})</Badge>
                      )}
                    </div>
                  </div>

                  {discrepancyPaise !== 0 && (
                    <div className="flex-1 max-w-md w-full space-y-1">
                      <label className="text-xs font-semibold text-danger">Mandatory Discrepancy Explanation *</label>
                      <Input
                        value={discrepancyReason}
                        onChange={(e) => setDiscrepancyReason(e.target.value)}
                        placeholder="Provide reason for cash variance..."
                        className="border-danger/40 text-xs"
                      />
                    </div>
                  )}

                  <Button
                    onClick={() => closeCounterMutation.mutate()}
                    disabled={
                      closeCounterMutation.isPending ||
                      (discrepancyPaise !== 0 && !discrepancyReason.trim())
                    }
                    className="bg-primary hover:bg-primary-hover text-white gap-2 px-6 shadow-sm"
                  >
                    <Lock className="w-4 h-4" />
                    {closeCounterMutation.isPending ? 'Closing Counter...' : 'Close Counter & Print A5 Slip'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-border shadow-xs bg-surface p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-ice-100 text-primary mx-auto flex items-center justify-center">
                <Lock className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-ink">No Active Cash Counter Session</h4>
              <p className="text-xs text-ink-muted max-w-md mx-auto">
                Open a cash drawer session to track cash float, record cash collections, and maintain discrepancy-free daily closing slips.
              </p>
              <Button
                onClick={() => setIsOpenCounterModalOpen(true)}
                className="bg-primary hover:bg-primary-hover text-white gap-1.5 shadow-sm"
              >
                <Unlock className="w-4 h-4" />
                Open Cash Counter Session
              </Button>
            </Card>
          )}

          {/* Past Cash Closings History Table */}
          <div className="space-y-3 pt-2">
            <h4 className="font-bold text-ink text-sm">Cash Counter Closing Slips Register</h4>
            <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Session #</th>
                    <th className="py-3 px-4">Shift & Counter</th>
                    <th className="py-3 px-4">Opened / Closed</th>
                    <th className="py-3 px-4">Opening Float</th>
                    <th className="py-3 px-4">Expected Cash</th>
                    <th className="py-3 px-4">Counted Cash</th>
                    <th className="py-3 px-4">Discrepancy</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {pastClosings.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-ink-muted text-xs">
                        No previous cash closings found.
                      </td>
                    </tr>
                  ) : (
                    pastClosings.map((c: any) => (
                      <tr key={c._id} className="hover:bg-ice-50/50">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-primary">
                          {c.sessionNumber || c._id.slice(-6).toUpperCase()}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-ink">
                          {c.counterName || 'Main Counter'}
                        </td>
                        <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                          {formatDateTime(c.closedAt || c.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-ink">
                          {formatPaise(c.openingCashBalancePaise || 0)}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-ink">
                          {formatPaise(c.expectedClosingCashPaise || 0)}
                        </td>
                        <td className="py-3 px-4 text-xs font-bold text-ink">
                          {formatPaise(c.actualClosingCashPaise || 0)}
                        </td>
                        <td className="py-3 px-4">
                          {c.discrepancyPaise === 0 || !c.discrepancyPaise ? (
                            <Badge variant="success" className="text-[10px]">Exact</Badge>
                          ) : (
                            <Badge variant="danger" className="text-[10px]">
                              {formatPaise(c.discrepancyPaise)}
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedClosingForPrint(c)}
                            className="text-primary hover:bg-accent h-7 px-2 text-xs"
                          >
                            <Printer className="w-3.5 h-3.5 mr-1" />
                            A5 Slip
                          </Button>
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

      {/* Open Cash Counter Modal */}
      <Dialog open={isOpenCounterModalOpen} onOpenChange={setIsOpenCounterModalOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Open Cash Counter Shift</DialogTitle>
            <DialogDescription>
              Enter initial physical float cash in drawer to start today's shift.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Counter Name *</label>
              <Input
                value={counterName}
                onChange={(e) => setCounterName(e.target.value)}
                placeholder="e.g. Main Cash Counter 1"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Opening Cash Float (₹) *</label>
              <Input
                type="number"
                min="0"
                value={openingFloatRupees}
                onChange={(e) => setOpeningFloatRupees(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="2000"
              />
              <p className="text-[11px] text-ink-muted">Physical small currency and change available in drawer.</p>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsOpenCounterModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => openCounterMutation.mutate()}
              disabled={openingFloatRupees === '' || openCounterMutation.isPending}
              className="bg-primary hover:bg-primary-hover text-white"
            >
              {openCounterMutation.isPending ? 'Opening...' : 'Confirm Open Counter'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* A5 Payment Receipt Printable Dialog */}
      <Dialog open={!!selectedReceiptForPrint} onOpenChange={() => setSelectedReceiptForPrint(null)}>
        <DialogContent className="sm:max-w-[550px] p-6">
          <div className="printable-voucher-card p-6 bg-surface text-ink space-y-4 border border-border rounded-xl">
            {/* Header */}
            <div className="text-center border-b border-border pb-3">
              <h2 className="text-lg font-bold text-ink uppercase tracking-wide">{clinicName}</h2>
              <p className="text-xs text-ink-muted">Payment Receipt • Official Record</p>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-ink-muted">Receipt Number:</span>
                <div className="font-mono font-bold text-primary">{selectedReceiptForPrint?.receiptNumber}</div>
              </div>
              <div className="text-right">
                <span className="text-ink-muted">Date & Time:</span>
                <div className="font-semibold text-ink">{selectedReceiptForPrint && formatDateTime(selectedReceiptForPrint.createdAt)}</div>
              </div>
              <div className="col-span-2 pt-1 border-t border-dashed border-border">
                <span className="text-ink-muted">Received from Patient:</span>
                <div className="font-bold text-sm text-ink">{selectedReceiptForPrint?.patientName || 'Walk-in Patient'}</div>
              </div>
            </div>

            {/* Payment Mode & Amount */}
            <div className="p-3 bg-ice-50 rounded-lg border border-border flex justify-between items-center text-sm">
              <div>
                <span className="text-xs text-ink-muted uppercase">Payment Mode</span>
                <div className="font-bold text-ink uppercase">{selectedReceiptForPrint?.paymentMethod}</div>
                {selectedReceiptForPrint?.transactionReference && (
                  <div className="text-[11px] text-ink-muted font-mono">{selectedReceiptForPrint.transactionReference}</div>
                )}
              </div>
              <div className="text-right">
                <span className="text-xs text-ink-muted uppercase">Amount Received</span>
                <div className="text-xl font-bold text-primary">
                  {selectedReceiptForPrint && formatPaise(selectedReceiptForPrint.amountPaise)}
                </div>
              </div>
            </div>

            {/* Footer / Signature */}
            <div className="pt-8 flex justify-between items-end text-xs text-ink-muted border-t border-border">
              <div>
                <div>System Generated Receipt</div>
                <div className="text-[10px]">Exact A5 Print Standard (148 × 210 mm)</div>
              </div>
              <div className="text-right">
                <div className="w-32 border-b border-ink/30 pb-1 mb-1"></div>
                <div>Authorized Signatory</div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setSelectedReceiptForPrint(null)}>
              Close
            </Button>
            <Button onClick={printDocument} className="bg-primary hover:bg-primary-hover text-white gap-1.5">
              <Printer className="w-4 h-4" />
              Print Receipt (A5)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* A5 Cash Closing Slip Printable Dialog */}
      <Dialog open={!!selectedClosingForPrint} onOpenChange={() => setSelectedClosingForPrint(null)}>
        <DialogContent className="sm:max-w-[550px] p-6">
          <div className="printable-voucher-card p-6 bg-surface text-ink space-y-4 border border-border rounded-xl">
            {/* Header */}
            <div className="text-center border-b border-border pb-3">
              <h2 className="text-lg font-bold text-ink uppercase tracking-wide">{clinicName}</h2>
              <p className="text-xs text-ink-muted">Daily Cash Drawer Closing Slip (A5 Portrait)</p>
            </div>

            {/* Shift Details */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-ink-muted">Shift Counter:</span>
                <div className="font-bold text-ink">{selectedClosingForPrint?.counterName || 'Main Counter'}</div>
              </div>
              <div className="text-right">
                <span className="text-ink-muted">Closing Time:</span>
                <div className="font-semibold text-ink">{selectedClosingForPrint && formatDateTime(selectedClosingForPrint.closedAt || new Date())}</div>
              </div>
            </div>

            {/* Reconciled Numbers */}
            <div className="space-y-1.5 text-xs border-y border-border py-3">
              <div className="flex justify-between">
                <span className="text-ink-muted">Opening Cash Float:</span>
                <span className="font-semibold">{selectedClosingForPrint && formatPaise(selectedClosingForPrint.openingCashBalancePaise || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Total Collections Received:</span>
                <span className="font-semibold text-success">{selectedClosingForPrint && formatPaise(selectedClosingForPrint.cashReceiptPaise || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Total Cash Paid Out (Expenses/Refunds):</span>
                <span className="font-semibold text-danger">
                  {selectedClosingForPrint && formatPaise((selectedClosingForPrint.cashExpensePaise || 0) + (selectedClosingForPrint.cashRefundPaise || 0))}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-border font-bold text-sm">
                <span>Expected Closing Cash:</span>
                <span className="text-primary">{selectedClosingForPrint && formatPaise(selectedClosingForPrint.expectedClosingCashPaise || 0)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm">
                <span>Counted Physical Cash:</span>
                <span className="text-ink">{selectedClosingForPrint && formatPaise(selectedClosingForPrint.actualClosingCashPaise || 0)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-dashed border-border font-bold">
                <span>Variance (Shortage / Surplus):</span>
                <span className={selectedClosingForPrint?.discrepancyPaise !== 0 ? 'text-danger' : 'text-success'}>
                  {selectedClosingForPrint && (selectedClosingForPrint.discrepancyPaise === 0 ? '₹0.00 (Balanced)' : formatPaise(selectedClosingForPrint.discrepancyPaise))}
                </span>
              </div>
            </div>

            {/* Footer / Verification */}
            <div className="pt-8 flex justify-between items-end text-xs text-ink-muted">
              <div>
                <div>Cashier Signature</div>
                <div className="text-[10px]">{selectedClosingForPrint?.cashierNameSnapshot || 'Cashier'}</div>
              </div>
              <div className="text-right">
                <div className="w-32 border-b border-ink/30 pb-1 mb-1"></div>
                <div>Clinic Manager / Owner</div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setSelectedClosingForPrint(null)}>
              Close
            </Button>
            <Button onClick={printDocument} className="bg-primary hover:bg-primary-hover text-white gap-1.5">
              <Printer className="w-4 h-4" />
              Print Closing Slip (A5)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

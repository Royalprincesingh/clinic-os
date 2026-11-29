import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Printer,
  Share2,
  Download,
  IndianRupee,
  Calendar,
  CreditCard,
  AlertCircle,
  MessageSquare
} from 'lucide-react';
import { api, type InvoiceRecord } from '@/api';
import { formatPaise, rupeesToPaise, formatDate, formatDateTime } from '@/utils/formatters';
import { useClinicStore } from '@/stores/clinicStore';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { WhatsAppShareModal, type WhatsAppShareData } from '@/components/common/WhatsAppShareModal';

export default function BillingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { clinicName, activeBranchId, branches } = useClinicStore();
  const currentBranch = branches.find((b) => b._id === activeBranchId || b.branchId === activeBranchId) || branches[0];

  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = React.useState<any | null>(null);
  const [whatsAppData, setWhatsAppData] = React.useState<WhatsAppShareData | null>(null);

  // Collect Payment Modal State
  const [payingInvoice, setPayingInvoice] = React.useState<any | null>(null);
  const [payAmountRupees, setPayAmountRupees] = React.useState<number | ''>('');
  const [payMethod, setPayMethod] = React.useState('cash');
  const [payRef, setPayRef] = React.useState('');

  const { data: invoicesData, isLoading } = useQuery({
    queryKey: ['invoices-list', page, search, statusFilter, currentBranch?._id],
    queryFn: () =>
      api.listInvoices({
        page,
        limit: 25,
        search: search.trim() || undefined,
        paymentStatus: statusFilter === 'all' ? undefined : statusFilter
      })
  });

  const invoices = invoicesData?.data || [];
  const meta = invoicesData?.meta;

  const payMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      return api.recordPayment({
        invoiceId: id,
        patientId: payingInvoice?.patientId?._id || payingInvoice?.patientId || 'unknown',
        amount: Number(payload.amountRupees),
        method: payload.paymentMethod,
        transactionReference: payload.transactionReference
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices-list'] });
      queryClient.invalidateQueries({ queryKey: ['payments-list'] });
      setPayingInvoice(null);
    }
  });

  const totalBilled = invoices.reduce((sum: number, inv: any) => sum + (inv.grandTotalPaise || 0), 0);
  const totalPaid = invoices.reduce((sum: number, inv: any) => sum + (inv.paidAmountPaise || 0), 0);
  const totalDue = invoices.reduce((sum: number, inv: any) => sum + (inv.outstandingAmountPaise || 0), 0);

  const getPaymentStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge variant="success">Paid</Badge>;
      case 'partially_paid':
      case 'partial':
        return <Badge variant="warning">Partial</Badge>;
      case 'unpaid':
        return <Badge variant="danger">Unpaid</Badge>;
      case 'cancelled':
        return <Badge variant="outline">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handleOpenWhatsApp = (inv: any) => {
    setWhatsAppData({
      patientName: inv.patientName || inv.patientId?.name || 'Patient',
      patientMobile: inv.patientMobile || inv.patientId?.mobile || '',
      invoiceNumber: inv.invoiceNumber,
      totalAmountPaise: inv.grandTotalPaise,
      paidAmountPaise: inv.paidAmountPaise,
      dueAmountPaise: inv.outstandingAmountPaise,
      date: inv.invoiceDate || inv.createdAt,
      type: 'invoice'
    });
  };

  const printDocument = () => {
    window.print();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Bills & Invoices"
        description="Comprehensive billing register, A5 patient invoice printing, due collections and WhatsApp delivery"
        actions={
          <div className="flex items-center gap-2">
            <Button
              onClick={() => navigate('/clinic/billing/invoice/new')}
              size="sm"
              className="bg-primary hover:bg-primary-hover text-white gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Create Bill
            </Button>
          </div>
        }
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="border-border shadow-xs bg-surface">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-ink-muted uppercase">Gross Revenue (Invoiced)</span>
            <h3 className="text-xl font-bold text-ink mt-1">{formatPaise(totalBilled)}</h3>
            <p className="text-[11px] text-ink-muted mt-0.5">{invoices.length} invoices in view</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-surface">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-ink-muted uppercase">Total Paid / Collected</span>
            <h3 className="text-xl font-bold text-success mt-1">{formatPaise(totalPaid)}</h3>
            <p className="text-[11px] text-ink-muted mt-0.5">Realized revenue</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-surface">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-ink-muted uppercase">Outstanding Patient Dues</span>
            <h3 className="text-xl font-bold text-warning mt-1">{formatPaise(totalDue)}</h3>
            <p className="text-[11px] text-ink-muted mt-0.5">Pending collection</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-surface">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-ink-muted uppercase">Total Bills Count</span>
            <h3 className="text-xl font-bold text-primary mt-1">{meta?.total || invoices.length}</h3>
            <p className="text-[11px] text-ink-muted mt-0.5">Standard A5 format</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice #, patient name, mobile, doctor..."
            className="pl-9 bg-background border-border text-xs"
          />
        </div>

        <div className="w-48">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Payment Statuses' },
              { value: 'paid', label: 'Paid' },
              { value: 'partially_paid', label: 'Partially Paid' },
              { value: 'unpaid', label: 'Unpaid' },
              { value: 'cancelled', label: 'Cancelled' }
            ]}
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Doctor</th>
                <th className="py-3 px-4">Grand Total</th>
                <th className="py-3 px-4">Paid</th>
                <th className="py-3 px-4">Due</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-ink-muted">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-ink-muted">
                    <FileText className="w-10 h-10 mx-auto text-ink-muted/40 mb-3" />
                    <p className="font-medium text-ink">No bills found</p>
                    <p className="text-xs mt-1">Click "Create Bill" to issue a new consultation or pharmacy invoice.</p>
                  </td>
                </tr>
              ) : (
                invoices.map((inv: any) => (
                  <tr key={inv._id} className="hover:bg-ice-50/50 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-primary text-xs">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink whitespace-nowrap">
                      {formatDate(inv.invoiceDate || inv.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink">{inv.patientName || inv.patientId?.name || 'Walk-in Patient'}</div>
                      {(inv.patientMobile || inv.patientId?.mobile) && (
                        <div className="text-xs text-ink-muted">{inv.patientMobile || inv.patientId?.mobile}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-ink">
                      {inv.doctorName || inv.doctorId?.name || '—'}
                    </td>
                    <td className="py-3 px-4 font-bold text-ink whitespace-nowrap">
                      {formatPaise(inv.grandTotalPaise)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-success whitespace-nowrap">
                      {formatPaise(inv.paidAmountPaise || 0)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-danger whitespace-nowrap">
                      {formatPaise(inv.outstandingAmountPaise || 0)}
                    </td>
                    <td className="py-3 px-4">
                      {getPaymentStatusBadge(inv.paymentStatus || (inv.outstandingAmountPaise === 0 ? 'paid' : 'unpaid'))}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedInvoiceForPrint(inv)}
                        className="text-primary hover:bg-accent h-7 px-2 text-xs"
                      >
                        <Printer className="w-3.5 h-3.5 mr-1" />
                        A5 Bill
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenWhatsApp(inv)}
                        className="text-[#25D366] hover:bg-[#25D366]/10 h-7 px-2 text-xs"
                      >
                        <MessageSquare className="w-3.5 h-3.5 mr-1" />
                        WhatsApp
                      </Button>
                      {inv.outstandingAmountPaise > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setPayingInvoice(inv);
                            setPayAmountRupees(Math.round(inv.outstandingAmountPaise / 100));
                            setPayMethod('cash');
                            setPayRef('');
                          }}
                          className="text-xs text-success border-success/30 hover:bg-success/10 h-7 px-2"
                        >
                          Collect Due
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

      {/* Collect Due Modal */}
      <Dialog open={!!payingInvoice} onOpenChange={() => setPayingInvoice(null)}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Collect Payment for {payingInvoice?.invoiceNumber}</DialogTitle>
            <DialogDescription>
              Record patient payment against pending invoice due balance.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3 bg-ice-50 rounded-lg text-sm border border-border">
              <div className="font-semibold text-ink">{payingInvoice?.patientName || 'Patient'}</div>
              <div className="text-xs text-ink-muted">Total Due: {payingInvoice && formatPaise(payingInvoice.outstandingAmountPaise)}</div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Amount to Collect (₹) *</label>
              <Input
                type="number"
                min="1"
                value={payAmountRupees}
                onChange={(e) => setPayAmountRupees(e.target.value === '' ? '' : Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Payment Method *</label>
              <Select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                options={[
                  { value: 'cash', label: 'Cash' },
                  { value: 'upi', label: 'UPI / QR' },
                  { value: 'card', label: 'Card' },
                  { value: 'bank_transfer', label: 'Bank Transfer' }
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Transaction Reference / UTR</label>
              <Input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="e.g. UTR12345678"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPayingInvoice(null)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                payMutation.mutate({
                  id: payingInvoice._id,
                  payload: {
                    amountRupees: payAmountRupees,
                    paymentMethod: payMethod,
                    transactionReference: payRef
                  }
                })
              }
              disabled={!payAmountRupees || payMutation.isPending}
              className="bg-success hover:bg-success/90 text-white"
            >
              Confirm Collection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* A5 Printable Invoice Dialog */}
      <Dialog open={!!selectedInvoiceForPrint} onOpenChange={() => setSelectedInvoiceForPrint(null)}>
        <DialogContent className="sm:max-w-[550px] p-6">
          <div className="printable-voucher-card p-6 bg-surface text-ink space-y-4 border border-border rounded-xl">
            {/* Header */}
            <div className="text-center border-b border-border pb-3">
              <h2 className="text-lg font-bold text-ink uppercase tracking-wide">{clinicName}</h2>
              <p className="text-xs text-ink-muted">Clinical Services & Pharmacy Invoice (A5 Portrait)</p>
            </div>

            {/* Bill Details */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-ink-muted">Invoice #:</span>
                <div className="font-mono font-bold text-primary">{selectedInvoiceForPrint?.invoiceNumber}</div>
              </div>
              <div className="text-right">
                <span className="text-ink-muted">Date:</span>
                <div className="font-semibold text-ink">{selectedInvoiceForPrint && formatDate(selectedInvoiceForPrint.invoiceDate || selectedInvoiceForPrint.createdAt)}</div>
              </div>
              <div className="col-span-2 pt-1 border-t border-dashed border-border flex justify-between">
                <div>
                  <span className="text-ink-muted">Patient:</span>
                  <div className="font-bold text-ink">{selectedInvoiceForPrint?.patientName || selectedInvoiceForPrint?.patientId?.name || 'Walk-in'}</div>
                </div>
                <div className="text-right">
                  <span className="text-ink-muted">Attending Doctor:</span>
                  <div className="font-semibold text-ink">{selectedInvoiceForPrint?.doctorName || 'General Practitioner'}</div>
                </div>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-background text-ink-muted font-semibold uppercase">
                  <tr>
                    <th className="py-2 px-3">Item / Service</th>
                    <th className="py-2 px-3 text-center">Qty</th>
                    <th className="py-2 px-3 text-right">Price</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(selectedInvoiceForPrint?.items || []).map((item: any, i: number) => (
                    <tr key={i}>
                      <td className="py-2 px-3 font-medium text-ink">{item.description}</td>
                      <td className="py-2 px-3 text-center text-ink-muted">{item.quantity}</td>
                      <td className="py-2 px-3 text-right">{formatPaise(item.unitPricePaise)}</td>
                      <td className="py-2 px-3 text-right font-semibold">{formatPaise(item.taxableAmountPaise || item.grossAmountPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Financial Summary */}
            <div className="space-y-1 text-xs border-y border-border py-2">
              <div className="flex justify-between">
                <span className="text-ink-muted">Gross Amount:</span>
                <span className="font-semibold">{selectedInvoiceForPrint && formatPaise(selectedInvoiceForPrint.grossAmountPaise || selectedInvoiceForPrint.grandTotalPaise)}</span>
              </div>
              {selectedInvoiceForPrint?.discountAmountPaise > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount:</span>
                  <span>-{formatPaise(selectedInvoiceForPrint.discountAmountPaise)}</span>
                </div>
              )}
              {selectedInvoiceForPrint?.taxAmountPaise > 0 && (
                <div className="flex justify-between text-ink-muted">
                  <span>GST / Taxes:</span>
                  <span>+{formatPaise(selectedInvoiceForPrint.taxAmountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm pt-1 border-t border-border">
                <span>Grand Total:</span>
                <span className="text-primary">{selectedInvoiceForPrint && formatPaise(selectedInvoiceForPrint.grandTotalPaise)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span className="text-success">Paid:</span>
                <span className="text-success">{selectedInvoiceForPrint && formatPaise(selectedInvoiceForPrint.paidAmountPaise || 0)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span className="text-danger">Balance Due:</span>
                <span className="text-danger">{selectedInvoiceForPrint && formatPaise(selectedInvoiceForPrint.outstandingAmountPaise || 0)}</span>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-6 flex justify-between items-end text-xs text-ink-muted">
              <div>
                <div>Thank you for choosing us!</div>
                <div className="text-[10px]">A5 Standard Print (148 × 210 mm)</div>
              </div>
              <div className="text-right">
                <div className="w-28 border-b border-ink/30 pb-1 mb-1"></div>
                <div>Authorized Signatory</div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setSelectedInvoiceForPrint(null)}>
              Close
            </Button>
            <Button onClick={printDocument} className="bg-primary hover:bg-primary-hover text-white gap-1.5">
              <Printer className="w-4 h-4" />
              Print A5 Bill
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* WhatsApp Share Modal */}
      <WhatsAppShareModal
        isOpen={!!whatsAppData}
        onClose={() => setWhatsAppData(null)}
        data={whatsAppData}
        onDownloadA5Pdf={printDocument}
      />
    </div>
  );
}

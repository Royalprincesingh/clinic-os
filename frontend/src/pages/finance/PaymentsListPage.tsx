import * as React from 'react';
import {Link} from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  IndianRupee,
  Printer,
  Receipt,
  Search
} from 'lucide-react';
import { api } from '@/api';
import { formatPaise, formatDate, formatDateTime } from '@/utils/formatters';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function PaymentsListPage() {
  const [page, setPage] = React.useState(1);
  const [receiptError,setReceiptError]=React.useState(''),[busy,setBusy]=React.useState('');
  async function downloadReceipt(id:string){if(busy)return;setBusy(id);try{setReceiptError('');const blob=await api.downloadPaymentReceiptPdf(id);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='receipt-'+id+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setReceiptError(e instanceof Error?e.message:String(e));}finally{setBusy('');}}
  const [search, setSearch] = React.useState('');
  const [selectedMethod, setSelectedMethod] = React.useState('all');

  const [term,setTerm]=React.useState('');
  React.useEffect(()=>{if(search.trim()===term)return;const t=window.setTimeout(()=>{setTerm(search.trim());setPage(1);},300);return()=>window.clearTimeout(t);},[search,term]);
  const {data:paymentsData,isLoading,isFetching,isError,error,refetch}=useQuery({
    queryKey:['payments-list',page,term,selectedMethod],
    queryFn:()=>api.listPayments({page,limit:20,search:term,method:selectedMethod==='all'?undefined:selectedMethod})
  });
  const filteredPayments=paymentsData?.data??[];
  const meta=paymentsData?.meta;

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Payment Receipts"
        description="Chronological register of collected patient payments, advance receipts and payment modes"
        breadcrumbs={[
          { label: 'Clinic', to: '/clinic/dashboard' },
          { label: 'Finance', to: '/clinic/dashboard' },
          { label: 'Payments', to: '/clinic/billing/payments' }
        ]}
      />

      {isError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error.message} <button className="underline" onClick={()=>void refetch()}>Retry</button></p>}{receiptError&&<p role="alert" className="text-red-700">{receiptError}</p>}
      <div className="flex flex-wrap justify-end gap-2"><Link className="rounded-lg border border-[#233876] px-4 py-2 text-sm text-[#233876]" to="/clinic/billing/advances">Patient advances</Link><Link className="rounded-lg border border-[#233876] px-4 py-2 text-sm font-medium text-[#233876]" to="/clinic/billing/day-closing">Cash closing</Link></div>
      {/* Filter and Search Bar */}
      <Card className="border border-slate-200 bg-white shadow-xs rounded-xl">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search receipt #, patient, transaction ref..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedMethod}
                onChange={(e) => {setSelectedMethod(e.target.value);setPage(1);}}
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#233876]"
              >
                <option value="all">All Payment Modes</option>
                <option value="cash">Cash</option>
                <option value="upi">UPI / QR</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payments Table */}
      <Card className="border border-slate-200 bg-white shadow-xs rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/75 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Receipt #</th>
                <th className="px-5 py-3.5">Date & Time</th>
                <th className="px-5 py-3.5">Patient Details</th>
                <th className="px-5 py-3.5">Payment Mode</th>
                <th className="px-5 py-3.5">Transaction Ref</th>
                <th className="px-5 py-3.5 text-right">Amount Paid</th>
                <th className="px-5 py-3.5 text-center">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    Loading payments...
                  </td>
                </tr>
              ) : filteredPayments.length > 0 ? (
                filteredPayments.map((p: any) => (
                  <tr key={p._id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3.5 font-mono font-medium text-[#233876]">
                      {p.paymentNumber || p.receiptNumber || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {formatDateTime(p.paymentDate || p.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {p.patientName || p.patientId?.name || 'Walk-in Patient'}
                      </p>
                      {p.patientId?.uhid && (
                        <p className="text-[11px] font-mono text-slate-400">{p.patientId.uhid}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="uppercase text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        {(p.paymentMethod || p.method || 'cash').replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-500">
                      {p.referenceNumber || p.transactionReference || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-emerald-700">
                      {Number.isSafeInteger(p.amountPaise)?formatPaise(p.amountPaise):'—'}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <Badge
                        variant="outline"
                        className={
                          p.status === 'captured' || p.status === 'settled'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                            : 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]'
                        }
                      >
                        {p.status || 'Needs review'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!!busy||!['captured','settled'].includes(p.status)} onClick={() => void downloadReceipt(p._id)}
                        className="h-7 px-2 text-xs text-[#233876] hover:bg-[#E6EDFC]"
                      >
                        <Printer className="w-3.5 h-3.5 mr-1" />
                        Print (A5)
                      </Button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    No payment receipts found matching current filter
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-slate-500">{meta?.total??0} payments · Page {page} of {meta?.totalPages??1}</span><div className="flex gap-2"><Button variant="outline" disabled={page<=1||isFetching} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button variant="outline" disabled={!meta?.hasNextPage||isFetching} onClick={()=>setPage(p=>p+1)}>Next</Button><Button variant="outline" disabled={isFetching} onClick={()=>void refetch()}>Refresh</Button></div></div>
    </div>
  );
}

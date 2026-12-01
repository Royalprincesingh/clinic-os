/** Source-derived, read-only operational double-entry ledger. Does not mutate or
 * pretend to migrate the legacy JournalEntry collections. Amounts are in paise. */
export const ledgerAccounts={
 '1010':{name:'Recorded cash',type:'asset'},
 '1025':{name:'Non-cash receipts / settlement clearing',type:'asset'},
 '1200':{name:'Patient receivables',type:'asset'},
 '2040':{name:'Patient advance liability',type:'liability'},
 '2050':{name:'Output GST',type:'liability'},
 '4000':{name:'Net invoiced revenue (excluding GST)',type:'income'},
 '4090':{name:'Credit adjustments',type:'income'},
 '6100':{name:'Recorded paid expenses',type:'expense'}
} as const;
export type Code=keyof typeof ledgerAccounts;
type Row={_id:unknown;[key:string]:unknown};
export type Sources={invoices:Row[];payments:Row[];allocations:Row[];advances:Row[];advanceAllocations:Row[];refunds:Row[];credits:Row[];expenses:Row[]};
type Line={account:Code;debitPaise:number;creditPaise:number};
type Entry={id:string;reference:string;date:string;kind:string;lines:Line[]};
const num=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0?x:NaN;
const key=(x:unknown)=>String(x??'');
const iso=(v:unknown)=>{if(!(v instanceof Date)&&typeof v!=='string')return null;const d=new Date(v as string|Date);return Number.isFinite(d.getTime())?d.toISOString():null;};
const moneyAccount=(m:unknown):Code|null=>m==='cash'?'1010':['upi','card','bank_transfer','cheque','wallet'].includes(String(m))?'1025':null;
const D=(account:Code,debitPaise:number):Line=>({account,debitPaise,creditPaise:0});
const C=(account:Code,creditPaise:number):Line=>({account,debitPaise:0,creditPaise});
export function buildOperationalLedger(s:Sources,from:string,to:string){
 const entries:Entry[]=[],issues:string[]=[];
 const issue=(r:Row,msg:string)=>issues.push(key(r.invoiceNumber??r.paymentNumber??r.advanceNumber??r.refundNumber??r.creditNoteNumber??r.expenseNumber??r._id)+': '+msg);
 const add=(r:Row,kind:string,ref:unknown,date:unknown,lines:Line[])=>{
  const stamp=iso(date);
  if(!stamp||lines.some(l=>!Number.isSafeInteger(l.debitPaise)||!Number.isSafeInteger(l.creditPaise)||l.debitPaise<0||l.creditPaise<0)||lines.reduce((n,l)=>n+l.debitPaise-l.creditPaise,0)!==0){issue(r,'Invalid date or unbalanced source event '+kind);return;}
  const clean=lines.filter(l=>l.debitPaise||l.creditPaise);
  if(clean.length)entries.push({id:kind+':'+key(r._id),reference:key(ref),date:stamp,kind,lines:clean});
 };
 const inv=new Map(s.invoices.map(r=>[key(r._id),r]));
 const advByNumber=new Map(s.advances.map(r=>[key(r.advanceNumber),r]));
 const payById=new Map(s.payments.map(r=>[key(r._id),r]));
 const payByNumber=new Set(s.payments.map(r=>key(r.paymentNumber)));
 const advById=new Map(s.advances.map(r=>[key(r._id),r]));
 const paidByInv=new Map<string,number>(),appliedByInv=new Map<string,number>(),refundByInv=new Map<string,number>(),creditByInv=new Map<string,number>(),allocatedByAdv=new Map<string,number>();
 const acc=(map:Map<string,number>,id:unknown,value:unknown)=>{const n=num(value);if(Number.isFinite(n))map.set(key(id),(map.get(key(id))??0)+n);};
 const allocByPayment=new Map<string,Row[]>();
 for(const a of s.allocations){const id=key(a.paymentId);allocByPayment.set(id,[...(allocByPayment.get(id)??[]),a]);}
 for(const r of s.invoices){
  const total=num(r.grandTotalPaise),tax=num(r.taxTotalPaise);
  if(!r.finalizedAt){if(r.status!=='cancelled')issue(r,'Finalization date missing');continue;}
  const lines=[D('1200',total),C('4000',total-tax),C('2050',tax)];
  add(r,'invoice',r.invoiceNumber,r.finalizedAt,lines);
  if(r.status==='cancelled')add(r,'invoice_cancellation',r.invoiceNumber,r.cancelledAt,lines.map(l=>({account:l.account,debitPaise:l.creditPaise,creditPaise:l.debitPaise})));
 }
 for(const r of s.payments){
  const amount=num(r.amountPaise),account=moneyAccount(r.paymentMethod),advance=advByNumber.get(key(r.paymentNumber));
  if(!account){issue(r,'Payment method requires reconciliation');continue;}
  const allocations=allocByPayment.get(key(r._id))??[];
  if(advance){
   if(allocations.length||amount!==num(advance.amountReceivedPaise)||key(r.patientId)!==key(advance.patientId)){issue(r,'Advance receipt does not match payment');continue;}
   add(r,'advance_receipt',r.paymentNumber,r.paymentDate,[D(account,amount),C('2040',amount)]);
  }else{
   if(!allocations.length||allocations.some(a=>!inv.has(key(a.invoiceId))||key(inv.get(key(a.invoiceId))?.patientId)!==key(r.patientId))||allocations.reduce((n,a)=>n+num(a.amountAllocatedPaise),0)!==amount){issue(r,'Payment allocations do not match receipt');continue;}
   for(const a of allocations)acc(paidByInv,a.invoiceId,a.amountAllocatedPaise);
   add(r,'payment',r.paymentNumber,r.paymentDate,[D(account,amount),C('1200',amount)]);
  }
 }
 for(const a of s.allocations)if(!payById.has(key(a.paymentId)))issue(a,'Allocation has no captured payment');
 for(const r of s.advances){
  if(!payByNumber.has(key(r.advanceNumber)))issue(r,'Advance has no captured payment');
  if(num(r.amountRefundedPaise)!==0)issue(r,'Advance refund history requires separate reconciliation');
 }
 for(const a of s.advanceAllocations){
  const advance=advById.get(key(a.advanceId)),invoice=inv.get(key(a.invoiceId)),amount=num(a.amountAllocatedPaise);
  if(!advance||!invoice||key(advance.patientId)!==key(invoice.patientId)){issue(a,'Advance allocation source missing or mismatched');continue;}
  add(a,'advance_applied',invoice.invoiceNumber,a.allocatedAt,[D('2040',amount),C('1200',amount)]);
  acc(appliedByInv,a.invoiceId,amount);acc(allocatedByAdv,a.advanceId,amount);
 }
 for(const r of s.refunds){
  const invoice=inv.get(key(r.originalInvoiceId)),account=moneyAccount(r.refundMethod),amount=num(r.refundAmountPaise);
  if(!invoice||!account||key(invoice.patientId)!==key(r.patientId)){issue(r,'Refund requires source reconciliation');continue;}
  // Current billing workflow reopens receivables when money is refunded.
  add(r,'refund',r.refundNumber,r.processedAt,[D('1200',amount),C(account,amount)]);
  acc(refundByInv,r.originalInvoiceId,amount);
 }
 for(const r of s.credits){
  const invoice=inv.get(key(r.originalInvoiceId)),amount=num(r.creditAmountPaise);
  if(!invoice||num(r.taxAdjustmentPaise)!==0||key(invoice.patientId)!==key(r.patientId)){issue(r,'Taxable or unmatched credit note needs review');continue;}
  add(r,'credit_note',r.creditNoteNumber,r.createdAt,[D('4090',amount),C('1200',amount)]);
  acc(creditByInv,r.originalInvoiceId,amount);
 }
 for(const r of s.expenses){
  const amount=num(r.totalAmountPaise),account=moneyAccount(r.paymentMethod);
  if(!account){issue(r,'Expense payment method requires reconciliation');continue;}
  add(r,'expense_paid',r.expenseNumber,r.paidAt,[D('6100',amount),C(account,amount)]);
 }
 let invoiceDuesPaise=0,advanceBalancePaise=0;
 for(const r of s.invoices){
  if(r.status==='cancelled')continue;
  const id=key(r._id),paid=paidByInv.get(id)??0,applied=appliedByInv.get(id)??0,refund=refundByInv.get(id)??0,credit=creditByInv.get(id)??0,due=num(r.outstandingAmountPaise);
  if(paid!==num(r.paidAmountPaise)||applied!==num(r.advanceAppliedPaise)||refund!==num(r.refundedAmountPaise)||credit!==num(r.creditNoteAmountPaise)||num(r.grandTotalPaise)-paid-applied+refund-credit!==due)issue(r,'Receivable does not reconcile with source transactions');
  if(Number.isFinite(due))invoiceDuesPaise+=due;
 }
 for(const r of s.advances){
  const applied=allocatedByAdv.get(key(r._id))??0,balance=num(r.balancePaise);
  if(applied!==num(r.amountAppliedPaise)||num(r.amountReceivedPaise)-applied-num(r.amountRefundedPaise)!==balance)issue(r,'Advance balance does not reconcile');
  if(Number.isFinite(balance))advanceBalancePaise+=balance;
 }
 entries.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 const start=new Date(from+'T00:00:00+05:30').toISOString(),end=new Date(to+'T23:59:59.999+05:30').toISOString();
 const period=entries.filter(e=>e.date>=start&&e.date<=end);
 const sums=(rows:Entry[])=>{
  const m=new Map<Code,number>();let debits=0,credits=0;
  for(const e of rows)for(const l of e.lines){m.set(l.account,(m.get(l.account)??0)+l.debitPaise-l.creditPaise);debits+=l.debitPaise;credits+=l.creditPaise;}
  return {m,debits,credits};
 };
 const opening=sums(entries.filter(e=>e.date<start)),movement=sums(period),closing=sums(entries.filter(e=>e.date<=end)),all=sums(entries);
 const accounts=Object.entries(ledgerAccounts).map(([k,a])=>{const code=k as Code,open=opening.m.get(code)??0,close=closing.m.get(code)??0;return {code,...a,openingNetDebitPaise:open,periodNetDebitPaise:movement.m.get(code)??0,closingDebitPaise:Math.max(close,0),closingCreditPaise:Math.max(-close,0)};});
 const ledgerReceivablePaise=all.m.get('1200')??0,ledgerAdvancePaise=-(all.m.get('2040')??0);
 if(ledgerReceivablePaise!==invoiceDuesPaise)issues.push('Total receivables differ from the live invoice register.');
 if(ledgerAdvancePaise!==advanceBalancePaise)issues.push('Total advances differ from the live advance register.');
 return {from,to,accounts,entries:period,periodDebitPaise:movement.debits,periodCreditPaise:movement.credits,balanced:movement.debits===movement.credits,issues,reconciliation:{invoiceDuesPaise,ledgerReceivablePaise,advanceBalancePaise,ledgerAdvancePaise,matched:issues.length===0},scope:'operational_sources_only'};
}

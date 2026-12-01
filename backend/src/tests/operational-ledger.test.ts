import {describe,it,expect} from 'vitest';
import {buildOperationalLedger,type Sources} from '../modules/accounts/operationalLedger.js';
const day='2026-11-25T10:00:00+05:30';
const fixture=():Sources=>({
 invoices:[{_id:'i',invoiceNumber:'INV1',patientId:'p',grandTotalPaise:100000,taxTotalPaise:10000,paidAmountPaise:50000,advanceAppliedPaise:20000,refundedAmountPaise:10000,creditNoteAmountPaise:0,outstandingAmountPaise:40000,finalizedAt:day,status:'partially_paid'}],
 payments:[{_id:'pay',paymentNumber:'P1',patientId:'p',paymentMethod:'upi',paymentDate:day,amountPaise:50000},{_id:'advpay',paymentNumber:'A1',patientId:'p',paymentMethod:'cash',paymentDate:day,amountPaise:30000}],
 allocations:[{_id:'pa',paymentId:'pay',invoiceId:'i',amountAllocatedPaise:50000}],
 advances:[{_id:'a',advanceNumber:'A1',patientId:'p',amountReceivedPaise:30000,amountAppliedPaise:20000,amountRefundedPaise:0,balancePaise:10000}],
 advanceAllocations:[{_id:'aa',advanceId:'a',invoiceId:'i',amountAllocatedPaise:20000,allocatedAt:day}],
 refunds:[{_id:'r',refundNumber:'R1',patientId:'p',originalInvoiceId:'i',refundMethod:'cash',refundAmountPaise:10000,processedAt:day}],
 credits:[],expenses:[{_id:'e',expenseNumber:'E1',paymentMethod:'cash',totalAmountPaise:5000,paidAt:day}]
});
describe('Operational accounting source reconciliation',()=>{
 it('reconciles GST, split source receipts, advance liabilities, refund and paid expense',()=>{
  const r=buildOperationalLedger(fixture(),'2026-11-25','2026-11-25');
  expect(r.issues).toEqual([]);expect(r.balanced).toBe(true);expect(r.periodDebitPaise).toBe(215000);expect(r.periodCreditPaise).toBe(215000);
  expect(r.reconciliation).toEqual({invoiceDuesPaise:40000,ledgerReceivablePaise:40000,advanceBalancePaise:10000,ledgerAdvancePaise:10000,matched:true});
  expect(r.accounts.find(a=>a.code==='2050')?.closingCreditPaise).toBe(10000);
  expect(r.accounts.find(a=>a.code==='1025')?.closingDebitPaise).toBe(50000);
 });
 it('does not count advance receipt twice and includes opening activity',()=>{
  const r=buildOperationalLedger(fixture(),'2026-11-26','2026-11-26');
  expect(r.entries).toHaveLength(0);expect(r.accounts.find(a=>a.code==='1200')?.openingNetDebitPaise).toBe(40000);
 });
 it('flags a missing allocation rather than fabricating receivable entries',()=>{const s=fixture();s.allocations=[];const r=buildOperationalLedger(s,'2026-11-25','2026-11-25');expect(r.reconciliation.matched).toBe(false);expect(r.issues.some(x=>x.includes('allocations'))).toBe(true);});
 it('validates branch source relationship and payment amount',()=>{const s=fixture();s.payments[0]!.patientId='other';const r=buildOperationalLedger(s,'2026-11-25','2026-11-25');expect(r.reconciliation.matched).toBe(false);});
 it('reverses finalized unpaid cancellation in the cancellation period',()=>{const s:Sources={invoices:[{_id:'i',invoiceNumber:'INV',patientId:'p',grandTotalPaise:1000,taxTotalPaise:0,finalizedAt:day,cancelledAt:'2026-11-26T10:00:00+05:30',status:'cancelled'}],payments:[],allocations:[],advances:[],advanceAllocations:[],refunds:[],credits:[],expenses:[]};const r=buildOperationalLedger(s,'2026-11-26','2026-11-26');expect(r.entries[0]?.kind).toBe('invoice_cancellation');expect(r.accounts.find(a=>a.code==='1200')?.closingDebitPaise).toBe(0);expect(r.issues).toEqual([]);});
 it('does not silently accept invalid source timestamps',()=>{const s=fixture();s.expenses[0]!.paidAt=null;expect(buildOperationalLedger(s,'2026-11-25','2026-11-25').issues).not.toEqual([]);});
 it('handles non-taxable credit adjustment',()=>{const s=fixture();s.credits=[{_id:'c',creditNoteNumber:'C1',patientId:'p',originalInvoiceId:'i',creditAmountPaise:10000,taxAdjustmentPaise:0,createdAt:day}];s.invoices[0]!.creditNoteAmountPaise=10000;s.invoices[0]!.outstandingAmountPaise=30000;const r=buildOperationalLedger(s,'2026-11-25','2026-11-25');expect(r.reconciliation.matched).toBe(true);expect(r.reconciliation.ledgerReceivablePaise).toBe(30000);});
});

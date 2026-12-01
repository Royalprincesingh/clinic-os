import {Router} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import {authorize} from '../../middleware/authorize.js';
import {requireTenantContext} from '../../middleware/index.js';
import {PERMISSIONS} from '@clinic-os/permissions';
import {asyncHandler} from '../../utils/asyncHandler.js';
import {sendSuccess} from '../../shared/response.js';
import {BadRequestError} from '../../shared/errors.js';
import {InvoiceModel,PaymentAllocationModel,PatientAdvanceModel,AdvanceAllocationModel,RefundRequestModel,CreditNoteModel} from '../billing/model.js';
import {PaymentModel} from '../payments/model.js';
import {Expense} from '../expenses/model.js';
import {buildOperationalLedger,type Sources} from './operationalLedger.js';
import {buildReportXlsx} from '../reports/xlsx.js';
const router=Router();
router.use(requireTenantContext,authorize([PERMISSIONS.FINANCE_READ]));
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(x=>{const d=new Date(x+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x;});
router.get('/operational-ledger',asyncHandler(async(req,res)=>{
 const q=z.object({from:date,to:date,format:z.enum(['xlsx']).optional()}).safeParse(req.query);
 if(!q.success||q.data.from>q.data.to||Date.parse(q.data.to)-Date.parse(q.data.from)>366*86400000)throw new BadRequestError('Choose a valid date range of up to one year');
 const scope={clinicId:new mongoose.Types.ObjectId(req.tenantId!),branchId:new mongoose.Types.ObjectId(req.branchId!)};
 // A snapshot ensures all source collections are read consistently while cashiers work.
 const session=await mongoose.startSession();
 let result:ReturnType<typeof buildOperationalLedger>|undefined;
 try{
  await session.withTransaction(async()=>{
   const cap=10001;
   const sources={
    invoices:await InvoiceModel.find({...scope,isLocked:true}).session(session).limit(cap).lean(),
    payments:await PaymentModel.find({...scope,status:{$in:['captured','settled']}}).session(session).limit(cap).lean(),
    allocations:await PaymentAllocationModel.find(scope).session(session).limit(cap).lean(),
    advances:await PatientAdvanceModel.find(scope).session(session).limit(cap).lean(),
    advanceAllocations:await AdvanceAllocationModel.find(scope).session(session).limit(cap).lean(),
    refunds:await RefundRequestModel.find({...scope,status:'completed'}).session(session).limit(cap).lean(),
    credits:await CreditNoteModel.find({...scope,status:{$in:['issued','applied']}}).session(session).limit(cap).lean(),
    expenses:await Expense.find({...scope,status:'paid'}).session(session).limit(cap).lean()
   };
   if(Object.values(sources).some(rows=>rows.length>=cap))throw new BadRequestError('Operational ledger exceeds source limit; an audited opening balance migration is required.');
   result=buildOperationalLedger(sources as unknown as Sources,q.data.from,q.data.to);
  },{readConcern:{level:'snapshot'}});
 }finally{await session.endSession();}
 if(!result)throw new Error('Unable to build ledger');
 if(q.data.format==='xlsx'){
  const rows=result.entries.flatMap(e=>e.lines.map(l=>[e.date,e.reference,e.kind,l.account,l.debitPaise/100,l.creditPaise/100]));
  const bytes=buildReportXlsx(['Date','Reference','Source','Account','Debit (₹)','Credit (₹)'],rows,[null,null,null,null,result.periodDebitPaise/100,result.periodCreditPaise/100],'Operational ledger — not statutory accounts',q.data.from+' to '+q.data.to+'; reconciliation exceptions: '+result.issues.length);
  res.set({'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename="operational-ledger.xlsx"','Cache-Control':'private, no-store'});res.send(bytes);return;
 }
 sendSuccess(res,result);
}));
export const operationalAccountsRoutes=router;

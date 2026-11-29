import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { requireTenantContext } from '../../middleware/index.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../shared/response.js';
import { BadRequestError } from '../../shared/errors.js';
import { InvoiceModel } from '../billing/model.js';
import { PaymentModel } from '../payments/model.js';
import { Expense } from '../expenses/model.js';

const router=Router();
router.use(requireTenantContext,authorize([PERMISSIONS.REPORTS_VIEW]));
const query=z.object({kind:z.enum(['billing','pharmacy','doctor','dues','gst','payments','expenses']),from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)});
router.get('/register',asyncHandler(async(req,res)=>{
 const parsed=query.safeParse(req.query);
 if(!parsed.success)throw new BadRequestError('Choose a valid report and date range');
 const {kind,from,to}=parsed.data;
 const start=new Date(from+'T00:00:00+05:30'),end=new Date(to+'T23:59:59.999+05:30');
 if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<start||end.getTime()-start.getTime()>366*86400000)throw new BadRequestError('Choose a valid range of up to one year');
 if(!req.tenantId||!req.branchId||!Types.ObjectId.isValid(req.tenantId)||!Types.ObjectId.isValid(req.branchId))throw new BadRequestError('Missing clinic context');
 const scope={clinicId:new Types.ObjectId(req.tenantId),branchId:new Types.ObjectId(req.branchId)};
 const date={$gte:start,$lte:end};
 const limit=5001;
 let columns:string[]=[], rows:(string|number)[][]=[];
 if(kind==='payments'){
  const docs=await PaymentModel.find({...scope,paymentDate:date,status:{$in:['captured','settled']}}).sort({paymentDate:-1}).limit(limit).lean();
  columns=['Payment number','Date','Method','Amount (₹)','Invoice ID'];
  rows=docs.map(d=>[d.paymentNumber,d.paymentDate.toISOString(),d.paymentMethod,d.amountPaise/100,String(d.invoiceId??'')]);
 }else if(kind==='expenses'){
  const docs=await Expense.find({...scope,expenseDate:date}).sort({expenseDate:-1}).limit(limit).lean();
  columns=['Expense number','Date','Description','Method','Status','Recorded amount (₹)','Paid amount (₹)'];
  rows=docs.map(d=>[d.expenseNumber,d.expenseDate.toISOString(),d.description,d.paymentMethod,d.status,d.totalAmountPaise/100,d.status==='paid'&&d.paidAt?d.totalAmountPaise/100:0]);
 }else{
  const filter:Record<string,unknown>={...scope,isLocked:true,status:{$nin:['draft','cancelled']},finalizedAt:date};
  if(kind==='pharmacy')filter.invoiceType='pharmacy';
  if(kind==='doctor')filter.doctorId={$exists:true,$ne:null};
  if(kind==='dues')filter.outstandingAmountPaise={$gt:0};
  const docs=await InvoiceModel.find(filter).sort({finalizedAt:-1}).limit(limit).lean();
  if(kind==='gst'){
   columns=['Invoice','Date','Taxable value (₹)','CGST (₹)','SGST (₹)','IGST (₹)','GST (₹)','Invoice total (₹)','Credit note amount (₹)'];
   rows=docs.map(d=>[d.invoiceNumber,d.finalizedAt?.toISOString()??'',d.taxableTotalPaise/100,d.cgstTotalPaise/100,d.sgstTotalPaise/100,d.igstTotalPaise/100,d.taxTotalPaise/100,d.grandTotalPaise/100,d.creditNoteAmountPaise/100]);
  }else{
   columns=['Invoice','Date','Patient','Doctor','Type','Billed (₹)','Paid (₹)','Due (₹)','Refunded (₹)','Credit note (₹)','Status'];
   rows=docs.map(d=>[d.invoiceNumber,d.finalizedAt?.toISOString()??'',d.patientNameSnapshot,d.doctorNameSnapshot??'',d.invoiceType,d.grandTotalPaise/100,d.paidAmountPaise/100,d.outstandingAmountPaise/100,d.refundedAmountPaise/100,d.creditNoteAmountPaise/100,d.status]);
  }
 }
 if(rows.length>=limit)throw new BadRequestError('More than 5,000 rows. Choose a shorter date range to export all matching records.');
 const totals=columns.map((c,i)=>c.endsWith('(₹)')?rows.reduce((s,r)=>s+Math.round(Number(r[i]??0)*100),0)/100:null);
 sendSuccess(res,{columns,rows,totals,kind,from,to});
}));
export const reportsRoutes=router;

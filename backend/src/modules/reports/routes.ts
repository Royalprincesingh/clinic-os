import {buildReportXlsx} from './xlsx.js';
import {a5PrintService} from '../../services/print/a5PrintService.js';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { requireTenantContext } from '../../middleware/index.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../shared/response.js';
import { BadRequestError } from '../../shared/errors.js';
import { InvoiceModel, RefundRequestModel, PatientAdvanceModel, CashClosingModel } from '../billing/model.js';
import { PaymentModel } from '../payments/model.js';
import { Expense } from '../expenses/model.js';

const router=Router();
router.use(requireTenantContext,authorize([PERMISSIONS.REPORTS_VIEW]));
const query=z.object({kind:z.enum(['billing','pharmacy','doctor','dues','gst','payments','expenses','patient','medicine','refunds','discounts','advances','cash_closing','summary','user_collections']),from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)});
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
 if(kind==='refunds'){
  const docs=await RefundRequestModel.find({...scope,status:'completed',processedAt:date}).sort({processedAt:-1}).limit(limit).lean();
  columns=['Refund','Patient','Method','Refunded (₹)','Status'];
  rows=docs.map(d=>[d.refundNumber,d.patientNameSnapshot,d.refundMethod,d.refundAmountPaise/100,d.status]);
 }else if(kind==='advances'){
  const docs=await PatientAdvanceModel.find({...scope,receivedAt:date,amountReceivedPaise:{$exists:true}}).sort({receivedAt:-1}).limit(limit).lean();
  columns=['Advance','Patient','Received date','Received (₹)','Applied to date (₹)','Refunded to date (₹)','Balance now (₹)'];
  rows=docs.map(d=>[d.advanceNumber,d.patientNameSnapshot,d.receivedAt.toISOString(),d.amountReceivedPaise/100,d.amountAppliedPaise/100,d.amountRefundedPaise/100,d.balancePaise/100]);
 }else if(kind==='cash_closing'){
  const docs=await CashClosingModel.find({...scope,closingDate:date}).sort({closingDate:-1}).limit(limit).lean();
  columns=['Closing','Date','Expected (₹)','Actual (₹)','Difference (₹)','Status'];
  rows=docs.map(d=>[d.closingNumber,d.closingDate.toISOString(),d.expectedDrawerPaise/100,d.actualDrawerPaise/100,d.discrepancyPaise/100,d.status]);
 }else if(kind==='user_collections'){
  const docs=await PaymentModel.aggregate([{$match:{...scope,paymentDate:date,status:{$in:['captured','settled']}}},{$group:{_id:'$receivedBy',count:{$sum:1},amount:{$sum:'$amountPaise'}}},{$lookup:{from:'users',localField:'_id',foreignField:'_id',as:'staff'}},{$sort:{amount:-1}},{$limit:limit}]);
  columns=['Staff','Payments','Collected (₹)'];
  rows=docs.map(d=>[d.staff?.[0]?.name??String(d._id??'Unknown'),d.count,d.amount/100]);
 }else if(kind==='summary'){
  const [b,p,a,r,e]=await Promise.all([
   InvoiceModel.aggregate([{$match:{...scope,isLocked:true,status:{$nin:['draft','cancelled']},finalizedAt:date}},{$group:{_id:null,total:{$sum:'$grandTotalPaise'}}}]),
   PaymentModel.aggregate([{$match:{...scope,paymentDate:date,status:{$in:['captured','settled']}}},{$group:{_id:null,total:{$sum:'$amountPaise'}}}]),
   PatientAdvanceModel.aggregate([{$match:{...scope,receivedAt:date}},{$group:{_id:null,total:{$sum:'$amountReceivedPaise'}}}]),
   RefundRequestModel.aggregate([{$match:{...scope,status:'completed',processedAt:date}},{$group:{_id:null,total:{$sum:'$refundAmountPaise'}}}]),
   Expense.aggregate([{$match:{...scope,status:'paid',paidAt:date}},{$group:{_id:null,total:{$sum:'$totalAmountPaise'}}}])
  ]);
  const n=(x:any[])=>Number(x[0]?.total??0)/100;
  columns=['Metric','Amount'];
  rows=[['Gross billed',n(b)],['Incoming recorded payments (includes advances)',n(p)],['Advance receipts (subset, not extra income)',n(a)],['Recorded invoice refunds paid',n(r)],['Expense payments',n(e)],['Recorded payment movement (not profit; excludes unrecorded movements)',n(p)-n(r)-n(e)]];
 }else if(kind==='medicine'){
  const docs=await InvoiceModel.aggregate([{$match:{...scope,isLocked:true,status:{$nin:['draft','cancelled']},finalizedAt:date}},{$unwind:'$lineItems'},{$match:{'lineItems.itemType':'medicine'}},{$group:{_id:{medicine:'$lineItems.medicineId',name:'$lineItems.description'},qty:{$sum:'$lineItems.quantity'},gross:{$sum:'$lineItems.netAmountPaise'}}},{$sort:{gross:-1}},{$limit:limit}]);
  columns=['Medicine','Gross units billed','Gross line sales (₹)'];
  rows=docs.map(d=>[d._id.name,d.qty,d.gross/100]);
 }else if(kind==='payments'){
  const docs=await PaymentModel.find({...scope,paymentDate:date,status:{$in:['captured','settled']}}).sort({paymentDate:-1}).limit(limit).lean();
  columns=['Payment number','Date','Method','Amount (₹)','Invoice ID'];
  rows=docs.map(d=>[d.paymentNumber,d.paymentDate.toISOString(),d.paymentMethod,d.amountPaise/100,String(d.invoiceId??'')]);
 }else if(kind==='expenses'){
  const docs=await Expense.find({...scope,expenseDate:date}).sort({expenseDate:-1}).limit(limit).lean();
  columns=['Expense number','Date','Description','Method','Status','Recorded amount (₹)','Paid amount (₹)'];
  rows=docs.map(d=>[d.expenseNumber,d.expenseDate.toISOString(),d.description,d.paymentMethod,d.status,d.totalAmountPaise/100,d.status==='paid'&&d.paidAt?d.totalAmountPaise/100:0]);
 }else{
  const filter:Record<string,unknown>={...scope,isLocked:true,status:{$nin:['draft','cancelled']},finalizedAt:date};
  if(kind==='pharmacy')filter['lineItems.itemType']='medicine';
  if(kind==='gst')filter.gstRegisteredAtBilling={$ne:false};
  if(kind==='doctor')filter.doctorId={$exists:true,$ne:null};
  if(kind==='dues')filter.outstandingAmountPaise={$gt:0};
  if(kind==='discounts')filter.$or=[{totalItemDiscountsPaise:{$gt:0}},{invoiceLevelDiscountAmountPaise:{$gt:0}}];
  if(kind==='patient'){if(typeof req.query.patientId!=='string'||!Types.ObjectId.isValid(req.query.patientId))throw new BadRequestError('Select a patient for their statement');filter.patientId=new Types.ObjectId(req.query.patientId);}
  const docs=await InvoiceModel.find(filter).sort({finalizedAt:-1}).limit(limit).lean();
  if(kind==='discounts'){
   columns=['Invoice','Patient','Item discounts (₹)','Invoice discount (₹)','Billed (₹)'];
   rows=docs.map(d=>[d.invoiceNumber,d.patientNameSnapshot,d.totalItemDiscountsPaise/100,d.invoiceLevelDiscountAmountPaise/100,d.grandTotalPaise/100]);
  }else if(kind==='pharmacy'){
   columns=['Invoice','Date','Patient','Type','Medicine units','Gross medicine sales (₹)'];
   rows=docs.map(d=>{const items=d.lineItems.filter(i=>i.itemType==='medicine');return [d.invoiceNumber,d.finalizedAt?.toISOString()??'',d.patientNameSnapshot,d.invoiceType,items.reduce((n,i)=>n+i.quantity,0),items.reduce((n,i)=>n+i.netAmountPaise,0)/100];});
  }else if(kind==='gst'){
   columns=['Invoice','Date','Taxable value (₹)','CGST (₹)','SGST (₹)','IGST (₹)','GST (₹)','Invoice total (₹)','Credit note amount (₹)'];
   rows=docs.map(d=>[d.invoiceNumber,d.finalizedAt?.toISOString()??'',d.taxableTotalPaise/100,d.cgstTotalPaise/100,d.sgstTotalPaise/100,d.igstTotalPaise/100,d.taxTotalPaise/100,d.grandTotalPaise/100,d.creditNoteAmountPaise/100]);
  }else{
   columns=['Invoice','Date','Patient','Doctor','Type','Billed (₹)','Paid (₹)','Due (₹)','Refunded (₹)','Credit note (₹)','Status'];
   rows=docs.map(d=>[d.invoiceNumber,d.finalizedAt?.toISOString()??'',d.patientNameSnapshot,d.doctorNameSnapshot??'',d.invoiceType,d.grandTotalPaise/100,d.paidAmountPaise/100,d.outstandingAmountPaise/100,d.refundedAmountPaise/100,d.creditNoteAmountPaise/100,d.status]);
  }
 }
 if(rows.length>=limit)throw new BadRequestError('More than 5,000 rows. Choose a shorter date range to export all matching records.');
 const totals=columns.map((c,i)=>c.endsWith('(₹)')?rows.reduce((s,r)=>s+Math.round(Number(r[i]??0)*100),0)/100:null);
 const format=req.query.format;
 if(format==='xlsx'||format==='pdf'){
  if(format==='pdf'&&rows.length>1000)throw new BadRequestError('PDF supports up to 1,000 rows. Shorten the date range or export Excel.');
  const title='Clinic billing — '+kind.replaceAll('_',' ');
  const period=from+' to '+to+' (IST)';
  const bytes=format==='xlsx'?buildReportXlsx(columns,rows,totals,title,period):await a5PrintService.generateReportPdf(title,period,columns,rows,totals);
  res.set({'Content-Type':format==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/pdf','Content-Disposition':'attachment; filename="'+kind+'-'+from+'-'+to+'.'+format+'"','Cache-Control':'private, no-store'});
  res.send(bytes);return;
 }
 sendSuccess(res,{columns,rows,totals,kind,from,to});
}));
export const reportsRoutes=router;

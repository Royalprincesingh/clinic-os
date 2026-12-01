import { Types } from 'mongoose';
import {indiaDate,visitCounts} from '../patients/visits.js';
import { InvoiceModel } from '../billing/model.js';
import { PaymentModel } from '../payments/model.js';
import { PatientModel } from '../patients/model.js';
import { Expense } from '../expenses/model.js';
export class DashboardService{
 async getOverview(clinicId:string,branchId:string,today=indiaDate()){
  const start=new Date(today+'T00:00:00+05:30'),end=new Date(today+'T23:59:59.999+05:30');
  const scope={clinicId:new Types.ObjectId(clinicId),branchId:new Types.ObjectId(branchId)};
  const finalized={...scope,isLocked:true,status:{$nin:['draft','cancelled']}};
  const [registeredPatients,newPatientsToday,billed,collected,dues,expenses,recentBills,visits]=await Promise.all([
   PatientModel.countDocuments({clinicId:{$in:[clinicId,scope.clinicId]},archivedAt:null}),
   PatientModel.countDocuments({clinicId:{$in:[clinicId,scope.clinicId]},archivedAt:null,createdAt:{$gte:start,$lte:end}}),
   InvoiceModel.aggregate([{$match:{...finalized,finalizedAt:{$gte:start,$lte:end}}},{$group:{_id:null,total:{$sum:'$grandTotalPaise'},count:{$sum:1}}}]),
   PaymentModel.aggregate([{$match:{...scope,status:{$in:['captured','settled']},paymentDate:{$gte:start,$lte:end}}},{$group:{_id:null,total:{$sum:'$amountPaise'}}}]),
   InvoiceModel.aggregate([{$match:{...finalized,outstandingAmountPaise:{$gt:0}}},{$group:{_id:null,total:{$sum:'$outstandingAmountPaise'}}}]),
   Expense.aggregate([{$match:{...scope,status:'paid',paidAt:{$gte:start,$lte:end}}},{$group:{_id:null,total:{$sum:'$totalAmountPaise'}}}]),
   InvoiceModel.find(finalized).sort({finalizedAt:-1}).limit(10).select('invoiceNumber patientNameSnapshot grandTotalPaise outstandingAmountPaise status').lean(),
   visitCounts(clinicId,branchId,today)
  ]);
  return {date:today,registeredPatients,newPatientsToday,visitsToday:visits.total,firstVisitsToday:visits.first,repeatVisitsToday:visits.repeat,invoicesToday:billed[0]?.count??0,revenueToday:billed[0]?.total??0,collectionsToday:collected[0]?.total??0,outstandingDues:dues[0]?.total??0,expensesToday:expenses[0]?.total??0,recentBills};
 }
}
export const dashboardService=new DashboardService();

import {Router} from 'express';
import mongoose,{Schema} from 'mongoose';
import {requireTenantContext} from '../../middleware/index.js';
import {authorize} from '../../middleware/authorize.js';
import {PERMISSIONS} from '@clinic-os/permissions';
import {RecurringExpenseReminder} from '../expenses/model.js';
import {asyncHandler} from '../../utils/asyncHandler.js';
import {sendSuccess} from '../../shared/response.js';
import {NotFoundError} from '../../shared/errors.js';
const schema=new Schema({clinicId:{type:String,required:true},branchId:{type:String,required:true},userId:{type:String,required:true},notificationId:{type:String,required:true},readAt:{type:Date,default:Date.now}});
schema.index({clinicId:1,branchId:1,userId:1,notificationId:1},{unique:true});
schema.index({readAt:1},{expireAfterSeconds:90*86400});
const ReadState=mongoose.model('BillingNotificationRead',schema);
const router=Router();
router.use(requireTenantContext,authorize([PERMISSIONS.EXPENSES_READ]));
async function list(clinicId:string,branchId:string){
 const reminders=await RecurringExpenseReminder.find({clinicId,isActive:true,$or:[{branchId},{branchId:null}],nextDueDate:{$lte:new Date(Date.now()+30*86400000)}}).sort({nextDueDate:1}).limit(200).lean();
 return reminders.filter(r=>r.nextDueDate.getTime()-Math.max(0,r.reminderDaysBefore??3)*86400000<=Date.now()).map(r=>({id:'expense-'+r._id+'-'+r.nextDueDate.toISOString().slice(0,10),title:'Expense due: '+r.title,message:r.categoryName+' · ₹'+(r.expectedAmountPaise/100).toLocaleString('en-IN')+' · '+r.nextDueDate.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'}),createdAt:r.nextDueDate,type:'warning'}));
}
router.get('/',asyncHandler(async(req,res)=>{
 const clinicId=req.tenantId!,branchId=req.branchId!,userId=req.actor!.userId;
 const items=await list(clinicId,branchId);
 const reads=await ReadState.find({clinicId,branchId,userId,notificationId:{$in:items.map(n=>n.id)}}).select('notificationId').lean();
 const read=new Set(reads.map(r=>r.notificationId));
 sendSuccess(res,items.map(n=>({...n,read:read.has(n.id)})));
}));
router.patch('/:id/read',asyncHandler(async(req,res)=>{
 const clinicId=req.tenantId!,branchId=req.branchId!,userId=req.actor!.userId;
 if(!(await list(clinicId,branchId)).some(n=>n.id===req.params.id))throw new NotFoundError('Notification');
 await ReadState.updateOne({clinicId,branchId,userId,notificationId:req.params.id},{$set:{readAt:new Date()}},{upsert:true});
 sendSuccess(res,{read:true});
}));
export const notificationsRoutes=router;

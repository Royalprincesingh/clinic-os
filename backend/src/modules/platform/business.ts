import {Router} from 'express';
import mongoose,{Schema,Types} from 'mongoose';
import {z} from 'zod';
import {Clinic,Branch} from '../branches/model.js';
import {UserModel} from '../users/model.js';
import {ClinicSubscription,Renewal,CredentialEvent} from './subscriptions.js';
import {pingDatabase} from '../../config/database.js';
import {pingRedis} from '../../config/redis.js';
import {asyncHandler} from '../../utils/asyncHandler.js';
import {BadRequestError,NotFoundError} from '../../shared/errors.js';
import {sendSuccess,sendCreated} from '../../shared/response.js';
import {requireTenantContext} from '../../middleware/tenantContext.js';

const Audit=mongoose.model('PlatformBusinessAudit',new Schema({actor:{type:String,required:true},action:{type:String,required:true},tenantId:String,resourceId:String},{timestamps:true}));
const Ticket=mongoose.model('PlatformSupportTicket',new Schema({tenantId:{type:String,required:true,index:true},subject:{type:String,required:true},message:{type:String,required:true},status:{type:String,enum:['open','in_progress','resolved'],default:'open'},reply:String},{timestamps:true}));
const Announcement=mongoose.model('PlatformAnnouncement',new Schema({title:{type:String,required:true},message:{type:String,required:true},tenantId:{type:String,default:null,index:true},active:{type:Boolean,default:true}},{timestamps:true}));
const profileSchema=z.object({name:z.string().trim().min(2).max(160),primaryMobile:z.string().trim().regex(/^\+?[0-9]{10,15}$/),address:z.string().trim().min(3).max(400),city:z.string().trim().min(2).max(100),state:z.string().trim().min(2).max(100),postalCode:z.string().trim().min(3).max(20)}).strict();
const ticketSchema=z.object({subject:z.string().trim().min(3).max(120),message:z.string().trim().min(5).max(3000)}).strict();
const replySchema=z.object({status:z.enum(['open','in_progress','resolved']),reply:z.string().trim().max(3000)}).strict().refine(v=>v.status!=='resolved'||v.reply.length>0,'Resolution required');
const announcementSchema=z.object({title:z.string().trim().min(3).max(120),message:z.string().trim().min(3).max(2000),tenantId:z.string().trim().max(100).nullable().default(null)}).strict();
function parse<T>(s:z.ZodType<T>,body:unknown):T{const p=s.safeParse(body);if(!p.success)throw new BadRequestError(p.error.issues.map(i=>i.message).join('; '));return p.data;}
function id(v:string|undefined){if(!v||!Types.ObjectId.isValid(v))throw new BadRequestError('Invalid ID');return v;}
async function audit(actor:string,action:string,tenantId?:string,resourceId?:string){await Audit.create({actor,action,tenantId,resourceId});}
function paging(q:unknown){const n=Number(q);return Number.isSafeInteger(n)&&n>0?Math.min(n,10000):1;}
export const businessRoutes=Router();
businessRoutes.get('/dashboard',asyncHandler(async(_req,res)=>{
 const now=new Date(),soon=new Date(now.getTime()+15*86400000);
 const monthStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1));
 const [total,active,suspended,assigned,expired,expiring,month,upcoming,openTickets]=await Promise.all([
  Clinic.countDocuments({archivedAt:null}),Clinic.countDocuments({archivedAt:null,isActive:true,status:{$in:['active','trial','onboarding']}}),Clinic.countDocuments({status:'suspended',archivedAt:null}),
  ClinicSubscription.countDocuments(),ClinicSubscription.countDocuments({expiresAt:{$lte:now}}),ClinicSubscription.countDocuments({expiresAt:{$gt:now,$lte:soon}}),
  Renewal.aggregate([{$match:{createdAt:{$gte:monthStart}}},{$group:{_id:null,revenuePaise:{$sum:'$paidPaise'},renewals:{$sum:1}}}]),
  ClinicSubscription.find({expiresAt:{$gt:now,$lte:soon}}).sort({expiresAt:1}).limit(20).lean(),Ticket.countDocuments({status:{$ne:'resolved'}})
 ]);
 const clinics=await Clinic.find({tenantId:{$in:upcoming.map(x=>x.tenantId)}}).select('name tenantId').lean();
 sendSuccess(res,{total,active,suspended,assigned,expired,expiring,monthlyRevenuePaise:month[0]?.revenuePaise??0,monthlyRenewals:month[0]?.renewals??0,openTickets,upcoming:upcoming.map(x=>({tenantId:x.tenantId,clinicName:clinics.find(c=>c.tenantId===x.tenantId)?.name??x.tenantId,planName:x.planName,expiresAt:x.expiresAt}))});
}));
businessRoutes.get('/clinics/:id/profile',asyncHandler(async(req,res)=>{
 const c=await Clinic.findById(id(req.params.id)).select('tenantId name primaryMobile address city state postalCode').lean();if(!c)throw new NotFoundError('Clinic');
 const [staff,branches]=await Promise.all([UserModel.countDocuments({tenantId:c.tenantId,archivedAt:null}),Branch.countDocuments({tenantId:c.tenantId,archivedAt:null})]);sendSuccess(res,{...c,staff,branches});
}));
businessRoutes.patch('/clinics/:id/profile',asyncHandler(async(req,res)=>{
 const p=parse(profileSchema,req.body),c=await Clinic.findOneAndUpdate({_id:id(req.params.id),archivedAt:null},{$set:p},{new:true,runValidators:true});if(!c)throw new NotFoundError('Clinic');await audit(res.locals.platformActor,'clinic_profile_updated',c.tenantId,String(c._id));sendSuccess(res,{updated:true});
}));
businessRoutes.get('/revenue',asyncHandler(async(req,res)=>{
 const page=paging(req.query.page);const [items,total]=await Promise.all([Renewal.find().sort({createdAt:-1,_id:-1}).skip((page-1)*20).limit(20).lean(),Renewal.countDocuments()]);
 const clinics=await Clinic.find({tenantId:{$in:items.map(x=>x.tenantId)}}).select('name tenantId').lean();
 sendSuccess(res,{items:items.map(x=>({...x,clinicName:clinics.find(c=>c.tenantId===x.tenantId)?.name??x.tenantId})),page,total,totalPages:Math.max(1,Math.ceil(total/20))});
}));
businessRoutes.get('/revenue/:id/receipt',asyncHandler(async(req,res)=>{
 const r=await Renewal.findById(id(req.params.id)).lean();if(!r)throw new NotFoundError('Renewal');
 const c=await Clinic.findOne({tenantId:r.tenantId}).select('name clinicCode').lean();
 sendSuccess(res,{receiptNumber:'SUB-'+String(r._id).toUpperCase(),clinicName:c?.name??r.tenantId,clinicCode:c?.clinicCode,planName:r.planName,paidPaise:r.paidPaise,paymentMethod:r.paymentMethod,reference:r.reference,startsAt:r.startsAt,expiresAt:r.expiresAt,createdAt:r.createdAt});
}));
businessRoutes.get('/audit',asyncHandler(async(_req,res)=>{
 const [general,credentials,renewals,clinicEvents]=await Promise.all([Audit.find().sort({createdAt:-1}).limit(100).lean(),CredentialEvent.find().sort({createdAt:-1}).limit(100).lean(),Renewal.find().select('actor tenantId createdAt').sort({createdAt:-1}).limit(100).lean(),mongoose.connection.collection('platformevents').find({},{projection:{actor:1,clinicId:1,action:1,createdAt:1}}).sort({createdAt:-1}).limit(100).toArray()]);
 sendSuccess(res,[...general,...credentials,...renewals.map(x=>({...x,action:'subscription_renewed'})),...clinicEvents.map(x=>({_id:String(x._id),actor:String(x.actor??''),action:String(x.action??''),tenantId:String(x.clinicId??''),createdAt:String(x.createdAt??'')}))].sort((a,b)=>new Date(String(b.createdAt??0)).getTime()-new Date(String(a.createdAt??0)).getTime()).slice(0,100));
}));
businessRoutes.get('/support',asyncHandler(async(_req,res)=>{sendSuccess(res,await Ticket.find().sort({updatedAt:-1}).limit(100).lean());}));
businessRoutes.patch('/support/:id',asyncHandler(async(req,res)=>{const p=parse(replySchema,req.body),t=await Ticket.findByIdAndUpdate(id(req.params.id),{$set:p},{new:true,runValidators:true});if(!t)throw new NotFoundError('Ticket');await audit(res.locals.platformActor,'support_updated',t.tenantId,String(t._id));sendSuccess(res,t);}));
businessRoutes.get('/announcements',asyncHandler(async(_req,res)=>{sendSuccess(res,await Announcement.find().sort({createdAt:-1}).limit(100).lean());}));
businessRoutes.post('/announcements',asyncHandler(async(req,res)=>{const p=parse(announcementSchema,req.body);if(p.tenantId&&!await Clinic.exists({tenantId:p.tenantId,archivedAt:null}))throw new NotFoundError('Clinic');const a=await Announcement.create(p);await audit(res.locals.platformActor,'announcement_created',p.tenantId??undefined,String(a._id));sendCreated(res,a);}));
businessRoutes.patch('/announcements/:id',asyncHandler(async(req,res)=>{const p=parse(z.object({active:z.boolean()}).strict(),req.body);const a=await Announcement.findByIdAndUpdate(id(req.params.id),{$set:p},{new:true});if(!a)throw new NotFoundError('Announcement');await audit(res.locals.platformActor,'announcement_status_updated',a.tenantId??undefined,String(a._id));sendSuccess(res,a);}));
businessRoutes.get('/system-health',asyncHandler(async(_req,res)=>{const [database,redis]=await Promise.all([pingDatabase(),pingRedis()]);sendSuccess(res,{database,redis,api:true,uptimeSeconds:Math.floor(process.uptime()),checkedAt:new Date()});}));
export const clinicSupportRoutes=Router();
clinicSupportRoutes.use(requireTenantContext);
clinicSupportRoutes.get('/support',asyncHandler(async(req,res)=>{sendSuccess(res,await Ticket.find({tenantId:req.tenantId}).sort({updatedAt:-1}).limit(100).lean());}));
clinicSupportRoutes.post('/support',asyncHandler(async(req,res)=>{const p=parse(ticketSchema,req.body);sendCreated(res,await Ticket.create({...p,tenantId:req.tenantId}));}));
clinicSupportRoutes.get('/announcements',asyncHandler(async(req,res)=>{sendSuccess(res,await Announcement.find({active:true,$or:[{tenantId:null},{tenantId:req.tenantId}]}).sort({createdAt:-1}).limit(50).lean());}));
clinicSupportRoutes.get('/subscription',asyncHandler(async(req,res)=>{const sub=await ClinicSubscription.findOne({tenantId:req.tenantId}).select('planName startsAt expiresAt').lean();const days=sub?Math.ceil((sub.expiresAt.getTime()-Date.now())/86400000):null;sendSuccess(res,{subscription:sub,daysRemaining:days,renewalReminder:days!==null&&days<=15});}));

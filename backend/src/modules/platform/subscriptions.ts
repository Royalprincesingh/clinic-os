import mongoose,{Schema,Types} from 'mongoose';
import {Router} from 'express';
import bcrypt from 'bcryptjs';
import {z} from 'zod';
import {Clinic} from '../branches/model.js';
import { resolveTenantKeys } from '../../shared/tenantIds.js';
import {UserModel} from '../users/model.js';
import {Session,RefreshToken,PasswordResetToken} from '../auth/model.js';
import {config} from '../../config/index.js';
import {cacheDel} from '../../config/redis.js';
import {asyncHandler} from '../../utils/asyncHandler.js';
import {BadRequestError,ConflictError,NotFoundError,UnauthorizedError,ForbiddenError} from '../../shared/errors.js';
import {sendCreated,sendSuccess} from '../../shared/response.js';
import {sensitiveRateLimiter} from '../../middleware/rateLimiter.js';

export const OPTIONAL_MODULES=['expenses','accounts','reports'] as const;
const planSchema=z.object({staffLimit:z.number().int().min(0).max(100000).default(0),branchLimit:z.number().int().min(0).max(10000).default(0),disabledModules:z.array(z.enum(OPTIONAL_MODULES)).max(3).default([]),name:z.string().trim().min(2).max(80),durationDays:z.number().int().min(1).max(3650),pricePaise:z.number().int().min(0).max(100000000),active:z.boolean().default(true)}).strict();
const renewalSchema=z.object({planId:z.string().regex(/^[a-f0-9]{24}$/i),requestId:z.string().uuid(),paymentMethod:z.enum(['cash','upi','bank_transfer','card','complimentary']),reference:z.string().trim().max(150).default('')}).strict();
const passwordSchema=z.object({adminPassword:z.string().min(1).max(128),newPassword:z.string().min(12).max(72).refine(v=>Buffer.byteLength(v,'utf8')<=72)}).strict();
function parse<T>(s:z.ZodType<T>,body:unknown):T{const p=s.safeParse(body);if(!p.success)throw new BadRequestError(p.error.issues.map(i=>i.path.join('.')+': '+i.message).join('; '));return p.data;}
const entitlementFields={staffLimit:{type:Number,default:0},branchLimit:{type:Number,default:0},disabledModules:{type:[String],default:()=>[]}};
const planModel=new Schema({...entitlementFields,name:{type:String,required:true,unique:true},durationDays:{type:Number,required:true},pricePaise:{type:Number,required:true},active:{type:Boolean,default:true}},{timestamps:true});
const subModel=new Schema({...entitlementFields,capacityRevision:{type:Number,default:0},tenantId:{type:String,required:true,unique:true},planId:{type:Schema.Types.ObjectId,required:true},planName:{type:String,required:true},startsAt:{type:Date,required:true},expiresAt:{type:Date,required:true},pricePaise:{type:Number,required:true}},{timestamps:true});
const historyModel=new Schema({...entitlementFields,tenantId:{type:String,required:true,index:true},requestId:{type:String,required:true},planId:{type:Schema.Types.ObjectId,required:true},planName:{type:String,required:true},durationDays:{type:Number,required:true},pricePaise:{type:Number,required:true},paidPaise:{type:Number,required:true},paymentMethod:{type:String,required:true},reference:String,startsAt:{type:Date,required:true},expiresAt:{type:Date,required:true},actor:{type:String,required:true}},{timestamps:true});
historyModel.index({tenantId:1,requestId:1},{unique:true});
const eventModel=new Schema({tenantId:{type:String,required:true},ownerId:{type:String,required:true},actor:{type:String,required:true},action:{type:String,required:true}},{timestamps:true});
export const SubscriptionPlan=mongoose.model('PlatformSubscriptionPlan',planModel);
export const ClinicSubscription=mongoose.model('PlatformClinicSubscription',subModel);
export const Renewal=mongoose.model('PlatformSubscriptionRenewal',historyModel);
export const CredentialEvent=mongoose.model('PlatformCredentialEvent',eventModel);

export async function assertSubscriptionAccess(tenantId:string){
 if(process.env.PLATFORM_ENABLED!=='true')return;
 const {allKeys}=await resolveTenantKeys(tenantId);
 const subscription=await ClinicSubscription.findOne({tenantId:allKeys.length>1?{$in:allKeys}:tenantId}).select('expiresAt').lean();
 if(subscription&&subscription.expiresAt.getTime()<=Date.now())throw new UnauthorizedError('Clinic subscription expired. Contact the platform administrator to renew.');
}
function checkedId(id:string|undefined){if(!id||!Types.ObjectId.isValid(id))throw new BadRequestError('Invalid ID');return id;}
async function getClinic(id:string|undefined){const c=await Clinic.findOne({_id:checkedId(id),archivedAt:null}).lean();if(!c)throw new NotFoundError('Clinic');return c;}
async function getOwners(tenantId:string){return UserModel.find({tenantId,role:'clinic_owner',archivedAt:null}).select('_id name email isActive').sort({name:1}).lean();}
export const subscriptionRoutes=Router();
subscriptionRoutes.get('/plans',asyncHandler(async(_req,res)=>{sendSuccess(res,await SubscriptionPlan.find().sort({active:-1,name:1}).limit(200).lean());}));
subscriptionRoutes.post('/plans',asyncHandler(async(req,res)=>{const p=parse(planSchema,req.body);if(await SubscriptionPlan.exists({name:p.name}))throw new ConflictError('Plan name already exists');sendCreated(res,await SubscriptionPlan.create(p));}));
subscriptionRoutes.patch('/plans/:id',asyncHandler(async(req,res)=>{const p=parse(planSchema,req.body);const plan=await SubscriptionPlan.findByIdAndUpdate(checkedId(req.params.id),{$set:p},{new:true,runValidators:true});if(!plan)throw new NotFoundError('Plan');sendSuccess(res,plan);}));
subscriptionRoutes.get('/clinics/:id/subscription',asyncHandler(async(req,res)=>{
 const c=await getClinic(req.params.id),tenantId=c.tenantId;
 const [subscription,history,owners]=await Promise.all([ClinicSubscription.findOne({tenantId}).lean(),Renewal.find({tenantId}).sort({createdAt:-1,_id:-1}).limit(100).lean(),getOwners(tenantId)]);
 sendSuccess(res,{clinicId:String(c._id),tenantId,subscription,history,owners,status:!subscription?'unassigned':subscription.expiresAt.getTime()<=Date.now()?'expired':'active'});
}));
subscriptionRoutes.post('/clinics/:id/renew',asyncHandler(async(req,res)=>{
 const c=await getClinic(req.params.id),input=parse(renewalSchema,req.body);
 if(['archived','cancelled'].includes(c.status))throw new BadRequestError('Clinic is archived or cancelled');
 const session=await mongoose.startSession();
 let result:unknown;
 try{await session.withTransaction(async()=>{
  const existing=await Renewal.findOne({tenantId:c.tenantId,requestId:input.requestId}).session(session).lean();
  if(existing){if(String(existing.planId)!==input.planId||existing.paymentMethod!==input.paymentMethod||existing.reference!==input.reference)throw new ConflictError('Renewal request already used');result=existing;return;}
  const p=await SubscriptionPlan.findOne({_id:input.planId,active:true}).session(session).lean();
  if(!p)throw new NotFoundError('Active subscription plan');
  if(input.paymentMethod!=='cash'&&input.paymentMethod!=='complimentary'&&p.pricePaise>0&&!input.reference)throw new BadRequestError('Enter confirmed payment reference');
  const current=await ClinicSubscription.findOne({tenantId:c.tenantId}).session(session);
  const now=new Date(),startsAt=current&&current.expiresAt>now?current.expiresAt:now;
  const expiresAt=new Date(startsAt.getTime()+p.durationDays*86400000);
  const [record]=await Renewal.create([{tenantId:c.tenantId,requestId:input.requestId,planId:p._id,planName:p.name,durationDays:p.durationDays,staffLimit:p.staffLimit,branchLimit:p.branchLimit,disabledModules:p.disabledModules,pricePaise:p.pricePaise,paidPaise:input.paymentMethod==='complimentary'?0:p.pricePaise,paymentMethod:input.paymentMethod,reference:input.reference,startsAt,expiresAt,actor:res.locals.platformActor}],{session});
  await ClinicSubscription.findOneAndUpdate({tenantId:c.tenantId},{$set:{planId:p._id,planName:p.name,startsAt:current&&current.expiresAt>now?current.startsAt:now,expiresAt,pricePaise:p.pricePaise,staffLimit:p.staffLimit,branchLimit:p.branchLimit,disabledModules:p.disabledModules}},{upsert:true,session,runValidators:true});
  result=record;
 });}finally{await session.endSession();}
 sendSuccess(res,result,'Subscription renewed; payment recorded manually');
}));
subscriptionRoutes.post('/clinics/:id/owners/:ownerId/reset-password',sensitiveRateLimiter,asyncHandler(async(req,res)=>{
 const c=await getClinic(req.params.id),ownerId=checkedId(req.params.ownerId),input=parse(passwordSchema,req.body);
 const configuredHash=process.env.PLATFORM_ADMIN_PASSWORD_HASH;
 if(!configuredHash||!await bcrypt.compare(input.adminPassword,configuredHash))throw new ForbiddenError('Super Admin password confirmation failed');
 const passwordHash=await bcrypt.hash(input.newPassword,config.auth.bcryptSaltRounds);
 const session=await mongoose.startSession();
 try{await session.withTransaction(async()=>{
  const owner=await UserModel.findOne({_id:ownerId,tenantId:c.tenantId,role:'clinic_owner',archivedAt:null}).session(session);
  if(!owner)throw new NotFoundError('Clinic owner');
  await UserModel.updateOne({_id:owner._id,tenantId:c.tenantId},{$set:{passwordHash}},{session});
  await UserModel.collection.updateOne({_id:owner._id},{$unset:{lockedUntil:'',failedLoginAttempts:''}},{session});
  const now=new Date();
  await Session.updateMany({userId:owner._id,status:'active'},{$set:{status:'revoked',revokedAt:now,revokedReason:'password_reset'}},{session});
  await RefreshToken.updateMany({userId:owner._id,isRevoked:false},{$set:{isRevoked:true,revokedAt:now,revokedReason:'password_reset'}},{session});
  await PasswordResetToken.updateMany({userId:owner._id,isUsed:false},{$set:{isUsed:true,usedAt:now}},{session});
  await CredentialEvent.create([{tenantId:c.tenantId,ownerId,actor:res.locals.platformActor,action:'reset_password'}],{session});
 });}finally{await session.endSession();}
 await cacheDel([`auth:failed:${ownerId}`,`auth:lockout:${ownerId}`]);
 sendSuccess(res,{reset:true},'Owner password reset and prior sessions revoked');
}));

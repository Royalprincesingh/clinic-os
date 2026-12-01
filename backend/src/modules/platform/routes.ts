import {Router} from 'express';
import {businessRoutes} from './business.js';
import {subscriptionRoutes,ClinicSubscription} from './subscriptions.js';
import crypto from 'node:crypto';
import mongoose,{Schema,Types} from 'mongoose';
import bcrypt from 'bcryptjs';
import {z} from 'zod';
import {Clinic,Branch} from '../branches/model.js';
import {UserModel} from '../users/model.js';
import {asyncHandler} from '../../utils/asyncHandler.js';
import {authRateLimiter} from '../../middleware/rateLimiter.js';
import {config} from '../../config/index.js';
import {BadRequestError,ConflictError,NotFoundError,UnauthorizedError} from '../../shared/errors.js';
import {sendSuccess,sendCreated} from '../../shared/response.js';

const hash=(v:string)=>crypto.createHash('sha256').update(v).digest('hex');
const settings=()=>{
 const email=process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();
 const passwordHash=process.env.PLATFORM_ADMIN_PASSWORD_HASH?.trim();
 if(process.env.PLATFORM_ENABLED!=='true'||!email||!passwordHash||!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(passwordHash))throw new NotFoundError('Platform administration');
 return {email,passwordHash,version:hash(email+'\n'+passwordHash)};
};
const sessions=new Schema({tokenHash:{type:String,required:true,unique:true},version:{type:String,required:true},expiresAt:{type:Date,required:true,index:{expires:0}}},{timestamps:true});
const events=new Schema({actor:{type:String,required:true},clinicId:{type:String,required:true},action:{type:String,required:true},reason:String},{timestamps:true});
const PlatformSession=mongoose.model('PlatformSession',sessions);
const PlatformEvent=mongoose.model('PlatformEvent',events);
const PlatformOwnerEmail=mongoose.model('PlatformOwnerEmail',new Schema({_id:{type:String,required:true}},{timestamps:true}));
const router=Router();
const loginSchema=z.object({email:z.string().trim().email().toLowerCase(),password:z.string().min(1).max(128)}).strict();
const clinicSchema=z.object({name:z.string().trim().min(2).max(120),ownerName:z.string().trim().min(2).max(100),email:z.string().trim().email().toLowerCase(),mobile:z.string().trim().regex(/^\+?[0-9]{10,15}$/),password:z.string().min(12).max(72).refine(v=>Buffer.byteLength(v,'utf8')<=72,'Password must be at most 72 bytes'),address:z.string().trim().min(3).max(400),city:z.string().trim().min(2).max(100),state:z.string().trim().min(2).max(100),postalCode:z.string().trim().min(3).max(20)}).strict();
const statusSchema=z.object({status:z.enum(['active','suspended']),reason:z.string().trim().max(400).optional()}).strict().refine(v=>v.status!=='suspended'||(v.reason?.length??0)>=3,'Suspension reason required');
const parse=<T>(schema:z.ZodType<T>,body:unknown):T=>{const p=schema.safeParse(body);if(!p.success)throw new BadRequestError(p.error.issues.map(i=>i.path.join('.')+': '+i.message).join('; '));return p.data;};
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');try{settings();next();}catch(e){next(e);}});
export function isPlatformLogin(email:string){return process.env.PLATFORM_ENABLED==='true'&&email.trim().toLowerCase()===process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();}
export async function loginPlatform(email:string,password:string){
 const cfg=settings(),input=parse(loginSchema,{email,password});
 const valid=await bcrypt.compare(input.password,cfg.passwordHash);
 if(!valid||input.email!==cfg.email)throw new UnauthorizedError('Invalid platform credentials');
 const token=crypto.randomBytes(32).toString('hex');
 await PlatformSession.create({tokenHash:hash(token),version:cfg.version,expiresAt:new Date(Date.now()+60*60*1000)});
 return {token,email:cfg.email,expiresIn:3600,role:'super_admin' as const};
}
router.post('/login',authRateLimiter,asyncHandler(async(req,res)=>{const input=parse(loginSchema,req.body);sendSuccess(res,await loginPlatform(input.email,input.password));}));
router.use(asyncHandler(async(req,res,next)=>{
 const cfg=settings(),token=req.header('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!token)throw new UnauthorizedError('Platform login required');
 const session=await PlatformSession.findOne({tokenHash:hash(token),version:cfg.version,expiresAt:{$gt:new Date()}}).lean();
 if(!session)throw new UnauthorizedError('Platform session expired');
 res.locals.platformActor=cfg.email;res.locals.platformSession=session._id;next();
}));
router.post('/logout',asyncHandler(async(_req,res)=>{await PlatformSession.deleteOne({_id:res.locals.platformSession});sendSuccess(res,{loggedOut:true});}));
router.use(subscriptionRoutes,businessRoutes);
router.get('/clinics',asyncHandler(async(req,res)=>{
 const page=Math.max(1,Math.min(100000,Number(req.query.page)||1)),term=String(req.query.search??'').trim().slice(0,100);
 const pattern=term.replace(/[.*+?^${}()|[\]\\]/g,ch=>'\\'+ch);
 const filter=term?{$or:[{name:{$regex:pattern,$options:'i'}},{clinicCode:{$regex:pattern,$options:'i'}},{primaryEmail:{$regex:pattern,$options:'i'}}]}:{};
 const [items,total,active,suspended]=await Promise.all([Clinic.find(filter).select('tenantId name clinicCode primaryEmail primaryMobile city state status isActive createdAt').sort({createdAt:-1,_id:-1}).skip((Math.floor(page)-1)*20).limit(20).lean(),Clinic.countDocuments(filter),Clinic.countDocuments({isActive:true,status:{$nin:['suspended','cancelled','archived']}}),Clinic.countDocuments({status:'suspended'})]);
 const subscriptions=await ClinicSubscription.find({tenantId:{$in:items.map(c=>c.tenantId)}}).lean();
 const rows=items.map(c=>{const sub=subscriptions.find(s=>s.tenantId===c.tenantId);return {...c,subscription:sub?{planName:sub.planName,expiresAt:sub.expiresAt,status:sub.expiresAt.getTime()<=Date.now()?'expired':'active'}:null};});
 sendSuccess(res,{items:rows,total,active,suspended,page:Math.floor(page),totalPages:Math.max(1,Math.ceil(total/20))});
}));
router.post('/clinics',asyncHandler(async(req,res)=>{
 const input=parse(clinicSchema,req.body);
 if(isPlatformLogin(input.email))throw new ConflictError('This email is reserved for platform administration');
 const clinicId=new Types.ObjectId(),branchId=new Types.ObjectId(),ownerId=new Types.ObjectId();
 const tenantId=String(clinicId),branchKey=String(branchId);
 const passwordHash=await bcrypt.hash(input.password,config.auth.bcryptSaltRounds);
 const session=await mongoose.startSession();
 try{
  await session.withTransaction(async()=>{
   if(await UserModel.exists({email:input.email}).session(session))throw new ConflictError('Owner email is already in use. Use a unique clinic login email.');
   await PlatformOwnerEmail.create([{_id:input.email}],{session});
   await Clinic.create([{_id:clinicId,tenantId,clinicCode:'CL-'+tenantId.toUpperCase(),slug:'clinic-'+tenantId,name:input.name,ownerUserId:ownerId,primaryEmail:input.email,primaryMobile:input.mobile,address:input.address,city:input.city,state:input.state,postalCode:input.postalCode,status:'active',isActive:true,onboardedAt:new Date()}],{session});
   await Branch.create([{_id:branchId,clinicId,tenantId,branchId:branchKey,branchCode:'MAIN',name:'Main Branch',isHeadquarters:true,phone:input.mobile,email:input.email,address:input.address,city:input.city,state:input.state,postalCode:input.postalCode,status:'active',isActive:true}],{session});
   await UserModel.create([{_id:ownerId,tenantId,branchId:branchKey,name:input.ownerName,email:input.email,mobile:input.mobile,role:'clinic_owner',passwordHash,isActive:true}],{session});
   await PlatformEvent.create([{actor:res.locals.platformActor,clinicId:tenantId,action:'create'}],{session});
  });
 }finally{await session.endSession();}
 sendCreated(res,{clinicId:tenantId,branchId:branchKey,ownerId:String(ownerId),email:input.email},'Clinic and owner created');
}));
router.patch('/clinics/:id/status',asyncHandler(async(req,res)=>{
 const input=parse(statusSchema,req.body),id=req.params.id;
 if(!id||!Types.ObjectId.isValid(id))throw new BadRequestError('Invalid clinic');
 const session=await mongoose.startSession();
 try{await session.withTransaction(async()=>{
  const clinic=await Clinic.findOne({_id:id,archivedAt:null,status:{$nin:['archived','cancelled']}}).session(session);
  if(!clinic)throw new NotFoundError('Clinic');
  clinic.status=input.status;clinic.isActive=input.status==='active';clinic.suspendedAt=input.status==='suspended'?new Date():undefined;clinic.suspensionReason=input.status==='suspended'?input.reason:undefined;
  await clinic.save({session});
  await PlatformEvent.create([{actor:res.locals.platformActor,clinicId:String(clinic._id),action:input.status,reason:input.reason}],{session});
 });}finally{await session.endSession();}
 sendSuccess(res,{status:input.status});
}));
export const platformRoutes=router;

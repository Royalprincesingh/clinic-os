import mongoose,{type ClientSession} from 'mongoose';
import type {RequestHandler} from 'express';
import {ClinicSubscription,OPTIONAL_MODULES} from './subscriptions.js';
import {UserModel} from '../users/model.js';
import {Branch} from '../branches/model.js';
import {ForbiddenError} from '../../shared/errors.js';
import {resolveTenantKeys} from '../../shared/tenantIds.js';
import {asyncHandler} from '../../utils/asyncHandler.js';
export type OptionalModule=typeof OPTIONAL_MODULES[number];
export function requireModule(module:OptionalModule):RequestHandler{
 return asyncHandler(async(req,_res,next)=>{
  if(process.env.PLATFORM_ENABLED==='true'&&req.tenantId){
   const {allKeys}=await resolveTenantKeys(req.tenantId);
   const sub=await ClinicSubscription.findOne({tenantId:allKeys.length>1?{$in:allKeys}:req.tenantId}).select('disabledModules').lean();
   if(sub?.disabledModules?.includes(module))throw new ForbiddenError('This optional module is not included in your subscription');
  }
  next();
 });
}
// Serialize capacity-changing inserts on the subscription document; the count and insert
// share a transaction. Existing accounts/branches are never deleted on a downgrade.
export async function withCapacity<T>(tenantId:string,kind:'staff'|'branch',create:(session?:ClientSession)=>Promise<T>):Promise<T>{
 if(process.env.PLATFORM_ENABLED!=='true')return create();
 const {allKeys}=await resolveTenantKeys(tenantId);
 const tenantMatch=allKeys.length>1?{$in:allKeys}:tenantId;
 const session=await mongoose.startSession();let value:T|undefined;
 try{await session.withTransaction(async()=>{
  const sub=await ClinicSubscription.findOneAndUpdate({tenantId:tenantMatch},{$inc:{capacityRevision:1}},{session,new:true});
  const limit=kind==='staff'?sub?.staffLimit:sub?.branchLimit;
  if(limit&&limit>0){
   const used=kind==='staff'?await UserModel.countDocuments({tenantId:tenantMatch,archivedAt:null}).session(session):await Branch.countDocuments({tenantId:tenantMatch,archivedAt:null}).session(session);
   if(used>=limit)throw new ForbiddenError('Subscription '+kind+' limit reached. Contact the platform administrator.');
  }
  value=await create(session);
 });}finally{await session.endSession();}
 return value as T;
}

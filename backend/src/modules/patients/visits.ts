import mongoose,{Schema,Types} from 'mongoose';
import {PatientModel} from './model.js';
import {BadRequestError,NotFoundError} from '../../shared/errors.js';
export const indiaDate=()=>new Date(Date.now()+330*60000).toISOString().slice(0,10);
const schema=new Schema({clinicId:{type:Schema.Types.ObjectId,required:true},branchId:{type:Schema.Types.ObjectId,required:true},patientId:{type:Schema.Types.ObjectId,required:true},day:{type:String,required:true},kind:{type:String,enum:['new','follow_up'],required:true},checkedInAt:{type:Date,required:true},checkedInBy:{type:Schema.Types.ObjectId,required:true}},{timestamps:true});
schema.index({clinicId:1,branchId:1,patientId:1,day:1},{unique:true});
schema.index({clinicId:1,branchId:1,day:1});
export const PatientVisit=mongoose.model('PatientVisit',schema);
export async function checkIn(clinicId:string,branchId:string,patientId:string,actorId:string){
 if(![clinicId,branchId,patientId,actorId].every(x=>Types.ObjectId.isValid(x)))throw new BadRequestError('Invalid patient or clinic context');
 const day=indiaDate(),now=new Date();
 const session=await mongoose.startSession();
 try{
  let result:unknown;
  await session.withTransaction(async()=>{
   const patient=await PatientModel.findOne({_id:patientId,$or:[{clinicId},{clinicId:new Types.ObjectId(clinicId)},{tenantId:clinicId}],archivedAt:null,status:'active'}).session(session);
   if(!patient)throw new NotFoundError('Active patient');
   const scope={clinicId,branchId,patientId,day};
   const existing=await PatientVisit.findOne(scope).session(session);
   if(existing){result=existing.toObject();return;}
   const earlier=await PatientVisit.exists({clinicId,patientId}).session(session);
   const [visit]=await PatientVisit.create([{...scope,kind:earlier?'follow_up':'new',checkedInAt:now,checkedInBy:actorId}],{session});
   await PatientModel.updateOne({_id:patientId},{$inc:{totalVisits:1},$max:{lastVisitAt:now}},{session});
   result=visit!.toObject();
  });
  return result;
 }catch(e){if((e as {code?:number})?.code===11000){const existing=await PatientVisit.findOne({clinicId,branchId,patientId,day}).lean();if(existing)return existing;}throw e;}
 finally{await session.endSession();}
}
export async function visitCounts(clinicId:string,branchId:string,from:string,to=from){
 const rows=await PatientVisit.aggregate([{$match:{clinicId:new Types.ObjectId(clinicId),branchId:new Types.ObjectId(branchId),day:{$gte:from,$lte:to}}},{$group:{_id:'$kind',count:{$sum:1}}}]);
 const first=rows.find(r=>r._id==='new')?.count??0,repeat=rows.find(r=>r._id==='follow_up')?.count??0;
 return {first,repeat,total:first+repeat};
}

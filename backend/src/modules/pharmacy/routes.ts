import { Router } from 'express';
import { z } from 'zod';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { Medicine, MedicineUnit } from '../inventory/model.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../../shared/response.js';
import { NotFoundError, BadRequestError, ConflictError } from '../../shared/errors.js';

import {resolvePrescriptionUpdate} from './prescriptionPolicy.js';
import {createAuditLog} from '../../shared/audit.js';
const router = Router();
router.use(requireTenantContext);
const catalogueSchema = z.object({
 sku:z.string().trim().min(1).max(60).toUpperCase(),
 name:z.string().trim().min(2).max(160),
 genericName:z.string().trim().min(1).max(160),
 manufacturer:z.string().trim().max(160).optional(),
 dosageForm:z.enum(['tablet','capsule','syrup','injection','ointment','drops','inhaler','powder','consumable','other']),
 unit:z.string().trim().min(1).max(30),
 hsnCode:z.string().trim().max(20).min(1),
 defaultMrpPaise:z.number().int().min(0).max(100000000),
 defaultSellingPricePaise:z.number().int().min(0).max(100000000),
 gstRatePercent:z.number().min(0).max(100),
 prescriptionRequired:z.boolean(),
 verifiedPrescriptionCorrection:z.boolean().optional(),
 status:z.enum(['active','discontinued','archived']).default('active')
}).refine(v=>v.defaultSellingPricePaise<=v.defaultMrpPaise,{message:'Selling price cannot exceed MRP',path:['defaultSellingPricePaise']});
const read = authorize([PERMISSIONS.PHARMACY_READ,PERMISSIONS.BILLING_WRITE],{mode:'OR'});
const write = authorize([PERMISSIONS.SETTINGS_MANAGE]);
router.get('/catalogue',read,asyncHandler(async(req,res)=>{
 const rows=await Medicine.find({clinicId:req.tenantId,status:{$ne:'archived'}}).populate('baseUnitId','name').sort({name:1}).lean();
 sendSuccess(res,rows);
}));
router.post('/catalogue',write,validate({body:catalogueSchema}),asyncHandler(async(req,res)=>{
 const {unit,verifiedPrescriptionCorrection: _verified,...data}=req.body as z.infer<typeof catalogueSchema>;
 const base=await MedicineUnit.findOneAndUpdate({clinicId:req.tenantId,shortCode:unit.toUpperCase()},{$setOnInsert:{name:unit,baseUnitName:unit,conversionFactor:1}},{upsert:true,new:true,runValidators:true});
 const row=await Medicine.create({...data,clinicId:req.tenantId,baseUnitId:base!._id,regulatorySchedule:data.prescriptionRequired?'Schedule_H':'OTC',trackBatches:false,trackExpiry:false,reorderLevel:0,reorderQuantity:0});
 sendCreated(res,row,'Medicine added');
}));
router.patch('/catalogue/:id',write,validate({params:z.object({id:z.string().regex(/^[a-fA-F0-9]{24}$/)}),body:catalogueSchema}),asyncHandler(async(req,res)=>{
 const {unit,verifiedPrescriptionCorrection,...data}=req.body as z.infer<typeof catalogueSchema>;
 const existing=await Medicine.findOne({_id:req.params.id,clinicId:req.tenantId});
 if(!existing)throw new NotFoundError('Medicine');
 if(await Medicine.exists({clinicId:req.tenantId,sku:data.sku,_id:{$ne:existing._id}}))throw new ConflictError('Medicine code already exists',{'body.sku':['Choose a unique medicine code.']});
 const prescription=resolvePrescriptionUpdate(existing,data.prescriptionRequired,verifiedPrescriptionCorrection===true);
 const before={sku:existing.sku,name:existing.name,defaultMrpPaise:existing.defaultMrpPaise,defaultSellingPricePaise:existing.defaultSellingPricePaise,prescriptionRequired:existing.prescriptionRequired,regulatorySchedule:existing.regulatorySchedule,status:existing.status};
 const base=await MedicineUnit.findOneAndUpdate({clinicId:req.tenantId,shortCode:unit.toUpperCase()},{$setOnInsert:{name:unit,baseUnitName:unit,conversionFactor:1}},{upsert:true,new:true,runValidators:true});
 if(!base)throw new BadRequestError('Billing unit could not be saved');
 const saved=await Medicine.findOneAndUpdate({_id:existing._id,clinicId:req.tenantId,updatedAt:existing.updatedAt},{$set:{...data,...prescription,baseUnitId:base._id}},{new:true,runValidators:true}).populate('baseUnitId','name');
 if(!saved)throw new ConflictError('Medicine changed in another session. Reload and edit again.');
 await createAuditLog({clinicId:req.tenantId!,branchId:req.branchId,actorId:req.actor?.userId,module:'pharmacy',resourceType:'medicine',resourceId:saved._id,action:'update',summary:'Medicine catalogue updated',previousSnapshot:before,newSnapshot:{sku:saved.sku,name:saved.name,defaultMrpPaise:saved.defaultMrpPaise,defaultSellingPricePaise:saved.defaultSellingPricePaise,prescriptionRequired:saved.prescriptionRequired,regulatorySchedule:saved.regulatorySchedule,status:saved.status},severity:'info'});
 sendSuccess(res,saved,'Medicine updated successfully');
}));
export const pharmacyRoutes=router;

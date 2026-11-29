import { Router } from 'express';
import { z } from 'zod';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { Medicine, MedicineUnit } from '../inventory/model.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../../shared/response.js';
import { NotFoundError } from '../../shared/errors.js';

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
 status:z.enum(['active','discontinued','archived']).default('active')
}).refine(v=>v.defaultSellingPricePaise<=v.defaultMrpPaise,{message:'Selling price cannot exceed MRP'});
const read = authorize([PERMISSIONS.PHARMACY_READ,PERMISSIONS.BILLING_WRITE],{mode:'OR'});
const write = authorize([PERMISSIONS.SETTINGS_MANAGE]);
router.get('/catalogue',read,asyncHandler(async(req,res)=>{
 const rows=await Medicine.find({clinicId:req.tenantId,status:{$ne:'archived'}}).populate('baseUnitId','name').sort({name:1}).lean();
 sendSuccess(res,rows);
}));
router.post('/catalogue',write,validate({body:catalogueSchema}),asyncHandler(async(req,res)=>{
 const {unit,...data}=req.body as z.infer<typeof catalogueSchema>;
 const base=await MedicineUnit.findOneAndUpdate({clinicId:req.tenantId,shortCode:unit.toUpperCase()},{$setOnInsert:{name:unit,baseUnitName:unit,conversionFactor:1}},{upsert:true,new:true,runValidators:true});
 const row=await Medicine.create({...data,clinicId:req.tenantId,baseUnitId:base!._id,regulatorySchedule:data.prescriptionRequired?'Schedule_H':'OTC',trackBatches:false,trackExpiry:false,reorderLevel:0,reorderQuantity:0});
 sendCreated(res,row,'Medicine added');
}));
router.patch('/catalogue/:id',write,validate({body:catalogueSchema}),asyncHandler(async(req,res)=>{
 const {unit,...data}=req.body as z.infer<typeof catalogueSchema>;
 const existing=await Medicine.findOne({_id:req.params.id,clinicId:req.tenantId});
 if(!existing)throw new NotFoundError('Medicine');
 const base=await MedicineUnit.findOneAndUpdate({clinicId:req.tenantId,shortCode:unit.toUpperCase()},{$setOnInsert:{name:unit,baseUnitName:unit,conversionFactor:1}},{upsert:true,new:true,runValidators:true});
 existing.set({...data,baseUnitId:base!._id,prescriptionRequired:data.prescriptionRequired||existing.prescriptionRequired});
 await existing.save();
 sendSuccess(res,existing);
}));
export const pharmacyRoutes=router;

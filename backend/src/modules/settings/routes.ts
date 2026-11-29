import {PermissionPolicy,staffRoles} from '../users/permissionPolicy.js';
import {getPermissionsForRole} from '@clinic-os/permissions';
import {requireRole} from '../../middleware/authorize.js';
import {configSchema,getBillingConfig,BillingConfigModel} from './billingConfig.js';
import {createAuditLog} from '../../shared/audit.js';
import sharp from 'sharp';
import { InvoiceSequenceModel } from '../billing/model.js';
import { BadRequestError } from '../../shared/errors.js';
import { a5PrintService } from '../../services/print/a5PrintService.js';
import { ClinicSettingsModel } from './model.js';
import { z } from 'zod';
import { Clinic } from '../branches/model.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../shared/response.js';
import { NotFoundError } from '../../shared/errors.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { getSettingsController, updateSettingsController } from './controller.js';
import { updateSettingsSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', authorize([PERMISSIONS.SETTINGS_MANAGE]), getSettingsController);
router.patch('/', authorize([PERMISSIONS.SETTINGS_MANAGE]), validate({ body: updateSettingsSchema }), updateSettingsController);

const profileSchema=z.object({
 name:z.string().trim().min(2).max(160),
 primaryEmail:z.string().email().max(160),
 primaryMobile:z.string().regex(/^\+?[0-9]{10,15}$/),
 address:z.string().trim().max(400),
 city:z.string().trim().max(100),
 state:z.string().trim().max(100),
 postalCode:z.string().trim().max(20),
 registrationNumber:z.string().trim().max(60),
 gstin:z.string().trim().toUpperCase().regex(/^(?:[0-9]{2}[A-Z0-9]{13})?$/)
});
const profileFields='name primaryEmail primaryMobile address city state postalCode registrationNumber gstin';
router.get('/profile',authorize([PERMISSIONS.SETTINGS_MANAGE]),asyncHandler(async(req,res)=>{
 const profile=await Clinic.findById(req.tenantId).select(profileFields).lean();
 if(!profile)throw new NotFoundError('Clinic profile');
 sendSuccess(res,profile);
}));
router.patch('/profile',authorize([PERMISSIONS.SETTINGS_MANAGE]),validate({body:profileSchema}),asyncHandler(async(req,res)=>{
 const profile=await Clinic.findByIdAndUpdate(req.tenantId,{$set:req.body},{new:true,runValidators:true}).select(profileFields).lean();
 if(!profile)throw new NotFoundError('Clinic profile');
 sendSuccess(res,profile);
}));
const printSchema=z.object({
 marginTopMm:z.number().int().min(5).max(20),
 marginBottomMm:z.number().int().min(5).max(20),
 marginLeftMm:z.number().int().min(5).max(15),
 marginRightMm:z.number().int().min(5).max(15),
 fontSizePx:z.number().int().min(9).max(14),
 blackAndWhiteMode:z.boolean(),
 signatureSectionVisibility:z.boolean(),
 amountInWordsVisibility:z.boolean()
});
router.get('/print',authorize([PERMISSIONS.SETTINGS_MANAGE]),asyncHandler(async(req,res)=>{
 sendSuccess(res,await a5PrintService.getPrintSettings(req.tenantId!,req.branchId!));
}));
router.patch('/print',authorize([PERMISSIONS.SETTINGS_MANAGE]),validate({body:printSchema}),asyncHandler(async(req,res)=>{
 sendSuccess(res,await a5PrintService.savePrintSettings(req.tenantId!,req.branchId!,req.body,req.actor?.userId));
}));
const documentSchema=z.object({invoiceFooterNote:z.string().trim().max(300),termsAndConditions:z.string().trim().max(500)});
router.get('/documents',authorize([PERMISSIONS.SETTINGS_MANAGE]),asyncHandler(async(req,res)=>{
 const s=await ClinicSettingsModel.findOne({clinicId:req.tenantId,scope:'clinic'}).lean();
 sendSuccess(res,{invoiceFooterNote:s?.billing?.invoiceFooterNote??'',termsAndConditions:s?.billing?.termsAndConditions??''});
}));
router.patch('/documents',authorize([PERMISSIONS.SETTINGS_MANAGE]),validate({body:documentSchema}),asyncHandler(async(req,res)=>{
 const s=await ClinicSettingsModel.findOneAndUpdate({clinicId:req.tenantId,scope:'clinic'},{$set:{'billing.invoiceFooterNote':req.body.invoiceFooterNote,'billing.termsAndConditions':req.body.termsAndConditions,updatedBy:req.actor?.userId}},{upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true});
 sendSuccess(res,{invoiceFooterNote:s?.billing?.invoiceFooterNote??'',termsAndConditions:s?.billing?.termsAndConditions??''});
}));
router.get('/branding',authorize([PERMISSIONS.SETTINGS_MANAGE]),asyncHandler(async(req,res)=>{
 const clinic=await Clinic.findById(req.tenantId).select('logoUrl').lean();
 if(!clinic)throw new NotFoundError('Clinic profile');
 sendSuccess(res,{logoUrl:clinic.logoUrl?.startsWith('data:image/')?clinic.logoUrl:''});
}));
router.patch('/branding',authorize([PERMISSIONS.SETTINGS_MANAGE]),validate({body:z.object({logoUrl:z.string().max(300000)})}),asyncHandler(async(req,res)=>{
 let logoUrl='';
 if(req.body.logoUrl){
  const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(req.body.logoUrl);
  if(!match)throw new BadRequestError('Upload a PNG, JPEG or WebP logo');
  try{const png=await sharp(Buffer.from(match[2]!,'base64'),{limitInputPixels:4000000}).resize(500,500,{fit:'inside',withoutEnlargement:true}).png().toBuffer();if(png.length>200000)throw Error('Large logo');logoUrl='data:image/png;base64,'+png.toString('base64');}catch{throw new BadRequestError('Invalid or oversized logo');}
 }
 const updated=await Clinic.findByIdAndUpdate(req.tenantId,{$set:{logoUrl}},{new:true}).select('logoUrl').lean();
 if(!updated)throw new NotFoundError('Clinic profile');
 sendSuccess(res,{logoUrl});
}));
router.get('/numbering',authorize([PERMISSIONS.SETTINGS_MANAGE]),asyncHandler(async(req,res)=>{
 const seq=await InvoiceSequenceModel.findOne({clinicId:req.tenantId,branchId:req.branchId,entityType:'invoice'}).lean();
 sendSuccess(res,{prefix:seq?.prefix??'INV',paddingLength:seq?.paddingLength??5,currentValue:seq?.currentValue??0});
}));
router.patch('/numbering',authorize([PERMISSIONS.SETTINGS_MANAGE]),validate({body:z.object({prefix:z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,6}$/),paddingLength:z.number().int().min(4).max(8)})}),asyncHandler(async(req,res)=>{
 const seq=await InvoiceSequenceModel.findOneAndUpdate({clinicId:req.tenantId,branchId:req.branchId,entityType:'invoice'},{$set:{prefix:req.body.prefix,paddingLength:req.body.paddingLength,resetPolicy:'never'},$setOnInsert:{currentValue:0,separator:'-',isActive:true}},{upsert:true,new:true,runValidators:true});
 sendSuccess(res,{prefix:seq.prefix,paddingLength:seq.paddingLength,currentValue:seq.currentValue});
}));
router.get('/billing-config',authorize([PERMISSIONS.BILLING_READ,PERMISSIONS.SETTINGS_MANAGE],{mode:'OR'}),asyncHandler(async(req,res)=>{
 sendSuccess(res,await getBillingConfig(req.tenantId!));
}));
router.patch('/billing-config',authorize([PERMISSIONS.SETTINGS_MANAGE]),validate({body:configSchema}),asyncHandler(async(req,res)=>{
 const parsed=configSchema.parse(req.body);
 if(parsed.upiQrImage){
  try{
   const base64=parsed.upiQrImage.split(',')[1]!;
   const image=await sharp(Buffer.from(base64,'base64'),{limitInputPixels:4000000}).png().toBuffer();
   if(image.length>200000)throw Error('Image too large');
   parsed.upiQrImage='data:image/png;base64,'+image.toString('base64');
  }catch{throw new BadRequestError('Invalid or oversized merchant QR image');}
 }
 await BillingConfigModel.findOneAndUpdate({clinicId:req.tenantId!},{$set:parsed},{upsert:true,new:true,runValidators:true});
 await createAuditLog({clinicId:req.tenantId!,branchId:req.branchId,actorId:req.actor?.userId,module:'settings',resourceType:'billing_config',action:'update',summary:'Updated pharmacy and payment configuration',severity:'warning'});
 sendSuccess(res,parsed);
}));
router.get('/staff-permissions',requireRole('clinic_owner'),asyncHandler(async(req,res)=>{
 const saved=await PermissionPolicy.find({tenantId:req.tenantId!}).lean();
 sendSuccess(res,staffRoles.map(role=>({role,allowed:getPermissionsForRole(role),disabled:saved.find(p=>p.role===role)?.disabled??[]})));
}));
router.patch('/staff-permissions',requireRole('clinic_owner'),validate({body:z.object({role:z.enum(staffRoles),disabled:z.array(z.string()).max(100)})}),asyncHandler(async(req,res)=>{
 const {role,disabled}=req.body as {role:(typeof staffRoles)[number];disabled:string[]};
 if(disabled.some(p=>!getPermissionsForRole(role).some(a=>a===p)))throw new BadRequestError('Only permissions belonging to this role can be restricted');
 await PermissionPolicy.findOneAndUpdate({tenantId:req.tenantId!,role},{$set:{disabled:[...new Set(disabled)]}},{upsert:true,runValidators:true});
 await createAuditLog({clinicId:req.tenantId!,branchId:req.branchId,actorId:req.actor?.userId,module:'settings',resourceType:'staff_permission_policy',action:'permission_change',summary:'Staff role permissions updated',newSnapshot:{role,disabled},severity:'warning'});
 sendSuccess(res,{role,disabled});
}));
export const settingsRoutes = router;

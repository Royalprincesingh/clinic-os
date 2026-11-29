import mongoose,{Schema} from 'mongoose';
import {Router} from 'express';
import {z} from 'zod';
import {requireTenantContext,validate} from '../../middleware/index.js';
import {authorize} from '../../middleware/authorize.js';
import {PERMISSIONS} from '@clinic-os/permissions';
import {asyncHandler} from '../../utils/asyncHandler.js';
import {sendSuccess} from '../../shared/response.js';
import {BadRequestError,ConflictError,NotFoundError} from '../../shared/errors.js';
import {InvoiceModel} from '../billing/model.js';
import {buildInvoicePdf} from '../billing/printController.js';
const schema=new Schema({clinicId:{type:String,required:true},branchId:{type:String,required:true},invoiceId:{type:String,required:true},actorId:{type:String,required:true},status:{type:String,enum:['processing','accepted','failed','unknown'],required:true},providerId:String,recipientLast4:String,consentedAt:Date},{timestamps:true});
schema.index({clinicId:1,branchId:1,invoiceId:1},{unique:true});
const Delivery=mongoose.model('InvoiceWhatsAppDelivery',schema);
function config(){
 const {CLINIC_WHATSAPP_ENABLED:enabled,CLINIC_WHATSAPP_TENANT_ID:tenant,WHATSAPP_GRAPH_VERSION:version,WHATSAPP_PHONE_NUMBER_ID:phone,WHATSAPP_ACCESS_TOKEN:token,WHATSAPP_INVOICE_TEMPLATE:template,WHATSAPP_TEMPLATE_LANGUAGE:language}=process.env;
 if(enabled!=='yes'||!tenant||!version||!/^v[0-9]+\.[0-9]+$/.test(version)||!phone||!/^\d+$/.test(phone)||!token||!template||!language)return null;
 return {tenant,base:'https://graph.facebook.com/'+version+'/'+phone,token,template,language};
}
const router=Router();
router.use(requireTenantContext,authorize([PERMISSIONS.BILLING_READ]));
router.get('/status',asyncHandler(async(req,res)=>{
 const cfg=config();sendSuccess(res,{configured:!!cfg&&cfg.tenant===req.tenantId});
}));
router.get('/:id',asyncHandler(async(req,res)=>{
 const row=await Delivery.findOne({clinicId:req.tenantId,branchId:req.branchId,invoiceId:req.params.id}).select('status providerId recipientLast4 consentedAt updatedAt').lean();
 sendSuccess(res,row??null);
}));
router.post('/:id/send',authorize([PERMISSIONS.BILLING_WRITE]),validate({body:z.object({consent:z.literal(true),recipient:z.string().regex(/^\d{11,15}$/)})}),asyncHandler(async(req,res)=>{
 const cfg=config();const clinicId=req.tenantId!,branchId=req.branchId!,invoiceId=req.params.id!;
 if(!cfg||cfg.tenant!==clinicId)throw new BadRequestError('WhatsApp provider is not configured for this clinic');
 const invoice=await InvoiceModel.findOne({_id:invoiceId,clinicId,branchId,isLocked:true,status:{$ne:'cancelled'}}).lean();
 if(!invoice)throw new NotFoundError('Finalized invoice');
 let mobile=(invoice.patientMobileSnapshot??'').replace(/\D/g,'');if(mobile.length===10)mobile='91'+mobile;
 if(mobile!==req.body.recipient)throw new BadRequestError('Recipient must match the invoice patient mobile number');
 let record;
 try{record=await Delivery.create({clinicId,branchId,invoiceId,actorId:req.actor!.userId,status:'processing',recipientLast4:mobile.slice(-4),consentedAt:new Date()});}catch(e){if((e as {code?:number}).code===11000)throw new ConflictError('A send attempt already exists. Check its status; do not resend automatically.');throw e;}
 let submitted=false;
 try{
  const {pdf}=await buildInvoicePdf(clinicId,branchId,invoiceId);
  const form=new FormData();form.append('messaging_product','whatsapp');form.append('type','application/pdf');form.append('file',new Blob([new Uint8Array(pdf)],{type:'application/pdf'}),'invoice.pdf');
  const headers={Authorization:'Bearer '+cfg.token};
  const upload=await fetch(cfg.base+'/media',{method:'POST',headers,body:form,signal:AbortSignal.timeout(30000)});
  if(!upload.ok)throw Error('Media upload rejected');
  const media=await upload.json() as {id?:string};if(!media.id)throw Error('Media ID missing');
  submitted=true;
  const response=await fetch(cfg.base+'/messages',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to:mobile,type:'template',template:{name:cfg.template,language:{code:cfg.language},components:[{type:'header',parameters:[{type:'document',document:{id:media.id,filename:'invoice.pdf'}}]}]}}),signal:AbortSignal.timeout(30000)});
  if(!response.ok){submitted=false;throw Error('Provider rejected message');}
  const result=await response.json() as {messages?:{id?:string}[]};
  const providerId=result.messages?.[0]?.id;
  if(!providerId)throw Error('Message acceptance not confirmed');
  await Delivery.updateOne({_id:record._id},{$set:{status:'accepted',providerId}});
  sendSuccess(res,{status:'accepted',providerId,message:'Accepted by provider. Delivery has not been verified.'});
 }catch{
  await Delivery.updateOne({_id:record._id},{$set:{status:submitted?'unknown':'failed'}});
  throw new BadRequestError(submitted?'Send outcome uncertain. Check provider records before retrying.':'Unable to send invoice. Check approved template and provider configuration.');
 }
}));
export const whatsappRoutes=router;

import mongoose,{Schema} from 'mongoose';
import {z} from 'zod';
import {BadRequestError} from '../../shared/errors.js';
export const paymentMethods=['cash','upi','card','bank_transfer'] as const;
export const configSchema=z.object({
 pharmacyName:z.string().trim().max(160),
 pharmacyLicence:z.string().trim().max(120),
 upiId:z.string().trim().max(120).refine(v=>!v||/^[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+$/.test(v),'Invalid UPI ID'),
 upiPayee:z.string().trim().max(100),
 upiQrImage:z.string().max(300000).refine(v=>!v||/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),'Upload a PNG, JPEG or WebP merchant QR').default(''),
 enabledMethods:z.array(z.enum(paymentMethods)).min(1).max(4).refine(v=>new Set(v).size===v.length,'Duplicate payment method')
}).strict();
export type BillingConfig=z.infer<typeof configSchema>;
const defaults:BillingConfig={pharmacyName:'',pharmacyLicence:'',upiId:'',upiPayee:'',upiQrImage:'',enabledMethods:[...paymentMethods]};
const schema=new Schema<BillingConfig&{clinicId:string}>({clinicId:{type:String,required:true,unique:true},pharmacyName:{type:String,default:''},pharmacyLicence:{type:String,default:''},upiId:{type:String,default:''},upiPayee:{type:String,default:''},upiQrImage:{type:String,default:''},enabledMethods:{type:[String],default:()=>[...paymentMethods]}},{timestamps:true});
export const BillingConfigModel=mongoose.model('BillingWorkspaceConfig',schema);
export async function getBillingConfig(clinicId:string):Promise<BillingConfig>{
 const doc=await BillingConfigModel.findOne({clinicId}).lean();
 return doc?configSchema.parse({pharmacyName:doc.pharmacyName,pharmacyLicence:doc.pharmacyLicence,upiId:doc.upiId,upiPayee:doc.upiPayee,upiQrImage:doc.upiQrImage??'',enabledMethods:doc.enabledMethods}):{...defaults,enabledMethods:[...paymentMethods]};
}
export async function requirePaymentMethods(clinicId:string,methods:string[]){
 const config=await getBillingConfig(clinicId);
 if(methods.some(m=>!config.enabledMethods.some(a=>a===m)))throw new BadRequestError('Payment method is disabled in clinic settings');
}

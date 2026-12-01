import {ClinicSettingsModel} from './model.js';
import {BadRequestError} from '../../shared/errors.js';
import type {UpdateSettingsDto} from './types.js';

export class SettingsService {
  async get(tenantId:string,_branchId:string) {
    const filter={clinicId:tenantId,scope:'clinic' as const,branchId:null};
    const existing=await ClinicSettingsModel.findOne(filter).lean();
    // Return schema defaults without creating a document on read.
    return existing??new ClinicSettingsModel({clinicId:tenantId,scope:'clinic'}).toObject();
  }

  async update(tenantId:string,_branchId:string,input:UpdateSettingsDto,actorId?:string) {
    const allowed=new Set(['currency','timezone','enableSmsReminders','enableWhatsappReminders']);
    if(Object.keys(input).some(k=>!allowed.has(k)))throw new BadRequestError('Use the dedicated profile, numbering, billing, print or document settings endpoint');
    const fields:Record<string,unknown>={};
    if(input.currency!==undefined)fields['general.currency']=input.currency;
    if(input.timezone!==undefined)fields['general.timezone']=input.timezone;
    if(input.enableSmsReminders!==undefined)fields['notifications.enableSms']=input.enableSmsReminders;
    if(input.enableWhatsappReminders!==undefined)fields['notifications.enableWhatsapp']=input.enableWhatsappReminders;
    if(!Object.keys(fields).length)return this.get(tenantId,_branchId);
    if(actorId)fields.updatedBy=actorId;
    return ClinicSettingsModel.findOneAndUpdate(
      {clinicId:tenantId,scope:'clinic',branchId:null},
      {$set:fields,$setOnInsert:{...(actorId?{createdBy:actorId}:{})}},
      {upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true}
    ).lean();
  }
}
export const settingsService=new SettingsService();

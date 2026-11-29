import mongoose,{Schema} from 'mongoose';
import {getPermissionsForRole,type Permission} from '@clinic-os/permissions';
import type {UserRole} from '@clinic-os/shared-types';
export const staffRoles=['receptionist','pharmacist','accountant'] as const;
type StaffRole=(typeof staffRoles)[number];
const policySchema=new Schema<{tenantId:string;role:StaffRole;disabled:string[]}>({tenantId:{type:String,required:true},role:{type:String,enum:staffRoles,required:true},disabled:{type:[String],default:[]}},{timestamps:true});
policySchema.index({tenantId:1,role:1},{unique:true});
export const PermissionPolicy=mongoose.model('BillingPermissionPolicy',policySchema);
export async function effectivePermissions(tenantId:string,role:UserRole):Promise<Permission[]>{
 const base=[...getPermissionsForRole(role)];
 if(!staffRoles.some(r=>r===role))return base;
 const policy=await PermissionPolicy.findOne({tenantId,role}).lean();
 return base.filter(p=>!policy?.disabled.includes(p));
}

import { NotFoundError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { clinicIdFilter, resolveTenantKeys } from '../../shared/tenantIds.js';
import { Types } from 'mongoose';
import {withCapacity} from '../platform/entitlements.js';
import { BranchModel,Clinic } from './model.js';
import type { CreateBranchDto, UpdateBranchDto } from './types.js';

export class BranchesService {
  async list(tenantId: string, pagination: PaginationParams) {
    const { allKeys } = await resolveTenantKeys(tenantId);
    const filter = { tenantId: allKeys.length > 1 ? { $in: allKeys } : tenantId, archivedAt: null };
    const [items, total] = await Promise.all([
      BranchModel.find(filter).sort({ isPrimary: -1, name: 1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      BranchModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async create(tenantId: string, _branchId: string, input: CreateBranchDto, actorId?: string) {
    return withCapacity(tenantId,'branch',async session=>{
      const clinic=await Clinic.findOne({...clinicIdFilter(tenantId),archivedAt:null}).session(session??null).lean();if(!clinic)throw new NotFoundError('Clinic');
      const id=new Types.ObjectId();const {code,isPrimary,postalCode,...rest}=input;
      const [branch]=await BranchModel.create([{...rest,_id:id,clinicId:clinic._id,tenantId:clinic.tenantId,branchId:String(id),branchCode:code,isHeadquarters:isPrimary??false,postalCode:postalCode||clinic.postalCode||'',createdBy:actorId}],{session});return branch!;
    });
  }

  async update(tenantId: string, id: string, input: UpdateBranchDto, actorId?: string) {
    const { allKeys } = await resolveTenantKeys(tenantId);
    const tenantMatch = allKeys.length > 1 ? { $in: allKeys } : tenantId;
    const {code,isPrimary,isActive,...rest}=input;const patch={...rest,...(code!==undefined?{branchCode:code}:{}),...(isPrimary!==undefined?{isHeadquarters:isPrimary}:{}),...(isActive!==undefined?{isActive,status:isActive?'active':'inactive'}:{})};
    const updated = await BranchModel.findOneAndUpdate(
      { _id: id, tenantId: tenantMatch, archivedAt: null },
      { $set: { ...patch, updatedBy: actorId } },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) throw new NotFoundError('Branch');
    return updated;
  }
}

export const branchesService = new BranchesService();

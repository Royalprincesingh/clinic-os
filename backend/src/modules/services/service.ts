import { NotFoundError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { ClinicServiceModel } from './model.js';
import type { CreateServiceDto, UpdateServiceDto } from './types.js';

export class ServicesCatalogService {
  async list(tenantId: string, branchId: string, pagination: PaginationParams, category?:string) {
    const filter: Record<string, unknown> = { clinicId:tenantId, $or:[{branchId},{branchId:null}], status:{$ne:'archived'} };
    if(category)filter.category=category;
    if (pagination.search) {
      const term=pagination.search.slice(0,120).replace(/[.*+?^${}()|[\]\\]/g, ch => '\\'+ch);
      filter.$and = [{$or:[
        { name: { $regex: term, $options: 'i' } },
        { code: { $regex: term, $options: 'i' } }
      ]}];
    }
    const [items, total] = await Promise.all([
      ClinicServiceModel.find(filter).sort({ name: 1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      ClinicServiceModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async create(tenantId: string, branchId: string, input: CreateServiceDto, actorId?: string) {
    return ClinicServiceModel.create({ ...input, clinicId:tenantId, branchId, createdBy: actorId });
  }

  async update(tenantId: string, branchId: string, id: string, input: UpdateServiceDto, actorId?: string) {
    const updated = await ClinicServiceModel.findOneAndUpdate(
      { _id:id, clinicId:tenantId, $or:[{branchId},{branchId:null}], status:{$ne:'archived'} },
      { $set: { ...input, ...(input.isActive===undefined?{}:{status:input.isActive?'active':'inactive'}), updatedBy: actorId } },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) throw new NotFoundError('Service');
    return updated;
  }
}

export const servicesCatalogService = new ServicesCatalogService();

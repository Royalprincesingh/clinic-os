import { NotFoundError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { ClinicServiceModel } from './model.js';
import type { CreateServiceDto, UpdateServiceDto } from './types.js';

export class ServicesCatalogService {
  async list(tenantId: string, branchId: string, pagination: PaginationParams) {
    const filter: Record<string, unknown> = { tenantId, branchId, archivedAt: null };
    if (pagination.search) {
      filter.$or = [
        { name: { $regex: pagination.search, $options: 'i' } },
        { code: { $regex: pagination.search, $options: 'i' } }
      ];
    }
    const [items, total] = await Promise.all([
      ClinicServiceModel.find(filter).sort({ name: 1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      ClinicServiceModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async create(tenantId: string, branchId: string, input: CreateServiceDto, actorId?: string) {
    return ClinicServiceModel.create({ ...input, tenantId, branchId, createdBy: actorId });
  }

  async update(tenantId: string, branchId: string, id: string, input: UpdateServiceDto, actorId?: string) {
    const updated = await ClinicServiceModel.findOneAndUpdate(
      { _id: id, tenantId, branchId, archivedAt: null },
      { $set: { ...input, updatedBy: actorId } },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) throw new NotFoundError('Service');
    return updated;
  }
}

export const servicesCatalogService = new ServicesCatalogService();

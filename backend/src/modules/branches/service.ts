import { NotFoundError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { BranchModel } from './model.js';
import type { CreateBranchDto, UpdateBranchDto } from './types.js';

export class BranchesService {
  async list(tenantId: string, pagination: PaginationParams) {
    const filter = { tenantId, archivedAt: null };
    const [items, total] = await Promise.all([
      BranchModel.find(filter).sort({ isPrimary: -1, name: 1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      BranchModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async create(tenantId: string, branchId: string, input: CreateBranchDto, actorId?: string) {
    return BranchModel.create({ ...input, tenantId, branchId, createdBy: actorId });
  }

  async update(tenantId: string, id: string, input: UpdateBranchDto, actorId?: string) {
    const updated = await BranchModel.findOneAndUpdate(
      { _id: id, tenantId, archivedAt: null },
      { $set: { ...input, updatedBy: actorId } },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) throw new NotFoundError('Branch');
    return updated;
  }
}

export const branchesService = new BranchesService();

import { NotFoundError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { InventoryItemModel } from './model.js';
import type { CreateInventoryItemDto, UpdateInventoryItemDto } from './types.js';

export class InventoryService {
  async list(tenantId: string, branchId: string, pagination: PaginationParams) {
    const filter: Record<string, unknown> = { tenantId, branchId, archivedAt: null };
    if (pagination.search) {
      filter.$or = [
        { name: { $regex: pagination.search, $options: 'i' } },
        { sku: { $regex: pagination.search, $options: 'i' } }
      ];
    }
    const [items, total] = await Promise.all([
      InventoryItemModel.find(filter).sort({ name: 1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      InventoryItemModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async create(tenantId: string, branchId: string, input: CreateInventoryItemDto, actorId?: string) {
    return InventoryItemModel.create({
      ...input,
      expiryDate: input.expiryDate ? new Date(input.expiryDate) : undefined,
      tenantId,
      branchId,
      createdBy: actorId
    });
  }

  async update(tenantId: string, branchId: string, id: string, input: UpdateInventoryItemDto, actorId?: string) {
    const update: Record<string, unknown> = { ...input, updatedBy: actorId };
    if (input.expiryDate) update.expiryDate = new Date(input.expiryDate);

    const updated = await InventoryItemModel.findOneAndUpdate(
      { _id: id, tenantId, branchId, archivedAt: null },
      { $set: update },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) throw new NotFoundError('Inventory item');
    return updated;
  }
}

export const inventoryService = new InventoryService();

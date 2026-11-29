import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { generateReferenceId } from '../../utils/identifiers.js';
import { PharmacySaleModel } from './model.js';
import type { CreatePharmacySaleDto } from './types.js';

export class PharmacyService {
  async list(tenantId: string, branchId: string, pagination: PaginationParams) {
    const filter = { tenantId, branchId, archivedAt: null };
    const [items, total] = await Promise.all([
      PharmacySaleModel.find(filter).sort({ dispensedAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      PharmacySaleModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async createSale(tenantId: string, branchId: string, input: CreatePharmacySaleDto, actorId?: string) {
    const computedItems = input.items.map((item) => ({
      ...item,
      lineTotal: Number((item.quantity * item.unitPrice).toFixed(2))
    }));
    const totalAmount = Number(
      computedItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
    );

    return PharmacySaleModel.create({
      tenantId,
      branchId,
      saleNumber: generateReferenceId('PHM'),
      patientId: input.patientId,
      prescriptionId: input.prescriptionId,
      items: computedItems,
      totalAmount,
      createdBy: actorId
    });
  }
}

export const pharmacyService = new PharmacyService();

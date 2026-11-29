import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { AuditLogModel } from './model.js';
import type { CreateAuditLogDto } from './types.js';

export class AuditLogsService {
  async list(tenantId: string, branchId: string, pagination: PaginationParams) {
    const filter = { tenantId, branchId, archivedAt: null };
    const [items, total] = await Promise.all([
      AuditLogModel.find(filter).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      AuditLogModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async record(tenantId: string, branchId: string, input: CreateAuditLogDto) {
    return AuditLogModel.create({ ...input, tenantId, branchId });
  }
}

export const auditLogsService = new AuditLogsService();

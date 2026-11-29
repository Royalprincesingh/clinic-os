import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface AuditLogDocument extends TenantScopedDocumentFields {
  actorId: string;
  actorRole?: string;
  action: string;
  resource: string;
  resourceId?: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}

export interface CreateAuditLogDto {
  actorId: string;
  actorRole?: string;
  action: string;
  resource: string;
  resourceId?: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}

import type { Schema } from 'mongoose';

export interface TenantScopedDocumentFields {
  tenantId: string;
  branchId: string;
  createdBy?: string;
  updatedBy?: string;
  archivedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export const tenantScopeSchemaFields = {
  tenantId: { type: String, required: true, index: true },
  branchId: { type: String, required: true, index: true },
  createdBy: { type: String },
  updatedBy: { type: String },
  archivedAt: { type: Date, default: null }
} as const;

export function applyTenantIndexes(schema: Schema): void {
  schema.index({ tenantId: 1, branchId: 1, archivedAt: 1, createdAt: -1 });
}

import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface BranchDocument extends TenantScopedDocumentFields {
  code: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  isPrimary: boolean;
  isActive: boolean;
}

export interface CreateBranchDto {
  code: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  postalCode?: string;
  isPrimary?: boolean;
}

export type UpdateBranchDto = Partial<CreateBranchDto> & { isActive?: boolean };

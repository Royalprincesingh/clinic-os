import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface ClinicServiceDocument extends TenantScopedDocumentFields {
  code: string;
  name: string;
  category: 'consultation' | 'procedure' | 'therapy' | 'nursing' | 'other';
  price: number;
  taxPercent: number;
  durationMinutes: number;
  isActive: boolean;
}

export interface CreateServiceDto {
  code: string;
  name: string;
  category: ClinicServiceDocument['category'];
  price: number;
  taxPercent?: number;
  durationMinutes?: number;
}

export type UpdateServiceDto = Partial<CreateServiceDto> & { isActive?: boolean };

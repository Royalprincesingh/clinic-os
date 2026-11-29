import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface ClinicServiceDocument extends TenantScopedDocumentFields {
  code: string;
  name: string;
  category: 'consultation' | 'procedure' | 'therapy' | 'vaccination' | 'dressing' | 'physiotherapy' | 'dental' | 'dermatology' | 'package' | 'other';
  price: number;
  taxPercent: number;
  durationMinutes: number;
  isActive: boolean;
}

export interface CreateServiceDto {
  code: string;
  name: string;
  category: ClinicServiceDocument['category'];
  basePricePaise: number;
  taxRateBps?: number;
  isTaxInclusive?: boolean;
  defaultDurationMinutes?: number;
  description?: string;
  sacHsnCode?: string;
}

export type UpdateServiceDto = Partial<CreateServiceDto> & { isActive?: boolean };

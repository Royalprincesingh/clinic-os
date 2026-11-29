import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface DispensedLineItem {
  inventoryItemId: string;
  medicineName: string;
  batchNumber?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface PharmacySaleDocument extends TenantScopedDocumentFields {
  saleNumber: string;
  patientId?: string;
  prescriptionId?: string;
  items: DispensedLineItem[];
  totalAmount: number;
  paymentStatus: 'pending' | 'paid';
  dispensedAt: Date;
}

export interface CreatePharmacySaleDto {
  patientId?: string;
  prescriptionId?: string;
  items: Array<{
    inventoryItemId: string;
    medicineName: string;
    batchNumber?: string;
    quantity: number;
    unitPrice: number;
  }>;
}

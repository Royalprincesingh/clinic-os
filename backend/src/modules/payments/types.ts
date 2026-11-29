import type { PaymentMethod } from '@clinic-os/shared-types';
import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface PaymentDocument extends TenantScopedDocumentFields {
  receiptNumber: string;
  invoiceId: string;
  patientId: string;
  amount: number;
  method: PaymentMethod;
  transactionReference?: string;
  paidAt: Date;
  status: 'captured' | 'refunded' | 'failed';
  notes?: string;
}

export interface RecordPaymentDto {
  invoiceId: string;
  patientId: string;
  amount: number;
  method: PaymentMethod;
  transactionReference?: string;
  notes?: string;
}

import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface ClinicSettingsDocument extends TenantScopedDocumentFields {
  clinicDisplayName: string;
  currency: string;
  timezone: string;
  uhidPrefix: string;
  invoicePrefix: string;
  prescriptionHeader?: string;
  prescriptionFooter?: string;
  enableSmsReminders: boolean;
  enableWhatsappReminders: boolean;
}

export type UpdateSettingsDto = Partial<
  Omit<ClinicSettingsDocument, keyof TenantScopedDocumentFields>
>;

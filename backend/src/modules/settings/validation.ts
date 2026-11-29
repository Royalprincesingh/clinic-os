import { z } from 'zod';

export const updateSettingsSchema = z.object({
  clinicDisplayName: z.string().trim().min(2).max(160).optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  timezone: z.string().trim().min(2).max(60).optional(),
  uhidPrefix: z.string().trim().min(2).max(12).toUpperCase().optional(),
  invoicePrefix: z.string().trim().min(2).max(12).toUpperCase().optional(),
  prescriptionHeader: z.string().trim().max(500).optional(),
  prescriptionFooter: z.string().trim().max(500).optional(),
  enableSmsReminders: z.boolean().optional(),
  enableWhatsappReminders: z.boolean().optional()
});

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
  enableWhatsappReminders: z.boolean().optional(),
  clinicProfile: z.any().optional(),
  pharmacyProfile: z.any().optional(),
  billingConfig: z.any().optional(),
  gstConfig: z.any().optional(),
  paymentMethods: z.any().optional(),
  printSettings: z.any().optional(),
  whatsappIntegration: z.any().optional(),
  security: z.any().optional(),
  notifications: z.any().optional()
}).passthrough();

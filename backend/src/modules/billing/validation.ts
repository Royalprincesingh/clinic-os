import { z } from 'zod';

export const calculateInvoiceSchema = z.object({
  items: z.array(z.object({
    serviceId: z.string().optional(),
    medicineId: z.string().optional(),
    itemType: z.string().default('service'),
    description: z.string().min(1).max(300),
    quantity: z.number().int().min(1).max(1000),
    unitPricePaise: z.number().min(0),
    discountType: z.enum(['none', 'flat', 'percent']).optional(),
    discountValue: z.number().min(0).optional(),
    taxRateBps: z.number().min(0).max(10000).optional(),
    isTaxInclusive: z.boolean().optional(),
    cgstRateBps: z.number().min(0).max(10000).optional(),
    sgstRateBps: z.number().min(0).max(10000).optional(),
    igstRateBps: z.number().min(0).max(10000).optional(),
    hsnSacCode: z.string().max(20).optional(),
    doctorId: z.string().optional()
  })).min(1).max(100),
  invoiceLevelDiscountType: z.enum(['none', 'flat', 'percent']).optional(),
  invoiceLevelDiscountValue: z.number().min(0).optional(),
  roundOffPaise: z.number().int().optional()
});

export const createDraftInvoiceSchema = z.object({
  patientId: z.string().min(1),
  invoiceType: z.enum(['consultation', 'follow_up', 'procedure', 'service', 'package', 'pharmacy', 'mixed', 'credit', 'advance']).optional(),
  financialYear: z.string().optional(),
  items: z.array(z.object({
    serviceId: z.string().optional(),
    medicineId: z.string().optional(),
    itemType: z.string().default('service'),
    description: z.string().min(1).max(300),
    quantity: z.number().int().min(1),
    unitPricePaise: z.number().min(0),
    discountType: z.enum(['none', 'flat', 'percent']).optional(),
    discountValue: z.number().min(0).optional(),
    taxRateBps: z.number().min(0).max(10000).optional(),
    isTaxInclusive: z.boolean().optional(),
    cgstRateBps: z.number().min(0).max(10000).optional(),
    sgstRateBps: z.number().min(0).max(10000).optional(),
    igstRateBps: z.number().min(0).max(10000).optional(),
    hsnSacCode: z.string().max(20).optional(),
    doctorId: z.string().optional()
  })).min(1),
  invoiceLevelDiscountType: z.enum(['none', 'flat', 'percent']).optional(),
  invoiceLevelDiscountValue: z.number().min(0).optional(),
  roundOffPaise: z.number().int().optional(),
  discountReason: z.string().max(300).optional(),
  notes: z.string().max(1000).optional(),
  paymentTerms: z.string().max(200).optional(),
  dueDate: z.string().optional(),
  doctorId: z.string().optional(),
  doctorNameSnapshot: z.string().optional(),
  visitId: z.string().optional(),
  appointmentId: z.string().optional(),
  opdTokenId: z.string().optional(),
  billingEmployeeNameSnapshot: z.string().optional(),
  currency: z.string().length(3).optional(),
  pricingRuleUsed: z.string().max(200).optional()
});

export const cancelInvoiceSchema = z.object({
  reason: z.string().min(1).max(400)
});

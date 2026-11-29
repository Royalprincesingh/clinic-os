import { z } from 'zod';

export const recordPaymentSchema = z.object({
  invoiceId: z.string().trim().min(1),
  patientId: z.string().trim().min(1),
  amount: z.number().positive(),
  method: z.enum(['cash', 'upi', 'card', 'netbanking', 'insurance', 'wallet']),
  transactionReference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(300).optional()
});

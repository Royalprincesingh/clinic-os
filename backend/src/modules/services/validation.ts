import { z } from 'zod';

export const createServiceSchema = z.object({
  code: z.string().trim().min(2).max(40).toUpperCase(),
  name: z.string().trim().min(2).max(160),
  category: z.enum(['consultation', 'procedure', 'therapy', 'nursing', 'other']).default('consultation'),
  price: z.number().min(0),
  taxPercent: z.number().min(0).max(100).default(0),
  durationMinutes: z.number().int().min(5).max(480).default(15)
});

export const updateServiceSchema = createServiceSchema.partial().extend({
  isActive: z.boolean().optional()
});

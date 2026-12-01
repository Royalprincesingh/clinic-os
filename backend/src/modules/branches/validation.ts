import { z } from 'zod';

export const createBranchSchema = z.object({
  code: z.string().trim().min(2).max(20).toUpperCase(),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  email: z.string().trim().email().toLowerCase().optional(),
  address: z.string().trim().min(4).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(20).optional(),
  isPrimary: z.boolean().default(false)
});

export const updateBranchSchema = createBranchSchema.partial().extend({
  isActive: z.boolean().optional()
});

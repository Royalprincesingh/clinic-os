import { z } from 'zod';

export const createDoctorSchema = z.object({
  userId: z.string().trim().optional(),
  name: z.string().trim().min(2).max(120),
  specialization: z.string().trim().min(2).max(120),
  registrationNumber: z.string().trim().min(2).max(60),
  qualification: z.string().trim().max(160).optional(),
  consultationFee: z.number().min(0),
  slotDurationMinutes: z.number().int().min(5).max(120).default(15),
  mobile: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  email: z.string().trim().email().toLowerCase().optional()
});

export const updateDoctorSchema = createDoctorSchema.partial().extend({
  isAvailable: z.boolean().optional()
});

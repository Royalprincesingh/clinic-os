import { z } from 'zod';

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  relation: z.string().trim().min(1).max(60),
  mobile: z.string().trim().regex(/^\+?[0-9]{10,15}$/, 'Valid 10-15 digit mobile number required'),
  alternateMobile: z.string().trim().optional()
});

export const createPatientSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(140),
  mobile: z.string().trim().regex(/^\+?[0-9]{10,15}$/, 'Mobile must be 10-15 digits'),
  alternateMobile: z.string().trim().optional(),
  gender: z.enum(['Female', 'Male', 'Other']),
  age: z.coerce.number().int().min(0).max(150).optional(),
  ageUnit: z.enum(['years', 'months', 'days']).default('years'),
  dateOfBirth: z.string().optional(),
  email: z.string().trim().email('Invalid email address').toLowerCase().optional().or(z.literal('')),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']).optional(),
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
  occupation: z.string().trim().max(100).optional(),
  guardianName: z.string().trim().max(140).optional(),
  guardianRelation: z.string().trim().max(60).optional(),
  emergencyContact: emergencyContactSchema.optional(),
  allergies: z.array(z.string().trim().max(80)).default([]),
  medicalConditions: z.array(z.string().trim().max(100)).default([]),
  referralSource: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
  status: z.enum(['active', 'inactive']).default('active')
});

export const updatePatientSchema = createPatientSchema.partial();

export const checkDuplicatesSchema = z.object({
  name: z.string().trim().min(2),
  mobile: z.string().trim().min(5),
  dateOfBirth: z.string().optional(),
  age: z.coerce.number().optional()
});

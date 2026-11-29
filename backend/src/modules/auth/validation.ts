import { z } from 'zod';

const clinicRoles = [
  'clinic_owner',
  'branch_admin',
  'doctor',
  'receptionist',
  'pharmacist',
  'accountant',
  'hr_manager',
  'staff'
] as const;

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128),
  deviceId: z.string().trim().max(120).optional(),
  deviceName: z.string().trim().max(120).optional()
});

export const registerClinicSchema = z.object({
  clinicName: z.string().trim().min(2).max(120),
  branchName: z.string().trim().min(2).max(120).default('Main Branch'),
  ownerName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  mobile: z.string().trim().regex(/^\+?[0-9]{10,15}$/, 'Mobile must be 10 to 15 digits'),
  password: passwordSchema
});

export const adminRegisterUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  mobile: z.string().trim().regex(/^\+?[0-9]{10,15}$/, 'Mobile must be 10 to 15 digits'),
  role: z.enum(clinicRoles).default('staff'),
  password: passwordSchema,
  branchId: z.string().trim().min(1).optional(),
  branchIds: z.array(z.string().trim().min(1)).optional()
});

export const registerSchema = z.union([registerClinicSchema, adminRegisterUserSchema]);

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10).optional()
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase()
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Valid reset token is required'),
  newPassword: passwordSchema
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: passwordSchema
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Valid verification token is required')
});

export const revokeSessionParamsSchema = z.object({
  sessionId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid session ID')
});

export const loginHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

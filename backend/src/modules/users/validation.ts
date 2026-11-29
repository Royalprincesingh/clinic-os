import { CLINIC_ROLES } from '@clinic-os/shared-types';
import { z } from 'zod';

const BILLING_ROLES=['clinic_owner','receptionist','pharmacist','accountant'] as const;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const MOBILE_REGEX = /^\+?[0-9]{10,15}$/;

export const userIdParamsSchema = z.object({
  id: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid user ID format')
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'email', 'role', 'lastLoginAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  role: z.enum(CLINIC_ROLES).optional(),
  branchId: z.string().trim().min(1).max(100).optional(),
  isActive: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => (typeof v === 'boolean' ? v : v === 'true'))
    .optional()
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  mobile: z.string().trim().regex(MOBILE_REGEX, 'Invalid mobile number format'),
  role: z.enum(BILLING_ROLES),
  password: z.string().min(8).max(128),
  branchId: z.string().trim().min(1).max(100).optional(),
  branchIds: z.array(z.string().trim().min(1).max(100)).min(1).optional(),
  isActive: z.boolean().optional()
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    mobile: z.string().trim().regex(MOBILE_REGEX, 'Invalid mobile number format').optional(),
    role: z.enum(BILLING_ROLES).optional(),
    branchId: z.string().trim().min(1).max(100).optional(),
    branchIds: z.array(z.string().trim().min(1).max(100)).min(1).optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update'
  });

export const assignRoleSchema = z.object({
  role: z.enum(BILLING_ROLES),
  branchId: z.string().trim().min(1).max(100).optional(),
  branchIds: z.array(z.string().trim().min(1).max(100)).min(1).optional()
});

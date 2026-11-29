import type { UserRole } from '@clinic-os/shared-types';
import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface UserDocument extends TenantScopedDocumentFields {
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  passwordHash: string;
  isActive: boolean;
  lastLoginAt?: Date;
}

export interface CreateUserDto {
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  password: string;
}

export interface UpdateUserDto {
  name?: string;
  mobile?: string;
  role?: UserRole;
  isActive?: boolean;
}

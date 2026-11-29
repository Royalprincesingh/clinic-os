import type { UserRole } from '@clinic-os/shared-types';

export interface LoginDto {
  email: string;
  password: string;
}

export interface RegisterClinicDto {
  clinicName: string;
  branchName: string;
  ownerName: string;
  email: string;
  mobile: string;
  password: string;
}

export interface AuthTokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface RefreshTokenRecord {
  userId: string;
  tenantId: string;
  branchId: string;
  role: UserRole;
  tokenHash: string;
  userAgent?: string;
  ipAddress?: string;
  expiresAt: Date;
  revokedAt?: Date | null;
}

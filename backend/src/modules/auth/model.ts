import mongoose, { Schema, Document, Types } from 'mongoose';

// ============================================================================
// Enums & Constants
// ============================================================================

export const USER_STATUSES = ['active', 'inactive', 'suspended', 'pending_verification', 'locked'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const ROLE_SCOPES = ['platform', 'clinic', 'branch'] as const;
export type RoleScope = (typeof ROLE_SCOPES)[number];

export const PERMISSION_ACTIONS = ['create', 'read', 'update', 'delete', 'export', 'approve', 'manage'] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export const SESSION_STATUSES = ['active', 'expired', 'revoked', 'logged_out'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const LOGIN_OUTCOMES = ['success', 'failed_password', 'failed_2fa', 'locked', 'inactive_user', 'invalid_tenant'] as const;
export type LoginOutcome = (typeof LOGIN_OUTCOMES)[number];

// ============================================================================
// 1. Permission
// ============================================================================

export interface IPermission extends Document {
  clinicId?: Types.ObjectId; // Optional for global system permissions; required for custom clinic permissions
  code: string; // e.g. "patients:create", "billing:approve"
  module: string;
  resource: string;
  action: PermissionAction;
  name: string;
  description?: string;
  isSystem: boolean;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PermissionSchema = new Schema<IPermission>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', index: true },
    code: { type: String, required: true, trim: true, lowercase: true },
    module: { type: String, required: true, trim: true, lowercase: true },
    resource: { type: String, required: true, trim: true, lowercase: true },
    action: { type: String, enum: PERMISSION_ACTIONS, required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    isSystem: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

PermissionSchema.index({ clinicId: 1, code: 1 }, { unique: true });
PermissionSchema.index({ module: 1, resource: 1, action: 1 });
PermissionSchema.index({ name: 'text', code: 'text', module: 'text' });

export const Permission =
  (mongoose.models.Permission as mongoose.Model<IPermission>) ||
  mongoose.model<IPermission>('Permission', PermissionSchema);

// ============================================================================
// 2. Role
// ============================================================================

export interface IRole extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  scope: RoleScope;
  permissionIds: Types.ObjectId[];
  permissionCodes: string[];
  isSystemDefault: boolean;
  isActive: boolean;
  priority: number;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const RoleSchema = new Schema<IRole>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true, maxlength: 300 },
    scope: { type: String, enum: ROLE_SCOPES, default: 'clinic' },
    permissionIds: [{ type: Schema.Types.ObjectId, ref: 'Permission' }],
    permissionCodes: [{ type: String, trim: true, lowercase: true }],
    isSystemDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    priority: { type: Number, default: 100 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

RoleSchema.index({ clinicId: 1, slug: 1 }, { unique: true });
RoleSchema.index({ clinicId: 1, isActive: 1, scope: 1 });
RoleSchema.index({ name: 'text', description: 'text' });

export const Role =
  (mongoose.models.Role as mongoose.Model<IRole>) || mongoose.model<IRole>('Role', RoleSchema);

// ============================================================================
// 3. User
// ============================================================================

export interface IUser extends Document {
  clinicId: Types.ObjectId;
  branchIds: Types.ObjectId[];
  defaultBranchId?: Types.ObjectId;
  email: string;
  mobile?: string;
  name: string;
  passwordHash: string;
  roleIds: Types.ObjectId[];
  primaryRoleId?: Types.ObjectId;
  employeeId?: Types.ObjectId;
  doctorId?: Types.ObjectId;
  isActive: boolean;
  status: UserStatus;
  emailVerified: boolean;
  emailVerifiedAt?: Date;
  lastLogin?: Date;
  lastLoginIp?: string;
  failedLoginAttempts: number;
  lockedUntil?: Date;
  passwordChangedAt?: Date;
  mustChangePassword: boolean;
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
  twoFactorBackupCodes?: string[];
  avatarUrl?: string;
  preferences?: {
    locale?: string;
    timezone?: string;
    theme?: 'light' | 'dark' | 'system';
  };
  archivedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchIds: [{ type: Schema.Types.ObjectId, ref: 'Branch', index: true }],
    defaultBranchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    email: { type: String, required: true, trim: true, lowercase: true },
    mobile: { type: String, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    // Never returned in queries unless explicitly selected with .select('+passwordHash')
    passwordHash: { type: String, required: true, select: false },
    roleIds: [{ type: Schema.Types.ObjectId, ref: 'Role', required: true }],
    primaryRoleId: { type: Schema.Types.ObjectId, ref: 'Role' },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee' },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor' },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: USER_STATUSES, default: 'active', index: true },
    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date },
    lastLogin: { type: Date },
    lastLoginIp: { type: String, trim: true },
    failedLoginAttempts: { type: Number, default: 0, min: 0 },
    lockedUntil: { type: Date },
    passwordChangedAt: { type: Date },
    mustChangePassword: { type: Boolean, default: false },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecret: { type: String, select: false },
    twoFactorBackupCodes: { type: [String], select: false },
    avatarUrl: { type: String, trim: true },
    preferences: {
      locale: { type: String, default: 'en-IN' },
      timezone: { type: String, default: 'Asia/Kolkata' },
      theme: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
    },
    archivedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

UserSchema.index({ clinicId: 1, email: 1 }, { unique: true });
UserSchema.index({ clinicId: 1, isActive: 1, status: 1 });
UserSchema.index({ clinicId: 1, branchIds: 1, isActive: 1 });
UserSchema.index({ clinicId: 1, mobile: 1 }, { sparse: true });
UserSchema.index({ name: 'text', email: 'text', mobile: 'text' });

export const User =
  (mongoose.models.User as mongoose.Model<IUser>) || mongoose.model<IUser>('User', UserSchema);

// ============================================================================
// 4. Session
// ============================================================================

export interface ISession extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  userId: Types.ObjectId;
  sessionTokenHash: string;
  status: SessionStatus;
  ipAddress?: string;
  userAgent?: string;
  deviceId?: string;
  deviceName?: string;
  lastActivityAt: Date;
  expiresAt: Date;
  revokedAt?: Date;
  revokedReason?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionTokenHash: { type: String, required: true, select: false },
    status: { type: String, enum: SESSION_STATUSES, default: 'active', index: true },
    ipAddress: { type: String, trim: true },
    userAgent: { type: String, trim: true },
    deviceId: { type: String, trim: true },
    deviceName: { type: String, trim: true },
    lastActivityAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    revokedReason: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

SessionSchema.index({ clinicId: 1, userId: 1, status: 1 });
SessionSchema.index({ sessionTokenHash: 1 }, { unique: true });
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session =
  (mongoose.models.Session as mongoose.Model<ISession>) ||
  mongoose.model<ISession>('Session', SessionSchema);

// ============================================================================
// 5. RefreshToken
// ============================================================================

export interface IRefreshToken extends Document {
  clinicId: Types.ObjectId;
  userId: Types.ObjectId;
  sessionId: Types.ObjectId;
  tokenHash: string;
  familyId: string;
  replacedByTokenId?: Types.ObjectId;
  isRevoked: boolean;
  revokedAt?: Date;
  revokedReason?: string;
  expiresAt: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const RefreshTokenSchema = new Schema<IRefreshToken>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true, index: true },
    tokenHash: { type: String, required: true, select: false },
    familyId: { type: String, required: true, index: true },
    replacedByTokenId: { type: Schema.Types.ObjectId, ref: 'RefreshToken' },
    isRevoked: { type: Boolean, default: false, index: true },
    revokedAt: { type: Date },
    revokedReason: { type: String, trim: true },
    expiresAt: { type: Date, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

RefreshTokenSchema.index({ tokenHash: 1 }, { unique: true });
RefreshTokenSchema.index({ clinicId: 1, userId: 1, isRevoked: 1 });
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken =
  (mongoose.models.RefreshToken as mongoose.Model<IRefreshToken>) ||
  mongoose.model<IRefreshToken>('RefreshToken', RefreshTokenSchema);

// ============================================================================
// 6. PasswordResetToken
// ============================================================================

export interface IPasswordResetToken extends Document {
  clinicId: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  email: string;
  expiresAt: Date;
  usedAt?: Date;
  requestedIp?: string;
  usedIp?: string;
  isUsed: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PasswordResetTokenSchema = new Schema<IPasswordResetToken>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, select: false },
    email: { type: String, required: true, trim: true, lowercase: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date },
    requestedIp: { type: String, trim: true },
    usedIp: { type: String, trim: true },
    isUsed: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

PasswordResetTokenSchema.index({ tokenHash: 1 }, { unique: true });
PasswordResetTokenSchema.index({ clinicId: 1, userId: 1, isUsed: 1 });
PasswordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordResetToken =
  (mongoose.models.PasswordResetToken as mongoose.Model<IPasswordResetToken>) ||
  mongoose.model<IPasswordResetToken>('PasswordResetToken', PasswordResetTokenSchema);

// ============================================================================
// 7. LoginHistory
// ============================================================================

export interface ILoginHistory extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  userId?: Types.ObjectId;
  email: string;
  outcome: LoginOutcome;
  ipAddress?: string;
  userAgent?: string;
  deviceType?: string;
  location?: string;
  sessionId?: Types.ObjectId;
  failureReason?: string;
  attemptedAt: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const LoginHistorySchema = new Schema<ILoginHistory>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    outcome: { type: String, enum: LOGIN_OUTCOMES, required: true, index: true },
    ipAddress: { type: String, trim: true },
    userAgent: { type: String, trim: true },
    deviceType: { type: String, trim: true },
    location: { type: String, trim: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session' },
    failureReason: { type: String, trim: true },
    attemptedAt: { type: Date, default: Date.now, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

LoginHistorySchema.index({ clinicId: 1, userId: 1, attemptedAt: -1 });
LoginHistorySchema.index({ clinicId: 1, outcome: 1, attemptedAt: -1 });
LoginHistorySchema.index({ email: 'text', ipAddress: 'text' });

export const LoginHistory =
  (mongoose.models.LoginHistory as mongoose.Model<ILoginHistory>) ||
  mongoose.model<ILoginHistory>('LoginHistory', LoginHistorySchema);
export const RefreshTokenModel = RefreshToken;

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import mongoose, { Types } from 'mongoose';
import type { UserRole } from '@clinic-os/shared-types';
import { effectivePermissions } from '../users/permissionPolicy.js';
import { config } from '../../config/index.js';
import { cacheDel, cacheGet, cacheSet } from '../../config/redis.js';
import { createAuditLog } from '../../shared/audit.js';
import {
  BadRequestError,
  ConflictError,
  ErrorCode,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError
} from '../../shared/errors.js';
import { logger } from '../../shared/logger.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import {withCapacity} from '../platform/entitlements.js';
import {assertSubscriptionAccess} from '../platform/subscriptions.js';
import { Branch, Clinic } from '../branches/model.js';
// Import UserModel before ./model.js so users/model.ts registers the active User schema
import { UserModel } from '../users/model.js';
import type { UserDocument } from '../users/types.js';
import {
  LoginHistory,
  PasswordResetToken,
  RefreshToken,
  Session
} from './model.js';
import type { AuthTokenPair, LoginDto, RegisterClinicDto } from './types.js';

interface UserExtraFields {
  branchIds?: string[];
  emailVerified?: boolean;
  emailVerifiedAt?: Date | null;
  failedLoginAttempts?: number;
  lockedUntil?: Date | null;
  lastLoginIp?: string;
  passwordChangedAt?: Date | null;
}

type LeanUserWithExtras = UserDocument & { _id: Types.ObjectId } & UserExtraFields;

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
  deviceId?: string;
  deviceName?: string;
}

export interface AdminRegisterUserDto {
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  password: string;
  branchId?: string;
  branchIds?: string[];
}

export interface AuthenticatedUserResponse {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  clinicId: string;
  tenantId: string;
  branchId: string;
  branchIds: string[];
  permissions: string[];
  emailVerified: boolean;
}

// In-memory fallback stores for lockout and email verification when Redis is unavailable
const memoryFailedAttempts = new Map<string, { count: number; expiresAt: number }>();
const memoryLockouts = new Map<string, number>();
const memoryEmailVerifyTokens = new Map<
  string,
  { userId: string; email: string; clinicId: string; expiresAt: number }
>();

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function toDeterministicObjectId(value: string): Types.ObjectId {
  if (mongoose.Types.ObjectId.isValid(value)) {
    return new mongoose.Types.ObjectId(value);
  }
  const hex = crypto.createHash('sha256').update(value).digest('hex').slice(0, 24);
  return new mongoose.Types.ObjectId(hex);
}

async function resolveClinicObjectId(tenantId: string): Promise<Types.ObjectId> {
  if (mongoose.Types.ObjectId.isValid(tenantId)) {
    return new mongoose.Types.ObjectId(tenantId);
  }
  const clinic = await Clinic.findOne({ tenantId }).select('_id').lean().catch(() => null);
  return clinic?._id ? new mongoose.Types.ObjectId(String(clinic._id)) : toDeterministicObjectId(tenantId);
}

function parseDurationToSeconds(ttl: string, fallbackSeconds: number): number {
  const match = /^(\d+)([smhd])$/i.exec(ttl.trim());
  if (!match) return fallbackSeconds;
  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  switch (unit) {
    case 's':
      return amount;
    case 'm':
      return amount * 60;
    case 'h':
      return amount * 3600;
    case 'd':
      return amount * 86400;
    default:
      return fallbackSeconds;
  }
}

function signAccessToken(payload: {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  clinicId: string;
  branchIds: string[];
  branchId: string;
  permissions: string[];
  sessionId: string;
}): string {
  return jwt.sign(
    {
      sub: payload.userId,
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      clinicId: payload.clinicId,
      tenantId: payload.clinicId,
      branchIds: payload.branchIds,
      branchId: payload.branchId,
      permissions: payload.permissions,
      sessionId: payload.sessionId,
      tokenType: 'access',
      jti: crypto.randomUUID()
    },
    config.auth.jwtAccessSecret,
    { expiresIn: config.auth.accessTokenTtl as SignOptions['expiresIn'] }
  );
}

function signRefreshToken(payload: {
  userId: string;
  clinicId: string;
  branchIds: string[];
  sessionId: string;
  familyId: string;
}): string {
  return jwt.sign(
    {
      sub: payload.userId,
      userId: payload.userId,
      clinicId: payload.clinicId,
      branchIds: payload.branchIds,
      sessionId: payload.sessionId,
      familyId: payload.familyId,
      tokenType: 'refresh',
      jti: crypto.randomUUID()
    },
    config.auth.jwtRefreshSecret,
    { expiresIn: config.auth.refreshTokenTtl as SignOptions['expiresIn'] }
  );
}

async function blacklistSessionInRedis(sessionId: string): Promise<void> {
  const accessTtlSeconds = parseDurationToSeconds(config.auth.accessTokenTtl, 900);
  await cacheSet(`auth:revoked_session:${sessionId}`, true, accessTtlSeconds);
}

async function getLockoutRemainingMs(userId: string, dbLockedUntil?: Date | null): Promise<number> {
  const now = Date.now();
  if (dbLockedUntil && new Date(dbLockedUntil).getTime() > now) {
    return new Date(dbLockedUntil).getTime() - now;
  }

  const redisLockedUntil = await cacheGet<number>(`auth:lockout:${userId}`);
  if (redisLockedUntil && redisLockedUntil > now) {
    return redisLockedUntil - now;
  }

  const memLockedUntil = memoryLockouts.get(userId);
  if (memLockedUntil && memLockedUntil > now) {
    return memLockedUntil - now;
  }
  memoryLockouts.delete(userId);

  return 0;
}

async function recordFailedLoginAttempt(userId: string, currentCount = 0): Promise<{
  attempts: number;
  lockedUntil: Date | null;
}> {
  const windowMs = config.auth.lockoutMinutes * 60 * 1000;
  const windowSec = config.auth.lockoutMinutes * 60;
  const now = Date.now();

  let count = currentCount;
  const redisCount = await cacheGet<number>(`auth:failed:${userId}`);
  if (typeof redisCount === 'number') {
    count = Math.max(count, redisCount);
  } else {
    const mem = memoryFailedAttempts.get(userId);
    if (mem && mem.expiresAt > now) {
      count = Math.max(count, mem.count);
    }
  }

  const nextAttempts = count + 1;
  const shouldLock = nextAttempts >= config.auth.maxLoginAttempts;
  const lockedUntil = shouldLock ? new Date(now + windowMs) : null;

  await cacheSet(`auth:failed:${userId}`, nextAttempts, windowSec);
  memoryFailedAttempts.set(userId, { count: nextAttempts, expiresAt: now + windowMs });

  if (lockedUntil) {
    await cacheSet(`auth:lockout:${userId}`, lockedUntil.getTime(), windowSec);
    memoryLockouts.set(userId, lockedUntil.getTime());
  }

  await UserModel.collection.updateOne(
    { _id: new mongoose.Types.ObjectId(userId) },
    { $set: { failedLoginAttempts: nextAttempts, lockedUntil } }
  );

  return { attempts: nextAttempts, lockedUntil };
}

async function clearFailedLoginAttempts(userId: string): Promise<void> {
  memoryFailedAttempts.delete(userId);
  memoryLockouts.delete(userId);
  await cacheDel([`auth:failed:${userId}`, `auth:lockout:${userId}`]);
  await UserModel.collection.updateOne(
    { _id: new mongoose.Types.ObjectId(userId) },
    { $set: { failedLoginAttempts: 0, lockedUntil: null } }
  );
}

export class AuthService {
  async login(
    input: LoginDto & { deviceId?: string; deviceName?: string },
    meta?: RequestMeta
  ): Promise<{
    user: AuthenticatedUserResponse;
    tokens: AuthTokenPair;
    sessionId: string;
  }> {
    const matches=await UserModel.find({email:input.email,archivedAt:null}).select('+passwordHash').limit(2).lean<LeanUserWithExtras[]>();
    const user=matches.length===1?matches[0]:undefined;

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const userId = String(user._id);
    const clinicObjectId = await resolveClinicObjectId(user.tenantId);
    const branchObjectId = user.branchId ? toDeterministicObjectId(user.branchId) : undefined;

    // Check account lockout first
    const lockRemainingMs = await getLockoutRemainingMs(userId, user.lockedUntil);
    if (lockRemainingMs > 0) {
      const minutesLeft = Math.ceil(lockRemainingMs / 60_000);
      await LoginHistory.create({
        clinicId: clinicObjectId,
        branchId: branchObjectId,
        userId: user._id,
        email: user.email,
        outcome: 'locked',
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        failureReason: 'Account temporarily locked due to failed login attempts',
        attemptedAt: new Date()
      }).catch((err) => logger.warn({ err }, 'Failed to record login history'));

      throw new UnauthorizedError(
        `Account is temporarily locked. Try again in ${minutesLeft} minute(s).`,
        ErrorCode.ACCOUNT_LOCKED,
        { retryAfterMinutes: minutesLeft }
      );
    }

    if (!user.isActive) {
      await LoginHistory.create({
        clinicId: clinicObjectId,
        branchId: branchObjectId,
        userId: user._id,
        email: user.email,
        outcome: 'inactive_user',
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        failureReason: 'User account is inactive',
        attemptedAt: new Date()
      }).catch((err) => logger.warn({ err }, 'Failed to record login history'));

      throw new UnauthorizedError('Account is inactive. Please contact your clinic administrator.');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      const { attempts, lockedUntil } = await recordFailedLoginAttempt(
        userId,
        user.failedLoginAttempts ?? 0
      );

      await LoginHistory.create({
        clinicId: clinicObjectId,
        branchId: branchObjectId,
        userId: user._id,
        email: user.email,
        outcome: lockedUntil ? 'locked' : 'failed_password',
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        failureReason: lockedUntil
          ? `Account locked after ${attempts} failed attempts`
          : 'Invalid password',
        attemptedAt: new Date()
      }).catch((err) => logger.warn({ err }, 'Failed to record login history'));

      if (lockedUntil) {
        throw new UnauthorizedError(
          `Account locked due to too many failed attempts. Try again in ${config.auth.lockoutMinutes} minute(s).`,
          ErrorCode.ACCOUNT_LOCKED
        );
      }

      throw new UnauthorizedError('Invalid email or password');
    }

    if(process.env.PLATFORM_ENABLED==='true'&&!await Clinic.exists({tenantId:user.tenantId,archivedAt:null,isActive:true,status:{$in:['active','trial','onboarding']}}))throw new UnauthorizedError('Clinic workspace is inactive or unavailable');
    await assertSubscriptionAccess(user.tenantId);
    await clearFailedLoginAttempts(userId);

    const branchIds =
      Array.isArray(user.branchIds) && user.branchIds.length > 0
        ? user.branchIds
        : [user.branchId];
    const permissions = await effectivePermissions(user.tenantId,user.role);

    const refreshTtlSeconds = parseDurationToSeconds(config.auth.refreshTokenTtl, 7 * 86400);
    const expiresAt = new Date(Date.now() + refreshTtlSeconds * 1000);
    const rawSessionToken = crypto.randomBytes(32).toString('hex');
    const familyId = crypto.randomUUID();

    const session = await Session.create({
      clinicId: clinicObjectId,
      branchId: branchObjectId,
      userId: user._id,
      sessionTokenHash: hashToken(rawSessionToken),
      status: 'active',
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      deviceId: input.deviceId ?? meta?.deviceId,
      deviceName: input.deviceName ?? meta?.deviceName,
      lastActivityAt: new Date(),
      expiresAt
    });

    const sessionId = String(session._id);

    const accessToken = signAccessToken({
      userId,
      email: user.email,
      name: user.name,
      role: user.role,
      clinicId: user.tenantId,
      branchIds,
      branchId: user.branchId,
      permissions,
      sessionId
    });

    const refreshToken = signRefreshToken({
      userId,
      clinicId: user.tenantId,
      branchIds,
      sessionId,
      familyId
    });

    await RefreshToken.create({
      clinicId: clinicObjectId,
      userId: user._id,
      sessionId: session._id,
      tokenHash: hashToken(refreshToken),
      familyId,
      isRevoked: false,
      expiresAt
    });

    await UserModel.collection.updateOne(
      { _id: user._id },
      {
        $set: {
          lastLoginAt: new Date(),
          lastLoginIp: meta?.ipAddress
        }
      }
    );

    await LoginHistory.create({
      clinicId: clinicObjectId,
      branchId: branchObjectId,
      userId: user._id,
      email: user.email,
      outcome: 'success',
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      sessionId: session._id,
      attemptedAt: new Date()
    }).catch((err) => logger.warn({ err }, 'Failed to record login history'));

    await createAuditLog({
      clinicId: user.tenantId,
      branchId: user.branchId,
      actorId: userId,
      actorNameSnapshot: user.name,
      actorRoleSnapshot: user.role,
      module: 'auth',
      resourceType: 'Session',
      resourceId: session._id,
      action: 'login',
      summary: `User ${user.email} logged in`,
      requestContext: {
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent
      }
    });

    return {
      user: {
        id: userId,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        clinicId: user.tenantId,
        tenantId: user.tenantId,
        branchId: user.branchId,
        branchIds,
        permissions,
        emailVerified: Boolean(user.emailVerified)
      },
      tokens: {
        accessToken,
        refreshToken,
        expiresIn: config.auth.accessTokenTtl
      },
      sessionId
    };
  }

  async registerClinic(input: RegisterClinicDto, meta?: RequestMeta) {
    if(process.env.PLATFORM_ENABLED==='true')throw new ConflictError('Create clinics through the platform administration portal');
    const ownerExists = await UserModel.exists({ role: 'clinic_owner', archivedAt: null });
    if (ownerExists) {
      throw new ConflictError('Initial clinic setup has already been completed');
    }

    const existing = await UserModel.findOne({ email: input.email, archivedAt: null }).lean();
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const clinicObjectId = new Types.ObjectId();
    const branchObjectId = new Types.ObjectId();
    const tenantId = String(clinicObjectId);
    const branchId = String(branchObjectId);
    const clinicCode = `CL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const slug = `${input.clinicName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${tenantId.slice(-4)}`;

    const passwordHash = await bcrypt.hash(input.password, config.auth.bcryptSaltRounds);

    const owner = await UserModel.create({
      tenantId,
      branchId,
      name: input.ownerName,
      email: input.email,
      mobile: input.mobile,
      role: 'clinic_owner',
      passwordHash,
      isActive: true
    });

    await UserModel.collection.updateOne(
      { _id: owner._id },
      { $set: { branchIds: [branchId], emailVerified: false } }
    );

    const clinic = await Clinic.create({
      _id: clinicObjectId,
      tenantId,
      clinicCode,
      slug,
      name: input.clinicName,
      ownerUserId: owner._id,
      primaryEmail: input.email,
      primaryMobile: input.mobile,
      status: 'trial',
      isActive: true,
      onboardedAt: new Date(),
      createdBy: owner._id
    }).catch((err) => {
      logger.warn({ err, tenantId }, 'Failed to create Clinic metadata document');
      return null;
    });

    if (clinic) {
      await Branch.create({
        _id: branchObjectId,
        clinicId: clinic._id,
        tenantId,
        branchId,
        branchCode: 'MAIN',
        name: input.branchName || 'Main Branch',
        isHeadquarters: true,
        phone: input.mobile,
        email: input.email,
        address: 'Primary Clinic Address',
        city: 'City',
        state: 'State',
        postalCode: '000000',
        status: 'active',
        isActive: true,
        createdBy: owner._id
      }).catch((err) => logger.warn({ err, tenantId }, 'Failed to create initial Branch'));
    }

    const verification = await this.createEmailVerificationToken(
      String(owner._id),
      owner.email,
      tenantId
    );

    await createAuditLog({
      clinicId: tenantId,
      branchId,
      actorId: String(owner._id),
      actorNameSnapshot: owner.name,
      actorRoleSnapshot: 'clinic_owner',
      module: 'auth',
      resourceType: 'Clinic',
      resourceId: clinic?._id ?? owner._id,
      action: 'create',
      summary: `Clinic workspace "${input.clinicName}" registered by ${input.email}`,
      requestContext: {
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent
      }
    });

    return {
      clinicName: input.clinicName,
      branchName: input.branchName,
      tenantId,
      clinicId: tenantId,
      branchId,
      ownerId: String(owner._id),
      ...(config.app.isProduction ? {} : { verificationToken: verification.token })
    };
  }

  /**
   * Admin creates a new user inside their clinic workspace.
   */
  async registerUserByAdmin(
    clinicId: string,
    defaultBranchId: string,
    input: AdminRegisterUserDto,
    actor: { userId: string; role: UserRole; name?: string },
    meta?: RequestMeta
  ) {
    if(process.env.PLATFORM_ENABLED==='true'&&input.email.trim().toLowerCase()===process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase())throw new ConflictError('This email is reserved for platform administration');
    const existing = await UserModel.findOne({ email: input.email, archivedAt: null }).lean();
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const branchIds =
      input.branchIds && input.branchIds.length > 0
        ? input.branchIds
        : [input.branchId ?? defaultBranchId];
    const primaryBranchId = input.branchId ?? branchIds[0] ?? defaultBranchId;

    const passwordHash = await bcrypt.hash(input.password, config.auth.bcryptSaltRounds);

    const created = await withCapacity(clinicId,'staff',async session=>{const [doc]=await UserModel.create([{
      tenantId: clinicId,
      branchId: primaryBranchId,
      name: input.name,
      email: input.email,
      mobile: input.mobile,
      role: input.role,
      passwordHash,
      isActive: true,
      createdBy: actor.userId
    }],{session});return doc!;});

    await UserModel.collection.updateOne(
      { _id: created._id },
      { $set: { branchIds, emailVerified: false } }
    );

    const verification = await this.createEmailVerificationToken(
      String(created._id),
      created.email,
      clinicId
    );

    await createAuditLog({
      clinicId,
      branchId: primaryBranchId,
      actorId: actor.userId,
      actorNameSnapshot: actor.name,
      actorRoleSnapshot: actor.role,
      module: 'auth',
      resourceType: 'User',
      resourceId: created._id,
      action: 'create',
      summary: `User ${created.email} created with role ${created.role}`,
      requestContext: {
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent
      }
    });

    return {
      id: String(created._id),
      name: created.name,
      email: created.email,
      mobile: created.mobile,
      role: created.role,
      clinicId: created.tenantId,
      tenantId: created.tenantId,
      branchId: created.branchId,
      branchIds,
      isActive: created.isActive,
      ...(config.app.isProduction ? {} : { verificationToken: verification.token })
    };
  }

  async refresh(rawRefreshToken: string, meta?: RequestMeta): Promise<AuthTokenPair> {
    let decoded: { sub?: string; userId?: string; familyId?: string };
    try {
      decoded = jwt.verify(rawRefreshToken, config.auth.jwtRefreshSecret) as {
        sub?: string;
        userId?: string;
        familyId?: string;
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'TokenExpiredError') {
        throw new UnauthorizedError('Refresh token has expired', ErrorCode.TOKEN_EXPIRED);
      }
      throw new UnauthorizedError('Invalid refresh token', ErrorCode.TOKEN_INVALID);
    }

    const tokenHash = hashToken(rawRefreshToken);
    const stored = await RefreshToken.findOne({ tokenHash }).select('+tokenHash');

    if (!stored) {
      // Possible token reuse after deletion/rotation
      if (decoded.familyId) {
        await RefreshToken.updateMany(
          { familyId: decoded.familyId, isRevoked: false },
          { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'reuse_detected' } }
        );
      }
      throw new UnauthorizedError('Refresh token is invalid', ErrorCode.TOKEN_INVALID);
    }

    if (stored.isRevoked) {
      // Token reuse detected! Revoke entire family and session
      await RefreshToken.updateMany(
        { familyId: stored.familyId, isRevoked: false },
        { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'reuse_detected' } }
      );
      await Session.updateOne(
        { _id: stored.sessionId },
        { $set: { status: 'revoked', revokedAt: new Date(), revokedReason: 'token_reuse' } }
      );
      await blacklistSessionInRedis(String(stored.sessionId));

      throw new UnauthorizedError(
        'Refresh token reuse detected; session revoked',
        ErrorCode.TOKEN_INVALID
      );
    }

    if (stored.expiresAt < new Date()) {
      await Session.updateOne(
        { _id: stored.sessionId, status: 'active' },
        { $set: { status: 'expired' } }
      );
      throw new UnauthorizedError('Refresh token has expired', ErrorCode.TOKEN_EXPIRED);
    }

    const session = await Session.findById(stored.sessionId);
    if (!session || session.status !== 'active') {
      throw new UnauthorizedError('Session is no longer active');
    }

    const user = await UserModel.findOne({
      _id: stored.userId,
      archivedAt: null
    }).lean<LeanUserWithExtras>();

    if (!user || !user.isActive) {
      throw new UnauthorizedError('User account is inactive');
    }

    const userId = String(user._id);
    if(process.env.PLATFORM_ENABLED==='true'&&!await Clinic.exists({tenantId:user.tenantId,archivedAt:null,isActive:true,status:{$in:['active','trial','onboarding']}}))throw new UnauthorizedError('Clinic workspace is inactive or unavailable');
    await assertSubscriptionAccess(user.tenantId);
    const sessionId = String(session._id);
    const branchIds =
      Array.isArray(user.branchIds) && user.branchIds.length > 0
        ? user.branchIds
        : [user.branchId];
    const permissions = await effectivePermissions(user.tenantId,user.role);

    const nextAccessToken = signAccessToken({
      userId,
      email: user.email,
      name: user.name,
      role: user.role,
      clinicId: user.tenantId,
      branchIds,
      branchId: user.branchId,
      permissions,
      sessionId
    });

    const nextRefreshToken = signRefreshToken({
      userId,
      clinicId: user.tenantId,
      branchIds,
      sessionId,
      familyId: stored.familyId
    });

    const refreshTtlSeconds = parseDurationToSeconds(config.auth.refreshTokenTtl, 7 * 86400);
    const nextTokenDoc = await RefreshToken.create({
      clinicId: stored.clinicId,
      userId: user._id,
      sessionId: session._id,
      tokenHash: hashToken(nextRefreshToken),
      familyId: stored.familyId,
      isRevoked: false,
      expiresAt: new Date(Date.now() + refreshTtlSeconds * 1000)
    });

    stored.isRevoked = true;
    stored.revokedAt = new Date();
    stored.revokedReason = 'rotated';
    stored.replacedByTokenId = nextTokenDoc._id as Types.ObjectId;
    await stored.save();

    session.lastActivityAt = new Date();
    if (meta?.ipAddress) session.ipAddress = meta.ipAddress;
    await session.save();

    return {
      accessToken: nextAccessToken,
      refreshToken: nextRefreshToken,
      expiresIn: config.auth.accessTokenTtl
    };
  }

  async revokeRefreshToken(rawRefreshToken: string, sessionIdFromActor?: string): Promise<void> {
    const tokenHash = hashToken(rawRefreshToken);
    const tokenDoc = await RefreshToken.findOneAndUpdate(
      { tokenHash, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'logout' } },
      { new: true }
    );

    const targetSessionId = tokenDoc ? String(tokenDoc.sessionId) : sessionIdFromActor;
    if (targetSessionId && mongoose.Types.ObjectId.isValid(targetSessionId)) {
      await Session.updateOne(
        { _id: targetSessionId, status: 'active' },
        { $set: { status: 'logged_out', revokedAt: new Date(), revokedReason: 'logout' } }
      );
      await blacklistSessionInRedis(targetSessionId);
    }
  }

  async logoutAllDevices(
    userId: string,
    clinicId?: string,
    meta?: RequestMeta
  ): Promise<{ revokedSessions: number }> {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const activeSessions = await Session.find({ userId: userObjectId, status: 'active' })
      .select('_id')
      .lean();

    await Promise.all([
      RefreshToken.updateMany(
        { userId: userObjectId, isRevoked: false },
        { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'logout_all' } }
      ),
      Session.updateMany(
        { userId: userObjectId, status: 'active' },
        { $set: { status: 'logged_out', revokedAt: new Date(), revokedReason: 'logout_all' } }
      ),
      ...activeSessions.map((s) => blacklistSessionInRedis(String(s._id)))
    ]);

    if (clinicId) {
      await createAuditLog({
        clinicId,
        actorId: userId,
        module: 'auth',
        resourceType: 'Session',
        action: 'logout',
        summary: `User logged out from all devices (${activeSessions.length} session(s) revoked)`,
        requestContext: {
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent
        }
      });
    }

    return { revokedSessions: activeSessions.length };
  }

  async forgotPassword(email: string, meta?: RequestMeta): Promise<{ resetToken?: string }> {
    const user = await UserModel.findOne({
      email: email.toLowerCase(),
      archivedAt: null
    }).lean<LeanUserWithExtras>();

    if (!user || !user.isActive) {
      // Do not reveal whether the email exists
      return {};
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const clinicObjectId = await resolveClinicObjectId(user.tenantId);
    const expiresAt = new Date(
      Date.now() + config.auth.passwordResetTtlMinutes * 60 * 1000
    );

    // Invalidate previous unused reset tokens for this user
    await PasswordResetToken.updateMany(
      { userId: user._id, isUsed: false },
      { $set: { isUsed: true, usedAt: new Date() } }
    );

    await PasswordResetToken.create({
      clinicId: clinicObjectId,
      userId: user._id,
      tokenHash,
      email: user.email,
      expiresAt,
      requestedIp: meta?.ipAddress,
      isUsed: false
    });

    await createAuditLog({
      clinicId: user.tenantId,
      branchId: user.branchId,
      actorId: String(user._id),
      actorNameSnapshot: user.name,
      actorRoleSnapshot: user.role,
      module: 'auth',
      resourceType: 'PasswordResetToken',
      action: 'update',
      summary: `Password reset requested for ${user.email}`,
      requestContext: {
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent
      }
    });

    logger.info({ userId: String(user._id), email: user.email }, 'Password reset token generated');

    return config.app.isProduction ? {} : { resetToken: rawToken };
  }

  async resetPassword(token: string, newPassword: string, meta?: RequestMeta): Promise<void> {
    const tokenHash = hashToken(token);
    const resetDoc = await PasswordResetToken.findOne({
      tokenHash,
      isUsed: false
    }).select('+tokenHash');

    if (!resetDoc || resetDoc.expiresAt < new Date()) {
      throw new BadRequestError('Password reset token is invalid or has expired');
    }

    const user = await UserModel.findOne({
      _id: resetDoc.userId,
      archivedAt: null
    }).lean<LeanUserWithExtras>();

    if (!user || !user.isActive) {
      throw new UnauthorizedError('User account is inactive or unavailable');
    }

    const passwordHash = await bcrypt.hash(newPassword, config.auth.bcryptSaltRounds);
    const userId = String(user._id);

    await UserModel.collection.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordHash,
          passwordChangedAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null
        }
      }
    );
    await clearFailedLoginAttempts(userId);

    resetDoc.isUsed = true;
    resetDoc.usedAt = new Date();
    resetDoc.usedIp = meta?.ipAddress;
    await resetDoc.save();

    // Revoke all existing sessions after password reset
    await this.logoutAllDevices(userId, user.tenantId, meta);

    await createAuditLog({
      clinicId: user.tenantId,
      branchId: user.branchId,
      actorId: userId,
      actorNameSnapshot: user.name,
      actorRoleSnapshot: user.role,
      module: 'auth',
      resourceType: 'User',
      resourceId: user._id,
      action: 'update',
      summary: `Password reset completed for ${user.email}`,
      severity: 'warning',
      isComplianceRelevant: true,
      requestContext: {
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent
      }
    });
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    currentSessionId?: string,
    meta?: RequestMeta
  ): Promise<void> {
    if (currentPassword === newPassword) {
      throw new BadRequestError('New password must be different from the current password');
    }

    const user = await UserModel.findOne({ _id: userId, archivedAt: null })
      .select('+passwordHash')
      .lean<LeanUserWithExtras>();

    if (!user || !user.isActive) {
      throw new NotFoundError('User');
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(newPassword, config.auth.bcryptSaltRounds);

    await UserModel.collection.updateOne(
      { _id: user._id },
      { $set: { passwordHash, passwordChangedAt: new Date() } }
    );

    // Revoke other active sessions while keeping current session alive if provided
    const otherSessionFilter: Record<string, unknown> = {
      userId: user._id,
      status: 'active',
      ...(currentSessionId && mongoose.Types.ObjectId.isValid(currentSessionId)
        ? { _id: { $ne: new mongoose.Types.ObjectId(currentSessionId) } }
        : {})
    };
    const otherSessions = await Session.find(otherSessionFilter).select('_id').lean();
    if (otherSessions.length > 0) {
      const otherIds = otherSessions.map((s) => s._id);
      await Promise.all([
        Session.updateMany(
          { _id: { $in: otherIds } },
          { $set: { status: 'revoked', revokedAt: new Date(), revokedReason: 'password_changed' } }
        ),
        RefreshToken.updateMany(
          { sessionId: { $in: otherIds }, isRevoked: false },
          { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'password_changed' } }
        ),
        ...otherIds.map((id) => blacklistSessionInRedis(String(id)))
      ]);
    }

    await createAuditLog({
      clinicId: user.tenantId,
      branchId: user.branchId,
      actorId: userId,
      actorNameSnapshot: user.name,
      actorRoleSnapshot: user.role,
      module: 'auth',
      resourceType: 'User',
      resourceId: user._id,
      action: 'update',
      summary: `Password changed by ${user.email}`,
      severity: 'info',
      isComplianceRelevant: true,
      requestContext: {
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent
      }
    });
  }

  async createEmailVerificationToken(
    userId: string,
    email: string,
    clinicId: string
  ): Promise<{ token: string }> {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const ttlSeconds = config.auth.emailVerifyTtlHours * 3600;
    const payload = {
      userId,
      email,
      clinicId,
      expiresAt: Date.now() + ttlSeconds * 1000
    };

    await cacheSet(`auth:email_verify:${tokenHash}`, payload, ttlSeconds);
    memoryEmailVerifyTokens.set(tokenHash, payload);

    return { token: rawToken };
  }

  async resendVerification(userId: string): Promise<{ verificationToken?: string }> {
    const user = await UserModel.findOne({ _id: userId, archivedAt: null }).lean<LeanUserWithExtras>();
    if (!user) throw new NotFoundError('User');
    if (user.emailVerified) {
      throw new BadRequestError('Email is already verified');
    }

    const { token } = await this.createEmailVerificationToken(userId, user.email, user.tenantId);
    return config.app.isProduction ? {} : { verificationToken: token };
  }

  async verifyEmail(token: string): Promise<{ verified: boolean; email: string }> {
    const tokenHash = hashToken(token);
    const redisData = await cacheGet<{
      userId: string;
      email: string;
      clinicId: string;
      expiresAt: number;
    }>(`auth:email_verify:${tokenHash}`);
    const memData = memoryEmailVerifyTokens.get(tokenHash);
    const data = redisData ?? memData;

    if (!data || data.expiresAt < Date.now()) {
      throw new BadRequestError('Email verification token is invalid or has expired');
    }

    await UserModel.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(data.userId) },
      { $set: { emailVerified: true, emailVerifiedAt: new Date() } }
    );

    await cacheDel(`auth:email_verify:${tokenHash}`);
    memoryEmailVerifyTokens.delete(tokenHash);

    await createAuditLog({
      clinicId: data.clinicId,
      actorId: data.userId,
      module: 'auth',
      resourceType: 'User',
      resourceId: data.userId,
      action: 'update',
      summary: `Email ${data.email} verified`
    });

    return { verified: true, email: data.email };
  }

  async getLoginHistory(userId: string, clinicId: string, pagination: PaginationParams) {
    const clinicObjectId = await resolveClinicObjectId(clinicId);
    const filter = {
      clinicId: clinicObjectId,
      userId: new mongoose.Types.ObjectId(userId)
    };

    const [items, total] = await Promise.all([
      LoginHistory.find(filter)
        .sort({ attemptedAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .select('-__v')
        .lean(),
      LoginHistory.countDocuments(filter)
    ]);

    return {
      items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total)
    };
  }

  async listSessions(userId: string, clinicId: string, currentSessionId?: string): Promise<any> {
    const clinicObjectId = await resolveClinicObjectId(clinicId);
    const sessions = await Session.find({
      clinicId: clinicObjectId,
      userId: new mongoose.Types.ObjectId(userId),
      status: 'active',
      expiresAt: { $gt: new Date() }
    })
      .sort({ lastActivityAt: -1 })
      .select('-sessionTokenHash -__v')
      .lean();

    return sessions.map((s) => ({
      ...s,
      isCurrent: currentSessionId ? String(s._id) === currentSessionId : false
    }));
  }

  async revokeSession(userId: string, clinicId: string, sessionId: string): Promise<void> {
    const clinicObjectId = await resolveClinicObjectId(clinicId);
    const session = await Session.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(sessionId),
        clinicId: clinicObjectId,
        userId: new mongoose.Types.ObjectId(userId),
        status: 'active'
      },
      {
        $set: {
          status: 'revoked',
          revokedAt: new Date(),
          revokedReason: 'user_revoked'
        }
      },
      { new: true }
    );

    if (!session) {
      throw new NotFoundError('Session');
    }

    await RefreshToken.updateMany(
      { sessionId: session._id, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'session_revoked' } }
    );

    await blacklistSessionInRedis(sessionId);
  }
}

export const authService = new AuthService();

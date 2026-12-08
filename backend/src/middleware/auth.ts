import { clinicIdFilter } from '../shared/tenantIds.js';
import {assertSubscriptionAccess} from '../modules/platform/subscriptions.js';
import {Session} from '../modules/auth/model.js';
import {Clinic,Branch} from '../modules/branches/model.js';
import {UserModel} from '../modules/users/model.js';
import {effectivePermissions} from '../modules/users/permissionPolicy.js';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { AuthenticatedActor, UserRole } from '@clinic-os/shared-types';
import { type Permission } from '@clinic-os/permissions';
import { config } from '../config/index.js';
import { cacheGet } from '../config/redis.js';
import { ErrorCode, UnauthorizedError } from '../shared/errors.js';
import { updateCorrelationContext } from '../shared/logger.js';
import { authorize } from './authorize.js';

export interface AccessTokenPayload {
  sub?: string;
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  clinicId: string;
  tenantId?: string;
  branchIds: string[];
  branchId?: string;
  permissions: string[];
  sessionId?: string;
  tokenType?: 'access';
}

export interface RefreshTokenPayload {
  sub?: string;
  userId: string;
  clinicId: string;
  branchIds?: string[];
  sessionId?: string;
  familyId?: string;
  tokenType?: 'refresh';
}

export interface AuthenticatedUser extends AuthenticatedActor {
  clinicId: string;
  branchIds: string[];
  sessionId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      clinicId?: string;
      branchIds?: string[];
      sessionId?: string;
      refreshToken?: string;
      csrfToken?: (overwrite?: boolean, validateOnReuse?: boolean) => string;
    }
  }
}

function extractAccessToken(req: Request): string | undefined {
  const header = req.header('authorization');
  if (header?.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookieToken = req.cookies?.accessToken as string | undefined;
  if (cookieToken && cookieToken.trim()) {
    return cookieToken.trim();
  }

  return undefined;
}

async function isSessionRevoked(sessionId?: string): Promise<boolean> {
  if (!sessionId) return false;
  const revoked = await cacheGet<boolean>(`auth:revoked_session:${sessionId}`);
  return revoked === true;
}

async function verifyAndAttachUser(req: Request, token: string): Promise<void> {
  let decoded: AccessTokenPayload;
  try {
    decoded = jwt.verify(token, config.auth.jwtAccessSecret) as AccessTokenPayload;
  } catch (err) {
    if (err instanceof Error && err.name === 'TokenExpiredError') {
      throw new UnauthorizedError('Authentication token has expired', ErrorCode.TOKEN_EXPIRED);
    }
    throw new UnauthorizedError('Invalid authentication token', ErrorCode.TOKEN_INVALID);
  }

  const userId = decoded.userId ?? decoded.sub;
  const clinicId = decoded.clinicId ?? decoded.tenantId;

  if (!userId || !decoded.role) {
    throw new UnauthorizedError('Malformed authentication token', ErrorCode.TOKEN_INVALID);
  }

  if (await isSessionRevoked(decoded.sessionId)) {
    throw new UnauthorizedError('Session has been revoked', ErrorCode.UNAUTHORIZED);
  }

  const branchIds = Array.isArray(decoded.branchIds) && decoded.branchIds.length > 0
    ? decoded.branchIds
    : decoded.branchId
      ? [decoded.branchId]
      : [];

  const primaryBranchId = decoded.branchId ?? branchIds[0];

  if(!clinicId)throw new UnauthorizedError('Missing clinic identity');
  const live=await UserModel.findOne({_id:userId,tenantId:clinicId,archivedAt:null,isActive:true}).select('role name email').lean();
  if(!live||live.role!==decoded.role)throw new UnauthorizedError('Account or role changed. Sign in again.');
  if(process.env.PLATFORM_ENABLED==='true'){
    const clinic=await Clinic.findOne({...clinicIdFilter(clinicId),archivedAt:null,isActive:true,status:{$in:['active','trial','onboarding']}}).select('_id').lean();
    if(!clinic)throw new UnauthorizedError('Clinic workspace is inactive or unavailable');
    await assertSubscriptionAccess(clinicId);
    if(!decoded.sessionId||!await Session.exists({_id:decoded.sessionId,userId,status:'active',expiresAt:{$gt:new Date()}}))throw new UnauthorizedError('Session is no longer active');
    const requestedClinic=req.header('x-clinic-id'),requestedTenant=req.header('x-tenant-id');
    if((requestedClinic&&requestedClinic!==clinicId&&requestedClinic!==String(clinic._id))||(requestedTenant&&requestedTenant!==clinicId&&requestedTenant!==String(clinic._id)))throw new UnauthorizedError('Cross-clinic access denied');
    const requestedBranch=req.header('x-branch-id');
    if(requestedBranch&&requestedBranch!==primaryBranchId){
      const clauses:Record<string,unknown>[]=[{branchId:requestedBranch}];if(/^[a-f0-9]{24}$/i.test(requestedBranch))clauses.push({_id:requestedBranch});
      const branch=await Branch.exists({clinicId:clinic._id,archivedAt:null,isActive:true,status:'active',$or:clauses});
      if(!branch|| (live.role!=='clinic_owner'&&!branchIds.includes(requestedBranch)))throw new UnauthorizedError('Cross-branch access denied');
    }
  }
  const permissions=await effectivePermissions(clinicId,live.role);

  const authenticatedUser: AuthenticatedUser = {
    userId,
    email: decoded.email,
    name: decoded.name,
    role: decoded.role,
    clinicId: clinicId ?? '',
    tenantId: clinicId,
    branchId: primaryBranchId,
    branchIds,
    permissions,
    sessionId: decoded.sessionId
  };

  req.user = authenticatedUser;
  req.actor = authenticatedUser;
  req.sessionId = decoded.sessionId;
  req.branchIds = branchIds;

  if (clinicId) {
    req.clinicId = clinicId;
    req.tenantId = clinicId;
  }
  if (primaryBranchId) {
    req.branchId = primaryBranchId;
  }

  updateCorrelationContext({
    userId,
    clinicId,
    branchId: primaryBranchId
  });
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      next(new UnauthorizedError('Bearer token or session cookie required'));
      return;
    }

    await verifyAndAttachUser(req, token);
    next();
  } catch (error) {
    next(error);
  }
}

export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      next();
      return;
    }

    await verifyAndAttachUser(req, token);
    next();
  } catch {
    // Optional auth ignores invalid/expired tokens and proceeds unauthenticated
    next();
  }
}

export function extractRefreshTokenFromRequest(req: Request): string | undefined {
  const cookieToken = req.cookies?.refreshToken as string | undefined;
  if (cookieToken && cookieToken.trim()) {
    return cookieToken.trim();
  }
  const bodyToken = (req.body as { refreshToken?: unknown } | undefined)?.refreshToken;
  if (typeof bodyToken === 'string' && bodyToken.trim()) {
    return bodyToken.trim();
  }
  return undefined;
}

export function verifyRefreshTokenMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = extractRefreshTokenFromRequest(req);
  if (!token) {
    next(new UnauthorizedError('Refresh token required'));
    return;
  }

  try {
    jwt.verify(token, config.auth.jwtRefreshSecret);
    req.refreshToken = token;
    next();
  } catch (err) {
    if (err instanceof Error && err.name === 'TokenExpiredError') {
      next(new UnauthorizedError('Refresh token has expired', ErrorCode.TOKEN_EXPIRED));
      return;
    }
    next(new UnauthorizedError('Invalid refresh token', ErrorCode.TOKEN_INVALID));
  }
}

// Re-export permission middleware for backward compatibility
export function requirePermission(...required: Permission[]) {
  return authorize(required, { mode: 'AND' });
}

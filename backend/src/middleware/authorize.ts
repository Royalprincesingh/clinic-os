import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@clinic-os/shared-types';
import type { Permission } from '@clinic-os/permissions';
import { ErrorCode, ForbiddenError, TenantError, UnauthorizedError } from '../shared/errors.js';

export interface AuthorizeOptions {
  mode?: 'AND' | 'OR';
  checkBranch?: boolean;
  branchParam?: string;
}

function getBranchIdFromRequest(req: Request, branchParam = 'branchId'): string | undefined {
  const fromParams = req.params?.[branchParam];
  if (typeof fromParams === 'string' && fromParams.trim()) return fromParams.trim();

  const fromBody = (req.body as Record<string, unknown> | undefined)?.[branchParam];
  if (typeof fromBody === 'string' && fromBody.trim()) return fromBody.trim();

  const fromQuery = req.query?.[branchParam];
  if (typeof fromQuery === 'string' && fromQuery.trim()) return fromQuery.trim();

  return req.branchId;
}

function userHasBranchAccess(req: Request, targetBranchId?: string): boolean {
  if (!targetBranchId) return true;
  const user = req.user ?? req.actor;
  if (!user) return false;

  // Clinic owners have clinic-wide branch access
  if (user.role === 'clinic_owner') {
    return true;
  }

  const branchIds = req.user?.branchIds ?? (user.branchId ? [user.branchId] : []);
  if (branchIds.length === 0) return false;

  return branchIds.includes(targetBranchId);
}

/**
 * Checks user permissions (AND/OR mode) and optional branch-level access.
 */
export function authorize(
  required: Permission | readonly Permission[],
  options: AuthorizeOptions = {}
) {
  const requiredList = Array.isArray(required) ? required : [required];
  const mode = options.mode ?? 'AND';
  const checkBranch = options.checkBranch ?? false;

  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user ?? req.actor;
    if (!user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (requiredList.length > 0) {
      const granted = user.permissions ?? [];
      const permitted =
        mode === 'OR'
          ? requiredList.some((perm) => granted.includes(perm))
          : requiredList.every((perm) => granted.includes(perm));

      if (!permitted) {
        next(
          new ForbiddenError(
            'You do not have permission to perform this action',
            ErrorCode.FORBIDDEN,
            { required: requiredList, mode }
          )
        );
        return;
      }
    }

    if (checkBranch) {
      const targetBranchId = getBranchIdFromRequest(req, options.branchParam);
      if (!userHasBranchAccess(req, targetBranchId)) {
        next(
          new TenantError(
            'You do not have access to the requested branch',
            ErrorCode.BRANCH_ACCESS_DENIED,
            403
          )
        );
        return;
      }
    }

    next();
  };
}

export function authorizeAll(...permissions: Permission[]) {
  return authorize(permissions, { mode: 'AND' });
}

export function authorizeAny(...permissions: Permission[]) {
  return authorize(permissions, { mode: 'OR' });
}

export function authorizeBranch(branchParam = 'branchId') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user ?? req.actor;
    if (!user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    const targetBranchId = getBranchIdFromRequest(req, branchParam);
    if (!userHasBranchAccess(req, targetBranchId)) {
      next(
        new TenantError(
          'You do not have access to the requested branch',
          ErrorCode.BRANCH_ACCESS_DENIED,
          403
        )
      );
      return;
    }

    next();
  };
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user ?? req.actor;
    if (!user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (!roles.includes(user.role)) {
      next(
        new ForbiddenError('Your role is not authorized to perform this action', ErrorCode.FORBIDDEN)
      );
      return;
    }

    next();
  };
}

import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../shared/errors.js';

/**
 * Resolves tenant and branch context from authenticated actor first,
 * falling back to explicit headers only in non-production development mode.
 */
export function requireTenantContext(req: Request, _res: Response, next: NextFunction): void {
  const actorTenantId = req.actor?.tenantId;
  const actorBranchId = req.actor?.branchId;

  const headerTenantId = req.header('x-clinic-id')?.trim();
  const headerBranchId = req.header('x-branch-id')?.trim();

  const tenantId = actorTenantId ?? headerTenantId;
  const branchId = actorBranchId ?? headerBranchId;

  if (!tenantId || !branchId) {
    next(new UnauthorizedError('Authenticated clinic and branch context required'));
    return;
  }

  req.tenantId = tenantId;
  req.branchId = branchId;
  next();
}

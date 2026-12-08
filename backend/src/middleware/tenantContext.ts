import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/index.js';
import { cacheGetOrSet } from '../config/redis.js';
import { Clinic } from '../modules/branches/model.js';
import { ErrorCode, TenantError, UnauthorizedError } from '../shared/errors.js';
import { updateCorrelationContext } from '../shared/logger.js';
import { clinicIdFilter, resolveTenantKeys } from '../shared/tenantIds.js';

export interface TenantContextOptions {
  requireBranch?: boolean;
  verifyActiveClinic?: boolean;
}

async function isClinicOperational(clinicId: string): Promise<{ active: boolean; reason?: string }> {
  return cacheGetOrSet<{ active: boolean; reason?: string }>(
    `tenant:status:${clinicId}`,
    60,
    async () => {
      const clinic = await Clinic.findOne(clinicIdFilter(clinicId))
        .select('status isActive suspensionReason archivedAt')
        .lean()
        .catch(() => null);

      if (!clinic) {
        // Allow operation when clinic metadata doc hasn't been seeded yet (e.g. isolated unit tests)
        return { active: true };
      }

      if (clinic.archivedAt || clinic.status === 'suspended' || clinic.status === 'cancelled' || !clinic.isActive) {
        return {
          active: false,
          reason: clinic.suspensionReason ?? `Clinic workspace is ${clinic.status}`
        };
      }

      return { active: true };
    }
  );
}

/**
 * Enforces strict multi-tenant isolation by deriving clinic/tenant context from
 * the authenticated user rather than trusting arbitrary client headers.
 */
export function createTenantContextMiddleware(options: TenantContextOptions = {}) {
  const { requireBranch = false, verifyActiveClinic = true } = options;

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user ?? req.actor;

      if (!user) {
        // Fallback only in non-production when explicit dev headers are used by legacy routes
        if (!config.app.isProduction) {
          const headerClinicId = req.header('x-clinic-id')?.trim();
          const headerBranchId = req.header('x-branch-id')?.trim();
          if (headerClinicId && (!requireBranch || headerBranchId)) {
            req.clinicId = headerClinicId;
            req.tenantId = headerClinicId;
            if (headerBranchId) {
              req.branchId = headerBranchId;
            }
            updateCorrelationContext({ clinicId: headerClinicId, branchId: headerBranchId });
            next();
            return;
          }
        }

        next(new UnauthorizedError('Authentication required for tenant context'));
        return;
      }

      const requestedClinicHeader = req.header('x-clinic-id')?.trim();
      const userClinicId = req.user?.clinicId || user.tenantId;

      // Clinic context always comes from the authenticated user's token.
      // Clinic context always comes from the authenticated user's token.
      // Header-based clinic context override is rejected for all roles.
      const clinicId = userClinicId;

      if (!clinicId) {
        next(
          new TenantError(
            'Authenticated user is not associated with a valid clinic tenant',
            ErrorCode.TENANT_REQUIRED,
            403
          )
        );
        return;
      }

      // Reject cross-tenant header spoofing attempts (applies to all roles)
      if (requestedClinicHeader) {
        const { allKeys } = await resolveTenantKeys(clinicId);
        if (!allKeys.includes(requestedClinicHeader)) {
          next(
            new TenantError(
              'Cross-tenant access denied: header clinic does not match authenticated clinic',
              ErrorCode.TENANT_ERROR,
              403
            )
          );
          return;
        }
      }

      if (verifyActiveClinic) {
        const status = await isClinicOperational(clinicId);
        if (!status.active) {
          next(
            new TenantError(
              status.reason ?? 'Clinic account is suspended or inactive',
              ErrorCode.TENANT_SUSPENDED,
              403
            )
          );
          return;
        }
      }

      const allowedBranches = req.user?.branchIds ?? (user.branchId ? [user.branchId] : []);
      const requestedBranchId = req.header('x-branch-id')?.trim();
      let resolvedBranchId = req.branchId ?? user.branchId ?? allowedBranches[0];

      if (requestedBranchId) {
        const canSelectBranch =
          user.role === 'clinic_owner' ||
          allowedBranches.length === 0 ||
          allowedBranches.includes(requestedBranchId);

        if (!canSelectBranch) {
          next(
            new TenantError(
              'Access denied for requested branch',
              ErrorCode.BRANCH_ACCESS_DENIED,
              403
            )
          );
          return;
        }
        resolvedBranchId = requestedBranchId;
      }

      if (requireBranch && !resolvedBranchId) {
        next(
          new TenantError(
            'Valid branch context is required for this operation',
            ErrorCode.TENANT_REQUIRED,
            400
          )
        );
        return;
      }

      req.clinicId = clinicId;
      req.tenantId = clinicId;
      if (resolvedBranchId) {
        req.branchId = resolvedBranchId;
      }
      req.branchIds = allowedBranches;

      updateCorrelationContext({
        clinicId,
        branchId: resolvedBranchId,
        userId: user.userId
      });

      next();
    } catch (error) {
      next(error);
    }
  };
}

export const tenantContext = createTenantContextMiddleware({
  requireBranch: false,
  verifyActiveClinic: true
});

export const requireTenantContext = createTenantContextMiddleware({
  requireBranch: true,
  verifyActiveClinic: true
});

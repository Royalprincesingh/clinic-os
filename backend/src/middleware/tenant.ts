import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { Clinic, Branch } from '../modules/branches/model.js';
import { UnauthorizedError, ForbiddenError } from '../shared/errors.js';

export async function requireTenantContext(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const actor = req.user ?? req.actor;
    const rawClinic = req.user?.clinicId ?? actor?.tenantId;
    const rawBranch = actor?.branchId ?? req.user?.branchIds?.[0];

    if (!actor || !rawClinic || !rawBranch) {
      next(new UnauthorizedError('Authenticated clinic and branch context required'));
      return;
    }

    let clinic = rawClinic;
    if (!Types.ObjectId.isValid(clinic)) {
      const clinicDoc = await Clinic.findOne({ tenantId: rawClinic, archivedAt: null }).select('_id').lean();
      if (!clinicDoc) {
        next(new UnauthorizedError('Authenticated clinic and branch context required'));
        return;
      }
      clinic = String(clinicDoc._id);
    }

    let branch = rawBranch;
    if (!Types.ObjectId.isValid(branch)) {
      const branchDoc = await Branch.findOne({
        tenantId: rawClinic,
        $or: [{ branchId: rawBranch }, { branchCode: rawBranch }],
        archivedAt: null
      }).select('_id').lean();
      if (!branchDoc) {
        next(new UnauthorizedError('Authenticated clinic and branch context required'));
        return;
      }
      branch = String(branchDoc._id);
    }

    const clinicHeader = req.header('x-clinic-id')?.trim();
    const branchHeader = req.header('x-branch-id')?.trim();
    if (
      (clinicHeader && clinicHeader !== clinic && clinicHeader !== rawClinic) ||
      (branchHeader && branchHeader !== branch && branchHeader !== rawBranch)
    ) {
      next(new ForbiddenError('Clinic or branch does not match authenticated account'));
      return;
    }

    req.clinicId = clinic;
    req.tenantId = clinic;
    req.branchId = branch;
    next();
  } catch (error) {
    next(error);
  }
}

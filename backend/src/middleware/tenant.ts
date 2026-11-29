import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { UnauthorizedError, ForbiddenError } from '../shared/errors.js';
export function requireTenantContext(req: Request,_res: Response,next: NextFunction): void {
 const actor=req.user??req.actor;
 const clinic=req.user?.clinicId??actor?.tenantId;
 const branch=actor?.branchId??req.user?.branchIds?.[0];
 if(!actor||!clinic||!branch||!Types.ObjectId.isValid(clinic)||!Types.ObjectId.isValid(branch)){next(new UnauthorizedError('Authenticated clinic and branch context required'));return;}
 const clinicHeader=req.header('x-clinic-id')?.trim(),branchHeader=req.header('x-branch-id')?.trim();
 if((clinicHeader&&clinicHeader!==clinic)||(branchHeader&&branchHeader!==branch)){next(new ForbiddenError('Clinic or branch does not match authenticated account'));return;}
 req.clinicId=clinic;req.tenantId=clinic;req.branchId=branch;next();
}

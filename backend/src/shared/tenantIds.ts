import crypto from 'node:crypto';
import { Types } from 'mongoose';
import { Branch, Clinic } from '../modules/branches/model.js';

export function toDeterministicObjectId(value: string): Types.ObjectId {
  if (Types.ObjectId.isValid(value)) {
    return new Types.ObjectId(value);
  }
  const hex = crypto.createHash('sha256').update(value).digest('hex').slice(0, 24);
  return new Types.ObjectId(hex);
}

/**
 * Matches a Clinic document by either its canonical `tenantId` or its `_id`.
 */
export function clinicIdFilter(clinicOrTenantId: string): Record<string, unknown> {
  if (Types.ObjectId.isValid(clinicOrTenantId)) {
    return {
      $or: [
        { tenantId: clinicOrTenantId },
        { _id: new Types.ObjectId(clinicOrTenantId) }
      ]
    };
  }
  return { tenantId: clinicOrTenantId };
}

/**
 * Resolves all known tenant identifiers (`_id` string + `tenantId`) for a clinic.
 */
export async function resolveTenantKeys(clinicOrTenantId: string): Promise<{
  clinicObjectId: Types.ObjectId | null;
  clinicIdStr: string;
  tenantId: string;
  allKeys: string[];
}> {
  const clinic = await Clinic.findOne(clinicIdFilter(clinicOrTenantId))
    .select('_id tenantId')
    .lean()
    .catch(() => null);

  const clinicIdStr = clinic?._id ? String(clinic._id) : clinicOrTenantId;
  const tenantId = clinic?.tenantId || clinicOrTenantId;
  const allKeys = Array.from(new Set([clinicOrTenantId, clinicIdStr, tenantId].filter(Boolean)));

  return {
    clinicObjectId: clinic?._id ? new Types.ObjectId(String(clinic._id)) : null,
    clinicIdStr,
    tenantId,
    allKeys
  };
}

export async function resolveClinicObjectId(clinicId: string | Types.ObjectId): Promise<Types.ObjectId> {
  if (clinicId instanceof Types.ObjectId) return clinicId;
  if (Types.ObjectId.isValid(clinicId)) {
    return new Types.ObjectId(clinicId);
  }
  const clinic = await Clinic.findOne({ tenantId: clinicId }).select('_id').lean().catch(() => null);
  return clinic?._id ? new Types.ObjectId(String(clinic._id)) : toDeterministicObjectId(clinicId);
}

export async function resolveBranchObjectId(
  branchId: string | Types.ObjectId,
  clinicOrTenantId?: string
): Promise<Types.ObjectId> {
  if (branchId instanceof Types.ObjectId) return branchId;
  if (Types.ObjectId.isValid(branchId)) {
    return new Types.ObjectId(branchId);
  }
  const branchQuery: Record<string, unknown> = {
    $or: [{ branchId }, { branchCode: branchId }]
  };
  if (clinicOrTenantId) {
    const keys = await resolveTenantKeys(clinicOrTenantId);
    branchQuery.tenantId = keys.allKeys.length > 1 ? { $in: keys.allKeys } : clinicOrTenantId;
  }
  const branch = await Branch.findOne(branchQuery).select('_id').lean().catch(() => null);
  return branch?._id ? new Types.ObjectId(String(branch._id)) : toDeterministicObjectId(branchId);
}

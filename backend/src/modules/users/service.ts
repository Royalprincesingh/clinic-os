import bcrypt from 'bcryptjs';
import {withCapacity} from '../platform/entitlements.js';
import mongoose, { Types } from 'mongoose';
import type { UserRole } from '@clinic-os/shared-types';
import { getPermissionsForRole } from '@clinic-os/permissions';
import { config } from '../../config/index.js';
import { cacheSet } from '../../config/redis.js';
import { createAuditLog, diffAuditFields, type AuditLogInput } from '../../shared/audit.js';
import {
  BadRequestError,
  ConflictError,
  ErrorCode,
  ForbiddenError,
  NotFoundError
} from '../../shared/errors.js';
import { logger } from '../../shared/logger.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
// Import UserModel before auth/model.js so users/model.ts owns the active 'User' schema
import { UserModel } from './model.js';
import { RefreshToken, Session } from '../auth/model.js';
import { resolveTenantKeys } from '../../shared/tenantIds.js';
import type { CreateUserDto, UpdateUserDto, UserDocument } from './types.js';

export interface UserActorContext {
  userId?: string;
  role?: UserRole;
  name?: string;
  requestContext?: AuditLogInput['requestContext'];
}

export interface ListUsersFilters {
  branchId?: string;
  role?: UserRole;
  isActive?: boolean;
}

export interface CreateUserInput extends CreateUserDto {
  branchId?: string;
  branchIds?: string[];
  isActive?: boolean;
}

export interface UpdateUserInput extends UpdateUserDto {
  branchId?: string;
  branchIds?: string[];
}

export interface AssignRoleInput {
  role: UserRole;
  branchId?: string;
  branchIds?: string[];
}

interface UserExtraFields {
  branchIds?: string[];
  emailVerified?: boolean;
}

type SanitizedUser = Omit<UserDocument, 'passwordHash'> & {
  _id: Types.ObjectId | string;
  branchIds: string[];
  permissions: readonly string[];
  emailVerified: boolean;
};



function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeBranchAssignment(
  defaultBranchId: string,
  requestedBranchId?: string,
  requestedBranchIds?: string[]
): { primaryBranchId: string; branchIds: string[] } {
  const list = Array.isArray(requestedBranchIds) && requestedBranchIds.length > 0
    ? Array.from(new Set(requestedBranchIds.map((id) => id.trim()).filter(Boolean)))
    : requestedBranchId?.trim()
      ? [requestedBranchId.trim()]
      : [defaultBranchId || 'main'];

  const primaryBranchId = requestedBranchId?.trim() || list[0] || defaultBranchId || 'main';
  if (!list.includes(primaryBranchId)) {
    list.unshift(primaryBranchId);
  }

  return { primaryBranchId, branchIds: list };
}

function formatUserResponse(doc: UserDocument & { _id: Types.ObjectId | string } & UserExtraFields): SanitizedUser {
  const { passwordHash: _pw, ...rest } = doc as UserDocument & {
    _id: Types.ObjectId | string;
    passwordHash?: string;
  } & UserExtraFields;
  const branchIds =
    Array.isArray(doc.branchIds) && doc.branchIds.length > 0
      ? doc.branchIds
      : doc.branchId
        ? [doc.branchId]
        : [];

  return {
    ...rest,
    branchIds,
    permissions: getPermissionsForRole(doc.role),
    emailVerified: doc.emailVerified ?? false
  };
}

async function revokeAllUserSessions(userId: string): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return;
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const activeSessions = await Session.find({
    userId: userObjectId,
    status: 'active'
  })
    .select('_id')
    .lean()
    .catch(() => []);

  const now = new Date();
  await Promise.allSettled([
    Session.updateMany(
      { userId: userObjectId, status: 'active' },
      { $set: { status: 'revoked', revokedAt: now } }
    ),
    RefreshToken.updateMany(
      { userId: userObjectId, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: now, revokedReason: 'admin_revoked' } }
    ),
    ...activeSessions.map((session) =>
      cacheSet(`auth:revoked_session:${String(session._id)}`, true, 15 * 60)
    )
  ]);
}

function assertRoleAssignAllowed(targetRole: UserRole, actorRole?: UserRole): void {
  if (targetRole === 'clinic_owner' && actorRole && actorRole !== 'clinic_owner') {
    throw new ForbiddenError('Only a clinic owner can assign the clinic_owner role');
  }
}

async function resolveTenantTarget(clinicId: string): Promise<{
  primaryTenantId: string;
  match: string | { $in: string[] };
}> {
  const { tenantId, allKeys } = await resolveTenantKeys(clinicId);
  return {
    primaryTenantId: tenantId,
    match: allKeys.length > 1 ? { $in: allKeys } : clinicId
  };
}

export class UsersService {
  async list(
    clinicId: string,
    branchOrFilters: string | ListUsersFilters,
    pagination: PaginationParams
  ) {
    const filters: ListUsersFilters =
      typeof branchOrFilters === 'string'
        ? { branchId: branchOrFilters }
        : branchOrFilters;

    if (filters.role === 'clinic_owner' || (filters.role as string) === 'super_admin') {
      return {
        items: [],
        meta: buildPaginationMeta(pagination.page, pagination.limit, 0)
      };
    }

    const { match: tenantMatch } = await resolveTenantTarget(clinicId);

    const query: Record<string, unknown> = {
      tenantId: tenantMatch,
      archivedAt: null,
      role: filters.role ? filters.role : { $nin: ['clinic_owner', 'super_admin'] }
    };

    const andConditions: Record<string, unknown>[] = [];

    if (filters.branchId && filters.branchId !== 'all') {
      andConditions.push({
        $or: [{ branchId: filters.branchId }, { branchIds: filters.branchId }]
      });
    }

    if (typeof filters.isActive === 'boolean') {
      query.isActive = filters.isActive;
    }

    if (pagination.search) {
      const safePattern = escapeRegex(pagination.search);
      andConditions.push({
        $or: [
          { name: { $regex: safePattern, $options: 'i' } },
          { email: { $regex: safePattern, $options: 'i' } },
          { mobile: { $regex: safePattern, $options: 'i' } }
        ]
      });
    }

    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    const sortField = pagination.sortBy || 'createdAt';
    const sortDir = pagination.sortOrder === 'asc' ? 1 : -1;

    const [docs, total] = await Promise.all([
      UserModel.find(query)
        .sort({ [sortField]: sortDir })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .select('-passwordHash -__v')
        .lean<(UserDocument & { _id: Types.ObjectId } & UserExtraFields)[]>(),
      UserModel.countDocuments(query)
    ]);

    const items = docs.map((doc) => formatUserResponse(doc));
    return {
      items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total)
    };
  }

  async create(
    clinicId: string,
    defaultBranchId: string,
    input: CreateUserInput,
    actor?: string | UserActorContext
  ) {
    const actorCtx: UserActorContext =
      typeof actor === 'string' ? { userId: actor } : actor ?? {};

    assertRoleAssignAllowed(input.role, actorCtx.role);

    const normalizedEmail = input.email.trim().toLowerCase();
    if(process.env.PLATFORM_ENABLED==='true'&&normalizedEmail===process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase())throw new ConflictError('This email is reserved for platform administration');
    const existing = await UserModel.findOne({
      email: normalizedEmail,
      archivedAt: null
    })
      .select('_id tenantId')
      .lean();

    if (existing) {
      throw new ConflictError('A user with this email already exists', ErrorCode.CONFLICT);
    }

    const { primaryBranchId, branchIds } = normalizeBranchAssignment(
      defaultBranchId,
      input.branchId,
      input.branchIds
    );

    const { primaryTenantId } = await resolveTenantTarget(clinicId);
    const passwordHash = await bcrypt.hash(input.password, config.auth.bcryptSaltRounds);
    const createdDoc = await withCapacity(primaryTenantId,'staff',async session=>{const [doc]=await UserModel.create([{
      tenantId: primaryTenantId,
      branchId: primaryBranchId,
      name: input.name.trim(),
      email: normalizedEmail,
      mobile: input.mobile.trim(),
      role: input.role,
      passwordHash,
      isActive: input.isActive ?? true,
      createdBy: actorCtx.userId
    }],{session});return doc!;});

    await UserModel.collection.updateOne(
      { _id: createdDoc._id },
      {
        $set: {
          branchIds,
          emailVerified: false,
          failedLoginAttempts: 0
        }
      }
    );

    const freshDoc = await UserModel.findById(createdDoc._id)
      .select('-passwordHash -__v')
      .lean<(UserDocument & { _id: Types.ObjectId } & UserExtraFields) | null>();

    const user = freshDoc
      ? formatUserResponse(freshDoc)
      : formatUserResponse({
          ...(createdDoc.toObject() as UserDocument & { _id: Types.ObjectId }),
          branchIds,
          emailVerified: false
        });

    await createAuditLog({
      clinicId,
      branchId: primaryBranchId,
      actorId: actorCtx.userId,
      actorNameSnapshot: actorCtx.name,
      actorRoleSnapshot: actorCtx.role,
      module: 'users',
      resourceType: 'User',
      resourceId: createdDoc._id,
      resourceIdentifier: normalizedEmail,
      action: 'create',
      summary: `Created user ${normalizedEmail} with role ${input.role}`,
      newSnapshot: {
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        branchId: primaryBranchId,
        branchIds,
        isActive: user.isActive
      },
      requestContext: actorCtx.requestContext
    });

    return user;
  }

  async getById(clinicId: string, id: string): Promise<SanitizedUser>;
  async getById(clinicId: string, branchId: string, id: string): Promise<SanitizedUser>;
  async getById(clinicId: string, idOrBranch: string, maybeId?: string): Promise<SanitizedUser> {
    const id = maybeId ?? idOrBranch;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('User');
    }

    const { match: tenantMatch } = await resolveTenantTarget(clinicId);
    const doc = await UserModel.findOne({
      _id: id,
      tenantId: tenantMatch,
      archivedAt: null
    })
      .select('-passwordHash -__v')
      .lean<(UserDocument & { _id: Types.ObjectId } & UserExtraFields) | null>();

    if (!doc) {
      throw new NotFoundError('User');
    }

    return formatUserResponse(doc);
  }

  async update(
    clinicId: string,
    id: string,
    input: UpdateUserInput,
    actor?: string | UserActorContext
  ): Promise<SanitizedUser>;
  async update(
    clinicId: string,
    branchId: string,
    id: string,
    input: UpdateUserInput,
    actor?: string | UserActorContext
  ): Promise<SanitizedUser>;
  async update(
    clinicId: string,
    idOrBranch: string,
    idOrInput: string | UpdateUserInput,
    inputOrActor?: UpdateUserInput | string | UserActorContext,
    maybeActor?: string | UserActorContext
  ): Promise<SanitizedUser> {
    let id: string;
    let input: UpdateUserInput;
    let actorRaw: string | UserActorContext | undefined;

    if (typeof idOrInput === 'string') {
      id = idOrInput;
      input = inputOrActor as UpdateUserInput;
      actorRaw = maybeActor;
    } else {
      id = idOrBranch;
      input = idOrInput;
      actorRaw = inputOrActor as string | UserActorContext | undefined;
    }

    const actorCtx: UserActorContext =
      typeof actorRaw === 'string' ? { userId: actorRaw } : actorRaw ?? {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('User');
    }

    const { match: tenantMatch } = await resolveTenantTarget(clinicId);
    const existing = await UserModel.findOne({
      _id: id,
      tenantId: tenantMatch,
      archivedAt: null
    })
      .select('-passwordHash -__v')
      .lean<(UserDocument & { _id: Types.ObjectId } & UserExtraFields) | null>();

    if (!existing) {
      throw new NotFoundError('User');
    }

    if (input.role !== undefined && input.role !== existing.role) {
      assertRoleAssignAllowed(input.role, actorCtx.role);
      if (existing.role === 'clinic_owner' && actorCtx.role !== 'clinic_owner') {
        throw new ForbiddenError('Cannot change the role of a clinic owner');
      }
      if (actorCtx.userId === id) {
        throw new BadRequestError('You cannot change your own role');
      }
    }

    if(existing.role==='clinic_owner'&&(input.isActive===false||(input.role!==undefined&&input.role!=='clinic_owner')))throw new ForbiddenError('Admin accounts cannot be demoted or deactivated through this screen');
    if (input.isActive === false && actorCtx.userId === id) {
      throw new BadRequestError('You cannot deactivate your own account');
    }

    const setFields: Record<string, unknown> = {
      updatedBy: actorCtx.userId
    };

    if (input.name !== undefined) setFields.name = input.name.trim();
    if (input.mobile !== undefined) setFields.mobile = input.mobile.trim();
    if (input.role !== undefined) setFields.role = input.role;
    if (input.isActive !== undefined) setFields.isActive = input.isActive;

    let updatedBranchIds: string[] | undefined;
    if (input.branchId !== undefined || input.branchIds !== undefined) {
      const normalized = normalizeBranchAssignment(
        existing.branchId || 'main',
        input.branchId,
        input.branchIds
      );
      setFields.branchId = normalized.primaryBranchId;
      updatedBranchIds = normalized.branchIds;
    }

    const updated = await UserModel.findOneAndUpdate(
      { _id: id, tenantId: tenantMatch, archivedAt: null },
      { $set: setFields },
      { new: true, runValidators: true }
    )
      .select('-passwordHash -__v')
      .lean<(UserDocument & { _id: Types.ObjectId } & UserExtraFields) | null>();

    if (!updated) {
      throw new NotFoundError('User');
    }

    if (updatedBranchIds) {
      await UserModel.collection.updateOne(
        { _id: new mongoose.Types.ObjectId(id) },
        { $set: { branchIds: updatedBranchIds } }
      );
      updated.branchIds = updatedBranchIds;
    }

    if (input.isActive === false || (input.role !== undefined && input.role !== existing.role)) {
      await revokeAllUserSessions(id);
    }

    const changes = diffAuditFields(
      {
        name: existing.name,
        mobile: existing.mobile,
        role: existing.role,
        branchId: existing.branchId,
        branchIds: existing.branchIds,
        isActive: existing.isActive
      },
      {
        name: updated.name,
        mobile: updated.mobile,
        role: updated.role,
        branchId: updated.branchId,
        branchIds: updated.branchIds,
        isActive: updated.isActive
      }
    );

    await createAuditLog({
      clinicId,
      branchId: updated.branchId,
      actorId: actorCtx.userId,
      actorNameSnapshot: actorCtx.name,
      actorRoleSnapshot: actorCtx.role,
      module: 'users',
      resourceType: 'User',
      resourceId: id,
      resourceIdentifier: updated.email,
      action: input.role && input.role !== existing.role ? 'permission_change' : 'update',
      summary: `Updated user ${updated.email}`,
      changes,
      requestContext: actorCtx.requestContext
    });

    return formatUserResponse(updated);
  }

  async assignRole(
    clinicId: string,
    id: string,
    input: AssignRoleInput,
    actor?: UserActorContext
  ): Promise<SanitizedUser> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('User');
    }

    const { match: tenantMatch } = await resolveTenantTarget(clinicId);
    const existing = await UserModel.findOne({
      _id: id,
      tenantId: tenantMatch,
      archivedAt: null
    })
      .select('-passwordHash -__v')
      .lean<(UserDocument & { _id: Types.ObjectId } & UserExtraFields) | null>();

    if (!existing) {
      throw new NotFoundError('User');
    }

    if (actor?.userId === id && input.role !== existing.role) {
      throw new BadRequestError('You cannot modify your own role');
    }

    assertRoleAssignAllowed(input.role, actor?.role);

    if (
      existing.role === 'clinic_owner' &&
      input.role !== 'clinic_owner' &&
      actor?.role !== 'clinic_owner'
    ) {
      throw new ForbiddenError('Cannot demote a clinic owner');
    }

    if(existing.role==='clinic_owner'&&input.role!=='clinic_owner')throw new ForbiddenError('Cannot demote an Admin account');
    const setFields: Record<string, unknown> = {
      role: input.role,
      updatedBy: actor?.userId
    };

    let updatedBranchIds: string[] | undefined;
    if (input.branchId !== undefined || input.branchIds !== undefined) {
      const normalized = normalizeBranchAssignment(
        existing.branchId || 'main',
        input.branchId,
        input.branchIds
      );
      setFields.branchId = normalized.primaryBranchId;
      updatedBranchIds = normalized.branchIds;
    }

    const updated = await UserModel.findOneAndUpdate(
      { _id: id, tenantId: tenantMatch, archivedAt: null },
      { $set: setFields },
      { new: true, runValidators: true }
    )
      .select('-passwordHash -__v')
      .lean<(UserDocument & { _id: Types.ObjectId } & UserExtraFields) | null>();

    if (!updated) {
      throw new NotFoundError('User');
    }

    if (updatedBranchIds) {
      await UserModel.collection.updateOne(
        { _id: new mongoose.Types.ObjectId(id) },
        { $set: { branchIds: updatedBranchIds } }
      );
      updated.branchIds = updatedBranchIds;
    }

    await revokeAllUserSessions(id);

    await createAuditLog({
      clinicId,
      branchId: updated.branchId,
      actorId: actor?.userId,
      actorNameSnapshot: actor?.name,
      actorRoleSnapshot: actor?.role,
      module: 'users',
      resourceType: 'User',
      resourceId: id,
      resourceIdentifier: updated.email,
      action: 'permission_change',
      summary: `Assigned role ${input.role} to ${updated.email}`,
      changes: diffAuditFields(
        { role: existing.role, branchId: existing.branchId, branchIds: existing.branchIds },
        { role: updated.role, branchId: updated.branchId, branchIds: updated.branchIds }
      ),
      severity: 'warning',
      isComplianceRelevant: true,
      requestContext: actor?.requestContext
    });

    return formatUserResponse(updated);
  }

  async activate(clinicId: string, id: string, actor?: UserActorContext): Promise<SanitizedUser> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('User');
    }

    const { match: tenantMatch } = await resolveTenantTarget(clinicId);
    const updated = await UserModel.findOneAndUpdate(
      { _id: id, tenantId: tenantMatch, archivedAt: null },
      { $set: { isActive: true, updatedBy: actor?.userId } },
      { new: true }
    )
      .select('-passwordHash -__v')
      .lean<(UserDocument & { _id: Types.ObjectId } & UserExtraFields) | null>();

    if (!updated) {
      throw new NotFoundError('User');
    }

    await UserModel.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $set: { failedLoginAttempts: 0, lockedUntil: null } }
    );

    await createAuditLog({
      clinicId,
      branchId: updated.branchId,
      actorId: actor?.userId,
      actorNameSnapshot: actor?.name,
      actorRoleSnapshot: actor?.role,
      module: 'users',
      resourceType: 'User',
      resourceId: id,
      resourceIdentifier: updated.email,
      action: 'status_change',
      summary: `Activated user ${updated.email}`,
      changes: [{ field: 'isActive', oldValue: false, newValue: true }],
      requestContext: actor?.requestContext
    });

    return formatUserResponse(updated);
  }

  async deactivate(clinicId: string, id: string, actor?: UserActorContext): Promise<SanitizedUser> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('User');
    }

    if (actor?.userId === id) {
      throw new BadRequestError('You cannot deactivate your own account');
    }

    const { match: tenantMatch } = await resolveTenantTarget(clinicId);
    const existing = await UserModel.findOne({
      _id: id,
      tenantId: tenantMatch,
      archivedAt: null
    })
      .select('role email branchId')
      .lean();

    if (!existing) {
      throw new NotFoundError('User');
    }

    if (existing.role === 'clinic_owner') {
      throw new ForbiddenError('Cannot deactivate an Admin account');
    }

    const updated = await UserModel.findOneAndUpdate(
      { _id: id, tenantId: tenantMatch, archivedAt: null },
      { $set: { isActive: false, updatedBy: actor?.userId } },
      { new: true }
    )
      .select('-passwordHash -__v')
      .lean<(UserDocument & { _id: Types.ObjectId } & UserExtraFields) | null>();

    if (!updated) {
      throw new NotFoundError('User');
    }

    await revokeAllUserSessions(id);

    await createAuditLog({
      clinicId,
      branchId: updated.branchId,
      actorId: actor?.userId,
      actorNameSnapshot: actor?.name,
      actorRoleSnapshot: actor?.role,
      module: 'users',
      resourceType: 'User',
      resourceId: id,
      resourceIdentifier: updated.email,
      action: 'status_change',
      summary: `Deactivated user ${updated.email} and revoked active sessions`,
      changes: [{ field: 'isActive', oldValue: true, newValue: false }],
      severity: 'warning',
      requestContext: actor?.requestContext
    });

    return formatUserResponse(updated);
  }

  async remove(clinicId: string, id: string, actor?: UserActorContext): Promise<{ id: string; archivedAt: Date }> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new NotFoundError('User');
    }

    if (actor?.userId === id) {
      throw new BadRequestError('You cannot delete your own account');
    }

    const { match: tenantMatch } = await resolveTenantTarget(clinicId);
    const existing = await UserModel.findOne({
      _id: id,
      tenantId: tenantMatch,
      archivedAt: null
    })
      .select('role email branchId')
      .lean();

    if (!existing) {
      throw new NotFoundError('User');
    }

    if (existing.role === 'clinic_owner') {
      throw new ForbiddenError('Cannot delete a clinic owner account');
    }

    const archivedAt = new Date();
    await UserModel.updateOne(
      { _id: id, tenantId: tenantMatch, archivedAt: null },
      {
        $set: {
          archivedAt,
          isActive: false,
          updatedBy: actor?.userId
        }
      }
    );

    await revokeAllUserSessions(id);

    try {
      await createAuditLog({
        clinicId,
        branchId: existing.branchId,
        actorId: actor?.userId,
        actorNameSnapshot: actor?.name,
        actorRoleSnapshot: actor?.role,
        module: 'users',
        resourceType: 'User',
        resourceId: id,
        resourceIdentifier: existing.email,
        action: 'delete',
        summary: `Archived/deleted user ${existing.email}`,
        severity: 'warning',
        isComplianceRelevant: true,
        requestContext: actor?.requestContext
      });
    } catch (error) {
      logger.warn({ err: error, userId: id }, 'Failed to write user delete audit log');
    }

    return { id, archivedAt };
  }
}

export const usersService = new UsersService();

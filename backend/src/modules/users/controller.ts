import type { Request, Response } from 'express';
import type { UserRole } from '@clinic-os/shared-types';
import { parsePagination } from '../../shared/pagination.js';
import { created, paginated, success } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  usersService,
  type AssignRoleInput,
  type CreateUserInput,
  type UpdateUserInput,
  type UserActorContext
} from './service.js';

function getActorContext(req: Request): UserActorContext {
  const user = req.user ?? req.actor;
  return {
    userId: user?.userId,
    role: user?.role,
    name: user?.name,
    requestContext: {
      requestId: req.requestId,
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
      httpMethod: req.method,
      endpoint: req.originalUrl
    }
  };
}

export const listUsersController = asyncHandler(async (req: Request, res: Response) => {
  const clinicId = req.clinicId ?? req.tenantId!;
  const query = req.query as Record<string, unknown>;
  const pagination = parsePagination(query);

  const isActiveRaw = query.isActive;
  const isActive =
    typeof isActiveRaw === 'boolean'
      ? isActiveRaw
      : isActiveRaw === 'true'
        ? true
        : isActiveRaw === 'false'
          ? false
          : undefined;

  const result = await usersService.list(
    clinicId,
    {
      branchId: typeof query.branchId === 'string' ? query.branchId : undefined,
      role: typeof query.role === 'string' ? (query.role as UserRole) : undefined,
      isActive
    },
    pagination
  );

  paginated(res, result.items, result.meta, 'Users retrieved');
});

export const createUserController = asyncHandler(async (req: Request, res: Response) => {
  const clinicId = req.clinicId ?? req.tenantId!;
  const defaultBranchId = req.branchId ?? req.user?.branchId ?? 'main';

  const user = await usersService.create(
    clinicId,
    defaultBranchId,
    req.body as CreateUserInput,
    getActorContext(req)
  );

  created(res, user, 'User created');
});

export const getUserController = asyncHandler(async (req: Request, res: Response) => {
  const clinicId = req.clinicId ?? req.tenantId!;
  const user = await usersService.getById(clinicId, req.params.id!);
  success(res, user, 'User retrieved');
});

export const updateUserController = asyncHandler(async (req: Request, res: Response) => {
  const clinicId = req.clinicId ?? req.tenantId!;
  const user = await usersService.update(
    clinicId,
    req.params.id!,
    req.body as UpdateUserInput,
    getActorContext(req)
  );
  success(res, user, 'User updated');
});

export const assignUserRoleController = asyncHandler(async (req: Request, res: Response) => {
  const clinicId = req.clinicId ?? req.tenantId!;
  const user = await usersService.assignRole(
    clinicId,
    req.params.id!,
    req.body as AssignRoleInput,
    getActorContext(req)
  );
  success(res, user, 'User role updated');
});

export const activateUserController = asyncHandler(async (req: Request, res: Response) => {
  const clinicId = req.clinicId ?? req.tenantId!;
  const user = await usersService.activate(clinicId, req.params.id!, getActorContext(req));
  success(res, user, 'User activated');
});

export const deactivateUserController = asyncHandler(async (req: Request, res: Response) => {
  const clinicId = req.clinicId ?? req.tenantId!;
  const user = await usersService.deactivate(clinicId, req.params.id!, getActorContext(req));
  success(res, user, 'User deactivated');
});

export const deleteUserController = asyncHandler(async (req: Request, res: Response) => {
  const clinicId = req.clinicId ?? req.tenantId!;
  const result = await usersService.remove(clinicId, req.params.id!, getActorContext(req));
  success(res, result, 'User deleted');
});

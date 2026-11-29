import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { branchesService } from './service.js';
import type { CreateBranchDto, UpdateBranchDto } from './types.js';

export const listBranchesController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await branchesService.list(req.tenantId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const createBranchController = asyncHandler(async (req: Request, res: Response) => {
  const branch = await branchesService.create(
    req.tenantId!,
    req.branchId!,
    req.body as CreateBranchDto,
    req.actor?.userId
  );
  sendCreated(res, branch, 'Branch created');
});

export const updateBranchController = asyncHandler(async (req: Request, res: Response) => {
  const branch = await branchesService.update(
    req.tenantId!,
    req.params.id!,
    req.body as UpdateBranchDto,
    req.actor?.userId
  );
  sendSuccess(res, branch, { message: 'Branch updated' });
});

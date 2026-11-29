import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { inventoryService } from './service.js';
import type { CreateInventoryItemDto, UpdateInventoryItemDto } from './types.js';

export const listInventoryController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await inventoryService.list(req.tenantId!, req.branchId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const createInventoryController = asyncHandler(async (req: Request, res: Response) => {
  const item = await inventoryService.create(
    req.tenantId!,
    req.branchId!,
    req.body as CreateInventoryItemDto,
    req.actor?.userId
  );
  sendCreated(res, item, 'Inventory item created');
});

export const updateInventoryController = asyncHandler(async (req: Request, res: Response) => {
  const item = await inventoryService.update(
    req.tenantId!,
    req.branchId!,
    req.params.id!,
    req.body as UpdateInventoryItemDto,
    req.actor?.userId
  );
  sendSuccess(res, item, { message: 'Inventory item updated' });
});

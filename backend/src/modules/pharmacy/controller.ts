import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { pharmacyService } from './service.js';
import type { CreatePharmacySaleDto } from './types.js';

export const listPharmacySalesController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await pharmacyService.list(req.tenantId!, req.branchId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const createPharmacySaleController = asyncHandler(async (req: Request, res: Response) => {
  const sale = await pharmacyService.createSale(
    req.tenantId!,
    req.branchId!,
    req.body as CreatePharmacySaleDto,
    req.actor?.userId
  );
  sendCreated(res, sale, 'Pharmacy sale recorded');
});

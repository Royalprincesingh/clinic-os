import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { servicesCatalogService } from './service.js';
import type { CreateServiceDto, UpdateServiceDto } from './types.js';

export const listServicesController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await servicesCatalogService.list(req.tenantId!, req.branchId!, pagination,typeof req.query.category==='string'?req.query.category:undefined);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const createServiceController = asyncHandler(async (req: Request, res: Response) => {
  const service = await servicesCatalogService.create(
    req.tenantId!,
    req.branchId!,
    req.body as CreateServiceDto,
    req.actor?.userId
  );
  sendCreated(res, service, 'Service created');
});

export const updateServiceController = asyncHandler(async (req: Request, res: Response) => {
  const service = await servicesCatalogService.update(
    req.tenantId!,
    req.branchId!,
    req.params.id!,
    req.body as UpdateServiceDto,
    req.actor?.userId
  );
  sendSuccess(res, service, { message: 'Service updated' });
});

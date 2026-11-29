import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { auditLogsService } from './service.js';

export const listAuditLogsController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await auditLogsService.list(req.tenantId!, req.branchId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

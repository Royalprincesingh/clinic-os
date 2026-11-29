import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { dashboardService } from './service.js';

export const getDashboardOverviewController = asyncHandler(async (req: Request, res: Response) => {
  const summary = await dashboardService.getOverview(req.tenantId!, req.branchId!);
  sendSuccess(res, summary);
});

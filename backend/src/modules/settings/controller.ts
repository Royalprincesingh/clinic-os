import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { settingsService } from './service.js';
import type { UpdateSettingsDto } from './types.js';

export const getSettingsController = asyncHandler(async (req: Request, res: Response) => {
  const settings = await settingsService.get(req.tenantId!, req.branchId!);
  sendSuccess(res, settings);
});

export const updateSettingsController = asyncHandler(async (req: Request, res: Response) => {
  const settings = await settingsService.update(
    req.tenantId!,
    req.branchId!,
    req.body as UpdateSettingsDto,
    req.actor?.userId
  );
  sendSuccess(res, settings, { message: 'Settings updated' });
});

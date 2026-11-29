import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { doctorsService } from './service.js';
import type { CreateDoctorDto, UpdateDoctorDto } from './types.js';

export const listDoctorsController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await doctorsService.list(req.tenantId!, req.branchId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const getDoctorController = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorsService.getById(req.tenantId!, req.params.id!);
  sendSuccess(res, doctor);
});

export const createDoctorController = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorsService.create(
    req.tenantId!,
    req.branchId!,
    req.body as CreateDoctorDto,
    req.actor?.userId
  );
  sendCreated(res, doctor, 'Doctor registered');
});

export const updateDoctorController = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorsService.update(
    req.tenantId!,
    req.branchId!,
    req.params.id!,
    req.body as UpdateDoctorDto,
    req.actor?.userId
  );
  sendSuccess(res, doctor, { message: 'Doctor updated' });
});

export const getDoctorSlotsController = asyncHandler(async (req: Request, res: Response) => {
  const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);
  const slots = await doctorsService.getAvailableSlots(
    req.tenantId!,
    req.branchId!,
    req.params.id!,
    date
  );
  sendSuccess(res, slots);
});

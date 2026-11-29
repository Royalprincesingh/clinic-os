import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { patientsService } from './service.js';
import type { CheckDuplicatesDto, CreatePatientDto, PatientFilterQuery, UpdatePatientDto } from './types.js';

export const listPatientsController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const filters: PatientFilterQuery = {
    gender: req.query.gender as string | undefined,
    bloodGroup: req.query.bloodGroup as string | undefined,
    status: req.query.status as string | undefined,
    startDate: req.query.startDate as string | undefined,
    endDate: req.query.endDate as string | undefined,
    branchId: req.query.branchId as string | undefined
  };

  const result = await patientsService.list(req.tenantId!, req.branchId!, pagination, filters);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const createPatientController = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientsService.create(
    req.tenantId!,
    req.branchId!,
    req.body as CreatePatientDto,
    req.actor?.userId
  );
  sendCreated(res, patient, 'Patient registered successfully');
});

export const getPatientController = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientsService.getById(req.tenantId!, req.branchId!, req.params.id!);
  sendSuccess(res, patient);
});

export const updatePatientController = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientsService.update(
    req.tenantId!,
    req.branchId!,
    req.params.id!,
    req.body as UpdatePatientDto,
    req.actor?.userId
  );
  sendSuccess(res, patient, { message: 'Patient updated successfully' });
});

export const checkDuplicatesController = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientsService.checkDuplicates(req.tenantId!, req.body as CheckDuplicatesDto);
  sendSuccess(res, result);
});

export const getPatientStatsController = asyncHandler(async (req: Request, res: Response) => {
  const stats = await patientsService.getStats(req.tenantId!, req.branchId!);
  sendSuccess(res, stats);
});

export const archivePatientController = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientsService.archive(req.tenantId!, req.branchId!, req.params.id!, req.actor?.userId);
  sendSuccess(res, result, { message: 'Patient archived' });
});

export const exportPatientsController = asyncHandler(async (req: Request, res: Response) => {
  const records = await patientsService.export(req.tenantId!, req.branchId!);
  sendSuccess(res, records);
});

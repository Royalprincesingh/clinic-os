import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { reportsService } from './service.js';
import type { GenerateReportDto } from './types.js';

export const getBusinessOverviewReportController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const report = await reportsService.getBusinessOverview(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, report);
});

export const getPatientReportController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const report = await reportsService.getPatientReport(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, report);
});

export const getDoctorReportController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const report = await reportsService.getDoctorReport(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, report);
});

export const getBillingReportController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const report = await reportsService.getBillingReport(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, report);
});

export const getPharmacyReportController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const report = await reportsService.getPharmacyReport(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, report);
});

export const getAppointmentReportController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const report = await reportsService.getAppointmentReport(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, report);
});

export const getInventoryReportController = asyncHandler(async (req: Request, res: Response) => {
  const report = await reportsService.getInventoryReport(
    req.tenantId!,
    req.query.branchId as string | undefined
  );
  sendSuccess(res, report);
});

export const getHrPayrollReportController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const report = await reportsService.getHrPayrollReport(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, report);
});

export const getFinancialReportController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const report = await reportsService.getFinancialReport(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, report);
});

export const getGstReportController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const report = await reportsService.getGstReport(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, report);
});

export const listReportsController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await reportsService.list(req.tenantId!, req.branchId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const generateReportController = asyncHandler(async (req: Request, res: Response) => {
  const report = await reportsService.generate(
    req.tenantId!,
    req.branchId!,
    req.body as GenerateReportDto,
    req.actor?.userId
  );
  sendCreated(res, report, 'Report generated');
});

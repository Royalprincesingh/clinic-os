import type { Request, Response } from 'express';
import dayjs from 'dayjs';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { billingService } from './service.js';

export const calculateInvoiceController = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.calculateInvoice(req.tenantId!, req.branchId!, req.body);
  sendSuccess(res, result, 'Invoice calculated');
});

export const createDraftInvoiceController = asyncHandler(async (req: Request, res: Response) => {
  const invoice = await billingService.createDraftInvoice(req.tenantId!, req.branchId!, req.body, req.actor?.userId);
  sendCreated(res, invoice, 'Draft invoice created');
});

export const finalizeInvoiceController = asyncHandler(async (req: Request, res: Response) => {
  const invoice = await billingService.finalizeInvoice(req.tenantId!, req.branchId!, req.params.id!, req.actor?.userId);
  sendSuccess(res, invoice, 'Invoice finalized');
});

export const cancelInvoiceController = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body;
  const invoice = await billingService.cancelInvoice(req.tenantId!, req.branchId!, req.params.id!, reason, req.actor?.userId);
  sendSuccess(res, invoice, 'Invoice cancelled');
});

export const listInvoicesController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const filters = {
    status: req.query.status as string,
    paymentStatus: req.query.paymentStatus as string,
    invoiceType: req.query.invoiceType as string,
    doctorId: req.query.doctorId as string,
    patientId: req.query.patientId as string,
    startDate: req.query.startDate as string,
    endDate: req.query.endDate as string,
    minAmount: req.query.minAmount as string,
    maxAmount: req.query.maxAmount as string,
    refundable: req.query.refundable === 'true'
  };
  const result = await billingService.listInvoices(req.tenantId!, req.branchId!, pagination, filters);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const getInvoiceController = asyncHandler(async (req: Request, res: Response) => {
  const invoice = await billingService.getInvoice(req.tenantId!, req.branchId!, req.params.id!);
  sendSuccess(res, invoice);
});

export const getInvoiceHistoryController = asyncHandler(async (req: Request, res: Response) => {
  await billingService.getInvoice(req.tenantId!,req.branchId!,req.params.id!);
  const history = await billingService.getInvoiceHistory(req.tenantId!, req.params.id!);
  sendSuccess(res, history);
});

export const getDashboardStatsController = asyncHandler(async (req: Request, res: Response) => {
  const dateFrom = req.query.dateFrom ? new Date(req.query.dateFrom as string) : dayjs().startOf('day').toDate();
  const dateTo = req.query.dateTo ? new Date(req.query.dateTo as string) : dayjs().endOf('day').toDate();
  const stats = await billingService.getDashboardStats(req.tenantId!, req.branchId!, dateFrom, dateTo);
  sendSuccess(res, stats);
});

export const getPendingDuesController = asyncHandler(async (req: Request, res: Response) => {
  const branchId = req.branchId;
  const result = await billingService.getPendingDues(req.tenantId!, branchId);
  sendSuccess(res, result);
});

import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { paymentsService } from './service.js';

export const listPaymentsController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await paymentsService.list(req.tenantId!, req.branchId!, pagination,typeof req.query.method==='string'?req.query.method:undefined);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const recordPaymentController = asyncHandler(async (req: Request, res: Response) => {
  const payment = await paymentsService.recordPayment(
    req.tenantId!, req.branchId!, req.body, req.actor?.userId
  );
  sendCreated(res, payment, 'Payment recorded');
});

export const recordSplitPaymentController = asyncHandler(async (req: Request, res: Response) => {
  const payment = await paymentsService.recordSplitPayment(
    req.tenantId!, req.branchId!, req.body, req.actor?.userId
  );
  sendCreated(res, payment, 'Split payment recorded');
});

export const collectPendingDueController = asyncHandler(async (req: Request, res: Response) => {
  const payment = await paymentsService.collectPendingDue(
    req.tenantId!, req.branchId!, req.body, req.actor?.userId
  );
  sendCreated(res, payment, 'Pending due collected');
});

export const receiveAdvanceController = asyncHandler(async (req: Request, res: Response) => {
  const advance = await paymentsService.receiveAdvance(
    req.tenantId!, req.branchId!, req.body, req.actor?.userId
  );
  sendCreated(res, advance, 'Advance received');
});

export const applyAdvanceController = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentsService.applyAdvance(
    req.tenantId!, req.branchId!, req.body, req.actor?.userId
  );
  sendSuccess(res, result, 'Advance applied');
});

export const getAdvanceBalanceController = asyncHandler(async (req: Request, res: Response) => {
  const balance = await paymentsService.getAdvanceBalance(req.tenantId!, req.query.patientId as string, req.branchId!);
  sendSuccess(res, balance);
});

export const requestRefundController = asyncHandler(async (req: Request, res: Response) => {
  const refund = await paymentsService.requestRefund(
    req.tenantId!, req.branchId!, req.body, req.actor?.userId
  );
  sendCreated(res, refund, 'Refund requested');
});

export const approveRefundController = asyncHandler(async (req: Request, res: Response) => {
  const refund = await paymentsService.approveRefund(req.tenantId!, req.params.id!, req.actor?.userId!);
  sendSuccess(res, refund, 'Refund approved');
});

export const processRefundController = asyncHandler(async (req: Request, res: Response) => {
  const refund = await paymentsService.processRefund(req.tenantId!, req.params.id!, req.actor?.userId!);
  sendSuccess(res, refund, 'Refund processed');
});

export const listRefundsController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await paymentsService.listRefunds(req.tenantId!, req.branchId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const createCreditNoteController = asyncHandler(async (req: Request, res: Response) => {
  const creditNote = await paymentsService.createCreditNote(
    req.tenantId!, req.branchId!, req.body, req.actor?.userId
  );
  sendCreated(res, creditNote, 'Credit note created');
});

export const listCreditNotesController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await paymentsService.listCreditNotes(req.tenantId!, req.branchId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

// Cash Management Controllers
export const openCashSessionController = asyncHandler(async (req: Request, res: Response) => {
  const session = await paymentsService.openCashSession(req.tenantId!, req.branchId!, req.body, req.actor?.userId);
  sendCreated(res, session, 'Cash session opened');
});

export const recordCashMovementController = asyncHandler(async (req: Request, res: Response) => {
  const movement = await paymentsService.recordCashMovement(req.tenantId!, req.branchId!, req.body, req.actor?.userId);
  sendCreated(res, movement, 'Cash movement recorded');
});

export const closeCashSessionController = asyncHandler(async (req: Request, res: Response) => {
  const { actualClosingCashPaise } = req.body;
  const session = await paymentsService.closeCashSession(req.tenantId!, req.branchId!, req.params.id!, actualClosingCashPaise, req.actor?.userId);
  sendSuccess(res, session, 'Cash session closed');
});

export const getCashSessionSummaryController = asyncHandler(async (req: Request, res: Response) => {
  const sessions = await paymentsService.getCashSessionSummary(req.tenantId!, req.branchId!, req.query.cashSessionId as string | undefined);
  sendSuccess(res, sessions);
});

export const createCashClosingController = asyncHandler(async (req: Request, res: Response) => {
  const closing = await paymentsService.createCashClosing(req.tenantId!, req.branchId!, req.body, req.actor?.userId);
  sendCreated(res, closing, 'Cash closing created');
});

export const listCashClosingsController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await paymentsService.listCashClosings(req.tenantId!, req.branchId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const approveCashVarianceController = asyncHandler(async (req: Request, res: Response) => {
  const closing = await paymentsService.approveCashVariance(req.tenantId!, req.branchId!, req.params.id!, req.actor?.userId);
  sendSuccess(res, closing, 'Cash variance approved');
});

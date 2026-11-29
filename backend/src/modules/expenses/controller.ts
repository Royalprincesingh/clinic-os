import type { Request, Response } from 'express';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { expensesService } from './service.js';
import type {
  CreateExpenseDto,
  UpdateExpenseDto,
  CreateExpenseCategoryDto
} from './types.js';

export const listExpensesController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const filters = {
    branchId: req.query.branchId as string | undefined,
    categoryId: req.query.categoryId as string | undefined,
    status: req.query.status as string | undefined,
    paymentMethod: req.query.paymentMethod as string | undefined,
    fromDate: req.query.fromDate ? new Date(req.query.fromDate as string) : undefined,
    toDate: req.query.toDate ? new Date(req.query.toDate as string) : undefined,
    search: req.query.search as string | undefined
  };

  const result = await expensesService.listExpenses(req.tenantId!, filters, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const getExpenseController = asyncHandler(async (req: Request, res: Response) => {
  const expense = await expensesService.getExpenseById(req.tenantId!, req.params.id!);
  if (!expense) {
    res.status(404).json({ success: false, error: 'Expense not found' });
    return;
  }
  sendSuccess(res, expense);
});

export const createExpenseController = asyncHandler(async (req: Request, res: Response) => {
  const expense = await expensesService.createExpense(
    req.tenantId!,
    req.branchId!,
    req.body as CreateExpenseDto,
    req.actor?.userId
  );
  sendCreated(res, expense, 'Expense recorded successfully.');
});

export const updateExpenseController = asyncHandler(async (req: Request, res: Response) => {
  const expense = await expensesService.updateExpense(
    req.tenantId!,
    req.params.id!,
    req.body as UpdateExpenseDto,
    req.actor?.userId
  );
  sendSuccess(res, expense, 'Expense updated successfully.');
});

export const approveExpenseController = asyncHandler(async (req: Request, res: Response) => {
  const expense = await expensesService.approveExpense(
    req.tenantId!,
    req.params.id!,
    req.actor!.userId
  );
  sendSuccess(res, expense, 'Expense approved and posted to double-entry general ledger.');
});

export const rejectExpenseController = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body as { reason: string };
  const expense = await expensesService.rejectExpense(
    req.tenantId!,
    req.params.id!,
    reason,
    req.actor!.userId
  );
  sendSuccess(res, expense, 'Expense rejected.');
});

export const listCategoriesController = asyncHandler(async (req: Request, res: Response) => {
  const categories = await expensesService.listCategories(req.tenantId!);
  sendSuccess(res, categories);
});

export const createCategoryController = asyncHandler(async (req: Request, res: Response) => {
  const category = await expensesService.createCategory(
    req.tenantId!,
    req.body as CreateExpenseCategoryDto,
    req.actor?.userId
  );
  sendCreated(res, category, 'Expense category created.');
});

export const getExpenseStatsController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const stats = await expensesService.getExpenseStats(
    req.tenantId!,
    req.query.branchId as string | undefined,
    fromDate,
    toDate
  );
  sendSuccess(res, stats);
});

export const updateCategoryController = asyncHandler(async (req: Request, res: Response) => {
  const category = await expensesService.updateCategory(
    req.tenantId!,
    req.params.id!,
    req.body,
    req.actor?.userId
  );
  sendSuccess(res, category, 'Expense category updated.');
});

export const recordExpensePaymentController = asyncHandler(async (req: Request, res: Response) => {
  const expense = await expensesService.recordExpensePayment(
    req.tenantId!,
    req.params.id!,
    req.body,
    req.actor?.userId
  );
  sendSuccess(res, expense, 'Expense payment recorded.');
});

export const cancelExpenseController = asyncHandler(async (req: Request, res: Response) => {
  const reason = (req.body?.reason as string) || 'Cancelled by user';
  const expense = await expensesService.cancelExpense(
    req.tenantId!,
    req.params.id!,
    reason,
    req.actor?.userId
  );
  sendSuccess(res, expense, 'Expense cancelled.');
});

export const listRecurringRemindersController = asyncHandler(async (req: Request, res: Response) => {
  const reminders = await expensesService.listRecurringReminders(
    req.tenantId!,
    req.query.branchId as string | undefined
  );
  sendSuccess(res, reminders);
});

export const createRecurringReminderController = asyncHandler(async (req: Request, res: Response) => {
  const reminder = await expensesService.createRecurringReminder(
    req.tenantId!,
    req.branchId!,
    req.body,
    req.actor?.userId
  );
  sendCreated(res, reminder, 'Recurring reminder created.');
});

export const updateRecurringReminderController = asyncHandler(async (req: Request, res: Response) => {
  const reminder = await expensesService.updateRecurringReminder(
    req.tenantId!,
    req.params.id!,
    req.body,
    req.actor?.userId
  );
  sendSuccess(res, reminder, 'Recurring reminder updated.');
});

export const deleteRecurringReminderController = asyncHandler(async (req: Request, res: Response) => {
  const result = await expensesService.deleteRecurringReminder(req.tenantId!, req.params.id!);
  sendSuccess(res, result, 'Recurring reminder deleted.');
});

export const getDueRecurringRemindersController = asyncHandler(async (req: Request, res: Response) => {
  const due = await expensesService.getDueRecurringReminders(req.tenantId!);
  sendSuccess(res, due);
});

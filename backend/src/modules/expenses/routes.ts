import { ExpenseCategory } from './model.js';
import { expensesService } from './service.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../shared/response.js';
import { z } from 'zod';
import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import {
  listExpensesController,
  getExpenseController,
  createExpenseController,
  updateExpenseController,
  approveExpenseController,
  rejectExpenseController,
  listCategoriesController,
  createCategoryController,
  updateCategoryController,
  getExpenseStatsController,
  recordExpensePaymentController,
  cancelExpenseController,
  listRecurringRemindersController,
  createRecurringReminderController,
  updateRecurringReminderController,
  deleteRecurringReminderController,
  getDueRecurringRemindersController
} from './controller.js';
import {
  createExpenseSchema,
  updateExpenseSchema,
  rejectExpenseSchema,
  createExpenseCategorySchema
} from './validation.js';

const router = Router();
router.use(requireTenantContext);

// Expense categories
router.get(
  '/categories',
  authorize([PERMISSIONS.EXPENSES_READ]),
  listCategoriesController
);
router.post(
  '/categories',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  validate({ body: createExpenseCategorySchema }),
  createCategoryController
);
router.patch(
  '/categories/:id',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  validate({body:z.object({name:z.string().trim().min(2).max(120),isActive:z.boolean()})}),
  updateCategoryController
);

router.get('/categories/all',authorize([PERMISSIONS.EXPENSES_MANAGE]),asyncHandler(async(req,res)=>{
 await expensesService.seedCategories(req.tenantId!);
 const categories=await ExpenseCategory.find({clinicId:req.tenantId}).sort({name:1}).lean();
 sendSuccess(res,categories);
}));
// Recurring expense reminders
router.get(
  '/recurring/due',
  authorize([PERMISSIONS.EXPENSES_READ]),
  getDueRecurringRemindersController
);
router.get(
  '/recurring',
  authorize([PERMISSIONS.EXPENSES_READ]),
  listRecurringRemindersController
);
router.post(
  '/recurring',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  createRecurringReminderController
);
router.patch(
  '/recurring/:id',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  updateRecurringReminderController
);
router.delete(
  '/recurring/:id',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  deleteRecurringReminderController
);

// Summary stats
router.get(
  '/stats',
  authorize([PERMISSIONS.EXPENSES_READ]),
  getExpenseStatsController
);

// Expense CRUD & Approvals
router.get(
  '/',
  authorize([PERMISSIONS.EXPENSES_READ]),
  listExpensesController
);
router.post(
  '/',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  validate({ body: createExpenseSchema }),
  createExpenseController
);
router.get(
  '/:id',
  authorize([PERMISSIONS.EXPENSES_READ]),
  getExpenseController
);
router.put(
  '/:id',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  validate({ body: updateExpenseSchema }),
  updateExpenseController
);
router.patch(
  '/:id/approve',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  approveExpenseController
);
router.patch(
  '/:id/pay',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  recordExpensePaymentController
);
router.patch(
  '/:id/cancel',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  validate({body:rejectExpenseSchema}),
  cancelExpenseController
);
router.patch(
  '/:id/reject',
  authorize([PERMISSIONS.EXPENSES_MANAGE]),
  validate({ body: rejectExpenseSchema }),
  rejectExpenseController
);

router.post('/:id/pay',authorize([PERMISSIONS.EXPENSES_MANAGE]),validate({body:z.object({paymentReference:z.string().trim().max(120).optional()})}),asyncHandler(async(req,res)=>{
 const expense=await expensesService.markPaid(req.tenantId!,req.branchId!,req.params.id!,req.actor!.userId,req.body.paymentReference);
 sendSuccess(res,expense);
}));
export const expensesRoutes = router;

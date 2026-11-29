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
  authorize([PERMISSIONS.EXPENSES_READ, PERMISSIONS.FINANCE_READ]),
  listCategoriesController
);
router.post(
  '/categories',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  validate({ body: createExpenseCategorySchema }),
  createCategoryController
);
router.patch(
  '/categories/:id',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  updateCategoryController
);

// Recurring expense reminders
router.get(
  '/recurring/due',
  authorize([PERMISSIONS.EXPENSES_READ, PERMISSIONS.FINANCE_READ, PERMISSIONS.DASHBOARD_VIEW]),
  getDueRecurringRemindersController
);
router.get(
  '/recurring',
  authorize([PERMISSIONS.EXPENSES_READ, PERMISSIONS.FINANCE_READ]),
  listRecurringRemindersController
);
router.post(
  '/recurring',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  createRecurringReminderController
);
router.patch(
  '/recurring/:id',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  updateRecurringReminderController
);
router.delete(
  '/recurring/:id',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  deleteRecurringReminderController
);

// Summary stats
router.get(
  '/stats',
  authorize([PERMISSIONS.EXPENSES_READ, PERMISSIONS.FINANCE_READ, PERMISSIONS.DASHBOARD_VIEW]),
  getExpenseStatsController
);

// Expense CRUD & Approvals
router.get(
  '/',
  authorize([PERMISSIONS.EXPENSES_READ, PERMISSIONS.FINANCE_READ]),
  listExpensesController
);
router.post(
  '/',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  validate({ body: createExpenseSchema }),
  createExpenseController
);
router.get(
  '/:id',
  authorize([PERMISSIONS.EXPENSES_READ, PERMISSIONS.FINANCE_READ]),
  getExpenseController
);
router.put(
  '/:id',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  validate({ body: updateExpenseSchema }),
  updateExpenseController
);
router.patch(
  '/:id/approve',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  approveExpenseController
);
router.patch(
  '/:id/pay',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  recordExpensePaymentController
);
router.patch(
  '/:id/cancel',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  cancelExpenseController
);
router.patch(
  '/:id/reject',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  validate({ body: rejectExpenseSchema }),
  rejectExpenseController
);

router.post('/:id/pay',authorize([PERMISSIONS.EXPENSES_MANAGE,PERMISSIONS.FINANCE_MANAGE]),validate({body:z.object({paymentReference:z.string().trim().max(120).optional()})}),asyncHandler(async(req,res)=>{
 const expense=await expensesService.markPaid(req.tenantId!,req.branchId!,req.params.id!,req.actor!.userId,req.body.paymentReference);
 sendSuccess(res,expense);
}));
export const expensesRoutes = router;

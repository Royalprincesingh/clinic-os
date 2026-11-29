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
  getExpenseStatsController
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
  '/:id/reject',
  authorize([PERMISSIONS.EXPENSES_MANAGE, PERMISSIONS.FINANCE_MANAGE]),
  validate({ body: rejectExpenseSchema }),
  rejectExpenseController
);

export const expensesRoutes = router;

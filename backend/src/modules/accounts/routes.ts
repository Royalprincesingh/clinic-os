import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import {
  getChartOfAccountsController,
  seedDefaultAccountsController,
  createAccountController,
  updateAccountController,
  postJournalEntryController,
  reverseJournalEntryController,
  createVoucherController,
  listJournalEntriesController,
  getJournalEntryController,
  getAccountLedgerController,
  getTrialBalanceController,
  getProfitAndLossController,
  getBalanceSheetController,
  getCashbookController,
  getBankbookController,
  listPeriodsController,
  createPeriodController,
  closePeriodController,
  listReconciliationsController,
  createReconciliationController,
  updateReconciliationController,
  getFinanceDashboardStatsController,
  createAccountEntryController,
  listAccountEntriesController
} from './controller.js';
import {
  createAccountSchema,
  updateAccountSchema,
  postJournalEntrySchema,
  reverseJournalEntrySchema,
  createVoucherSchema,
  createPeriodSchema,
  createReconciliationSchema,
  updateReconciliationSchema,
  createAccountEntrySchema
} from './validation.js';

const router = Router();
router.use(requireTenantContext);

// 1. Finance Dashboard
router.get(
  '/finance-dashboard',
  authorize([PERMISSIONS.FINANCE_READ, PERMISSIONS.BILLING_READ, PERMISSIONS.DASHBOARD_VIEW]),
  getFinanceDashboardStatsController
);

// 2. Chart of Accounts
router.get('/chart', authorize([PERMISSIONS.FINANCE_READ, PERMISSIONS.BILLING_READ]), getChartOfAccountsController);
router.post('/seed', authorize([PERMISSIONS.FINANCE_MANAGE, PERMISSIONS.BILLING_WRITE]), seedDefaultAccountsController);
router.post('/', authorize([PERMISSIONS.FINANCE_MANAGE]), validate({ body: createAccountSchema }), createAccountController);
router.put('/:id', authorize([PERMISSIONS.FINANCE_MANAGE]), validate({ body: updateAccountSchema }), updateAccountController);

// 3. General Ledger & Financial Statements
router.get('/ledger/:id', authorize([PERMISSIONS.FINANCE_READ, PERMISSIONS.BILLING_READ]), getAccountLedgerController);
router.get('/trial-balance', authorize([PERMISSIONS.FINANCE_READ]), getTrialBalanceController);
router.get('/profit-loss', authorize([PERMISSIONS.FINANCE_READ]), getProfitAndLossController);
router.get('/balance-sheet', authorize([PERMISSIONS.FINANCE_READ]), getBalanceSheetController);
router.get('/cashbook', authorize([PERMISSIONS.FINANCE_READ, PERMISSIONS.BILLING_READ]), getCashbookController);
router.get('/bankbook', authorize([PERMISSIONS.FINANCE_READ, PERMISSIONS.BILLING_READ]), getBankbookController);

// 4. Journal Entries & Vouchers
router.get('/journal', authorize([PERMISSIONS.FINANCE_READ, PERMISSIONS.BILLING_READ]), listJournalEntriesController);
router.post('/journal', authorize([PERMISSIONS.FINANCE_MANAGE]), validate({ body: postJournalEntrySchema }), postJournalEntryController);
router.get('/journal/:id', authorize([PERMISSIONS.FINANCE_READ, PERMISSIONS.BILLING_READ]), getJournalEntryController);
router.post(
  '/journal/:id/reverse',
  authorize([PERMISSIONS.FINANCE_MANAGE]),
  validate({ body: reverseJournalEntrySchema }),
  reverseJournalEntryController
);
router.post('/voucher', authorize([PERMISSIONS.FINANCE_MANAGE]), validate({ body: createVoucherSchema }), createVoucherController);

// 5. Financial Periods
router.get('/periods', authorize([PERMISSIONS.FINANCE_READ]), listPeriodsController);
router.post('/periods', authorize([PERMISSIONS.FINANCE_MANAGE]), validate({ body: createPeriodSchema }), createPeriodController);
router.patch('/periods/:id/close', authorize([PERMISSIONS.FINANCE_MANAGE]), closePeriodController);

// 6. Bank Reconciliations
router.get('/reconciliations', authorize([PERMISSIONS.FINANCE_READ]), listReconciliationsController);
router.post(
  '/reconciliations',
  authorize([PERMISSIONS.FINANCE_MANAGE]),
  validate({ body: createReconciliationSchema }),
  createReconciliationController
);
router.patch(
  '/reconciliations/:id',
  authorize([PERMISSIONS.FINANCE_MANAGE]),
  validate({ body: updateReconciliationSchema }),
  updateReconciliationController
);

// Backward compatibility legacy routes
router.get('/legacy-entries', listAccountEntriesController);
router.post('/legacy-entries', validate({ body: createAccountEntrySchema }), createAccountEntryController);

export const accountsRoutes = router;

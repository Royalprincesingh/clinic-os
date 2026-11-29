import type { Request, Response } from 'express';
import dayjs from 'dayjs';
import { parsePagination } from '../../shared/pagination.js';
import { sendCreated, sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { accountsService } from './service.js';
import { Expense } from '../expenses/model.js';
import { Invoice } from '../billing/model.js';
import { Payment, Refund, PatientAdvance } from '../payments/model.js';
import { DoctorRevenue } from '../billing/model.js';
import { Account, JournalEntry } from './model.js';
import type {
  CreateAccountDto,
  UpdateAccountDto,
  PostJournalEntryDto,
  CreateVoucherDto,
  CreatePeriodDto,
  CreateReconciliationDto,
  UpdateReconciliationDto,
  CreateAccountEntryDto
} from './types.js';

// ============================================================================
// Chart of Accounts
// ============================================================================

export const getChartOfAccountsController = asyncHandler(async (req: Request, res: Response) => {
  const accounts = await accountsService.getChartOfAccounts(req.tenantId!);
  sendSuccess(res, accounts);
});

export const seedDefaultAccountsController = asyncHandler(async (req: Request, res: Response) => {
  const accounts = await accountsService.seedDefaultAccounts(req.tenantId!, req.actor?.userId);
  sendSuccess(res, accounts, 'Chart of accounts initialized with standard clinical accounts.');
});

export const createAccountController = asyncHandler(async (req: Request, res: Response) => {
  const account = await accountsService.createAccount(
    req.tenantId!,
    req.body as CreateAccountDto,
    req.actor?.userId
  );
  sendCreated(res, account, 'Account created successfully.');
});

export const updateAccountController = asyncHandler(async (req: Request, res: Response) => {
  const account = await accountsService.updateAccount(
    req.tenantId!,
    req.params.id!,
    req.body as UpdateAccountDto,
    req.actor?.userId
  );
  sendSuccess(res, account, 'Account updated successfully.');
});

// ============================================================================
// Journal Entries & Vouchers
// ============================================================================

export const postJournalEntryController = asyncHandler(async (req: Request, res: Response) => {
  const entry = await accountsService.postJournalEntry(
    req.tenantId!,
    req.branchId!,
    req.body as PostJournalEntryDto,
    req.actor?.userId
  );
  sendCreated(res, entry, 'Journal entry posted successfully.');
});

export const reverseJournalEntryController = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body as { reason: string };
  const result = await accountsService.reverseJournalEntry(
    req.tenantId!,
    req.params.id!,
    reason,
    req.actor?.userId
  );
  sendSuccess(res, result, 'Journal entry reversed successfully.');
});

export const createVoucherController = asyncHandler(async (req: Request, res: Response) => {
  const entry = await accountsService.createVoucher(
    req.tenantId!,
    req.branchId!,
    req.body as CreateVoucherDto,
    req.actor?.userId
  );
  sendCreated(res, entry, 'Voucher posted successfully.');
});

export const listJournalEntriesController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const filters = {
    branchId: req.query.branchId as string | undefined,
    voucherType: req.query.voucherType as string | undefined,
    sourceModule: req.query.sourceModule as string | undefined,
    periodCode: req.query.periodCode as string | undefined,
    fromDate: req.query.fromDate ? new Date(req.query.fromDate as string) : undefined,
    toDate: req.query.toDate ? new Date(req.query.toDate as string) : undefined,
    search: req.query.search as string | undefined
  };

  const result = await accountsService.listJournalEntries(req.tenantId!, filters, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const getJournalEntryController = asyncHandler(async (req: Request, res: Response) => {
  const entry = await accountsService.getJournalEntryById(req.tenantId!, req.params.id!);
  if (!entry) {
    res.status(404).json({ success: false, error: 'Journal entry not found' });
    return;
  }
  sendSuccess(res, entry);
});

// ============================================================================
// General Ledger & Financial Statements
// ============================================================================

export const getAccountLedgerController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const branchId = (req.query.branchId as string) || req.branchId;

  const ledger = await accountsService.getAccountLedger(
    req.tenantId!,
    req.params.id!,
    fromDate,
    toDate,
    branchId
  );
  sendSuccess(res, ledger);
});

export const getTrialBalanceController = asyncHandler(async (req: Request, res: Response) => {
  const asOfDate = req.query.asOfDate ? new Date(req.query.asOfDate as string) : undefined;
  const branchId = (req.query.branchId as string) || req.branchId;

  const tb = await accountsService.getTrialBalance(req.tenantId!, asOfDate, branchId);
  sendSuccess(res, tb);
});

export const getProfitAndLossController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate
    ? new Date(req.query.fromDate as string)
    : dayjs().startOf('month').toDate();
  const toDate = req.query.toDate
    ? new Date(req.query.toDate as string)
    : dayjs().endOf('month').toDate();
  const branchId = (req.query.branchId as string) || req.branchId;

  const pnl = await accountsService.getProfitAndLoss(req.tenantId!, fromDate, toDate, branchId);
  sendSuccess(res, pnl);
});

export const getBalanceSheetController = asyncHandler(async (req: Request, res: Response) => {
  const asOfDate = req.query.asOfDate ? new Date(req.query.asOfDate as string) : new Date();
  const branchId = (req.query.branchId as string) || req.branchId;

  const bs = await accountsService.getBalanceSheet(req.tenantId!, asOfDate, branchId);
  sendSuccess(res, bs);
});

export const getCashbookController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const branchId = (req.query.branchId as string) || req.branchId;

  const cashbook = await accountsService.getCashbook(req.tenantId!, branchId, fromDate, toDate);
  sendSuccess(res, cashbook);
});

export const getBankbookController = asyncHandler(async (req: Request, res: Response) => {
  const fromDate = req.query.fromDate ? new Date(req.query.fromDate as string) : undefined;
  const toDate = req.query.toDate ? new Date(req.query.toDate as string) : undefined;
  const bankAccountId = req.query.bankAccountId as string | undefined;
  const branchId = (req.query.branchId as string) || req.branchId;

  const bankbook = await accountsService.getBankbook(
    req.tenantId!,
    bankAccountId,
    branchId,
    fromDate,
    toDate
  );
  sendSuccess(res, bankbook);
});

// ============================================================================
// Periods & Reconciliations
// ============================================================================

export const listPeriodsController = asyncHandler(async (req: Request, res: Response) => {
  const periods = await accountsService.listPeriods(req.tenantId!);
  sendSuccess(res, periods);
});

export const createPeriodController = asyncHandler(async (req: Request, res: Response) => {
  const period = await accountsService.createPeriod(
    req.tenantId!,
    req.body as CreatePeriodDto,
    req.actor?.userId
  );
  sendCreated(res, period, 'Accounting period created.');
});

export const closePeriodController = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body as { status: 'soft_closed' | 'locked' };
  const period = await accountsService.closePeriod(
    req.tenantId!,
    req.params.id!,
    status || 'soft_closed',
    req.actor?.userId
  );
  sendSuccess(res, period, `Period updated to ${period.status}.`);
});

export const listReconciliationsController = asyncHandler(async (req: Request, res: Response) => {
  const recs = await accountsService.listReconciliations(req.tenantId!, req.branchId);
  sendSuccess(res, recs);
});

export const createReconciliationController = asyncHandler(async (req: Request, res: Response) => {
  const rec = await accountsService.createReconciliation(
    req.tenantId!,
    req.branchId!,
    req.body as CreateReconciliationDto,
    req.actor?.userId
  );
  sendCreated(res, rec, 'Bank reconciliation created.');
});

export const updateReconciliationController = asyncHandler(async (req: Request, res: Response) => {
  const rec = await accountsService.updateReconciliation(
    req.tenantId!,
    req.params.id!,
    req.body as UpdateReconciliationDto,
    req.actor?.userId
  );
  sendSuccess(res, rec, 'Reconciliation updated.');
});

// ============================================================================
// Section 4: Comprehensive Finance Dashboard Stats
// ============================================================================

export const getFinanceDashboardStatsController = asyncHandler(async (req: Request, res: Response) => {
  const clinicId = req.tenantId!;
  const branchId = req.query.branchId as string | undefined;

  // Resolve filter dates
  const range = (req.query.range as string) || 'this_month';
  const now = dayjs();
  let fromDate = now.startOf('month').toDate();
  let toDate = now.endOf('month').toDate();

  if (range === 'today') {
    fromDate = now.startOf('day').toDate();
    toDate = now.endOf('day').toDate();
  } else if (range === 'yesterday') {
    fromDate = now.subtract(1, 'day').startOf('day').toDate();
    toDate = now.subtract(1, 'day').endOf('day').toDate();
  } else if (range === 'this_week') {
    fromDate = now.startOf('week').toDate();
    toDate = now.endOf('week').toDate();
  } else if (range === 'last_month') {
    fromDate = now.subtract(1, 'month').startOf('month').toDate();
    toDate = now.subtract(1, 'month').endOf('month').toDate();
  } else if (range === 'this_fy') {
    const fyYear = now.month() >= 3 ? now.year() : now.year() - 1;
    fromDate = dayjs(`${fyYear}-04-01`).startOf('day').toDate();
    toDate = dayjs(`${fyYear + 1}-03-31`).endOf('day').toDate();
  } else if (range === 'custom' && req.query.fromDate && req.query.toDate) {
    fromDate = new Date(req.query.fromDate as string);
    toDate = new Date(req.query.toDate as string);
  }

  const todayStart = now.startOf('day').toDate();
  const todayEnd = now.endOf('day').toDate();

  const clinicFilter: Record<string, unknown> = { clinicId };
  if (branchId && branchId !== 'all') {
    clinicFilter.branchId = branchId;
  }

  // 1. Today's collections: Payments received today
  const todayPayments = await Payment.aggregate([
    {
      $match: {
        ...clinicFilter,
        paymentDate: { $gte: todayStart, $lte: todayEnd },
        status: { $in: ['captured', 'settled'] }
      }
    },
    { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } }
  ]);
  const todayCollectionsPaise = todayPayments[0]?.totalPaise || 0;

  // 2. Today's billed revenue: Invoices issued today
  const todayInvoices = await Invoice.aggregate([
    {
      $match: {
        ...clinicFilter,
        createdAt: { $gte: todayStart, $lte: todayEnd },
        status: { $nin: ['draft', 'cancelled'] }
      }
    },
    { $group: { _id: null, totalPaise: { $sum: '$grandTotalPaise' } } }
  ]);
  const todayBilledRevenuePaise = todayInvoices[0]?.totalPaise || 0;

  // 3. Today's expenses
  const todayExpenses = await Expense.aggregate([
    {
      $match: {
        ...clinicFilter,
        expenseDate: { $gte: todayStart, $lte: todayEnd },
        status: { $in: ['approved', 'paid'] }
      }
    },
    { $group: { _id: null, totalPaise: { $sum: '$totalAmountPaise' } } }
  ]);
  const todayExpensesPaise = todayExpenses[0]?.totalPaise || 0;

  // 4. Today's refunds
  const todayRefunds = await Refund.aggregate([
    {
      $match: {
        ...clinicFilter,
        createdAt: { $gte: todayStart, $lte: todayEnd },
        status: 'completed'
      }
    },
    { $group: { _id: null, totalPaise: { $sum: '$refundAmountPaise' } } }
  ]);
  const todayRefundsPaise = todayRefunds[0]?.totalPaise || 0;

  // 5. Outstanding patient dues
  const duesAgg = await Invoice.aggregate([
    {
      $match: {
        ...clinicFilter,
        status: { $in: ['finalized', 'partially_paid', 'unpaid', 'overdue'] }
      }
    },
    { $group: { _id: null, totalPaise: { $sum: '$outstandingAmountPaise' } } }
  ]);
  const outstandingPatientDuesPaise = duesAgg[0]?.totalPaise || 0;

  // 6. Current Cash & Bank Balances (from Accounts Ledger)
  const chart = await accountsService.getChartOfAccounts(clinicId);
  const cashAccounts = chart.filter(
    (a) => a.accountType === 'asset' && (a.subType === 'Cash' || ['1010', '1030'].includes(a.code))
  );
  const bankAccounts = chart.filter(
    (a) => a.accountType === 'asset' && (a.subType === 'Bank' || a.code === '1020')
  );

  const currentCashBalancePaise = cashAccounts.reduce((s, a) => s + (a.currentBalancePaise || 0), 0);
  const currentBankBalancePaise = bankAccounts.reduce((s, a) => s + (a.currentBalancePaise || 0), 0);

  // 7. Monthly Net Profit (or filter period PnL)
  const pnl = await accountsService.getProfitAndLoss(clinicId, fromDate, toDate, branchId);
  const monthlyNetProfitPaise = pnl.netProfitPaise;

  // 8. Additional metrics
  // Revenue breakdown by stream in period
  const streamInvoices = await Invoice.aggregate([
    {
      $match: {
        ...clinicFilter,
        createdAt: { $gte: fromDate, $lte: toDate },
        status: { $nin: ['draft', 'cancelled'] }
      }
    },
    {
      $group: {
        _id: '$invoiceType',
        totalPaise: { $sum: '$grandTotalPaise' }
      }
    }
  ]);

  let consultationRevenuePaise = 0;
  let procedureRevenuePaise = 0;
  let pharmacyRevenuePaise = 0;

  for (const s of streamInvoices) {
    if (s._id === 'consultation' || s._id === 'follow_up') {
      consultationRevenuePaise += s.totalPaise;
    } else if (s._id === 'procedure' || s._id === 'service') {
      procedureRevenuePaise += s.totalPaise;
    } else if (s._id === 'pharmacy') {
      pharmacyRevenuePaise += s.totalPaise;
    } else {
      consultationRevenuePaise += s.totalPaise;
    }
  }

  const costOfGoodsSoldPaise = pnl.cogs.totalPaise;
  const pharmacyGrossProfitPaise = Math.max(0, pharmacyRevenuePaise - costOfGoodsSoldPaise);

  // Salaries & Doctor Expenses from Chart of Accounts activity
  const doctorExpenseAcc = chart.find((a) => a.code === '6010');
  const salaryExpenseAcc = chart.find((a) => a.code === '6020');

  const docActivity = pnl.operatingExpenses.items.find((i) => i.code === '6010');
  const salActivity = pnl.operatingExpenses.items.find((i) => i.code === '6020');

  const doctorCompensationExpensePaise = docActivity?.amountPaise || 0;
  const employeeSalaryExpensePaise = salActivity?.amountPaise || 0;

  // Outstanding Payables (Suppliers, Doctor settlements, Salaries)
  const supplierPayableAcc = chart.find((a) => a.code === '2010');
  const salaryPayableAcc = chart.find((a) => a.code === '2020');
  const doctorPayableAcc = chart.find((a) => a.code === '2030');

  const supplierOutstandingPaise = supplierPayableAcc?.currentBalancePaise || 0;
  const pendingEmployeeSalaryPaise = salaryPayableAcc?.currentBalancePaise || 0;
  const pendingDoctorSettlementsPaise = doctorPayableAcc?.currentBalancePaise || 0;

  // Patient Advances
  const advanceAgg = await PatientAdvance.aggregate([
    {
      $match: {
        ...clinicFilter,
        status: { $in: ['active', 'partially_consumed'] }
      }
    },
    { $group: { _id: null, totalPaise: { $sum: '$unconsumedAmountPaise' } } }
  ]);
  const patientAdvancesPaise = advanceAgg[0]?.totalPaise || 0;

  // 9. Charts & Breakdowns
  // Expense category breakdown
  const categoryBreakdown = await Expense.aggregate([
    {
      $match: {
        ...clinicFilter,
        expenseDate: { $gte: fromDate, $lte: toDate },
        status: { $in: ['approved', 'paid'] }
      }
    },
    {
      $lookup: {
        from: 'expensecategories',
        localField: 'categoryId',
        foreignField: '_id',
        as: 'category'
      }
    },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: { $ifNull: ['$category.name', 'General'] },
        totalPaise: { $sum: '$totalAmountPaise' },
        count: { $sum: 1 }
      }
    },
    { $sort: { totalPaise: -1 } }
  ]);

  // Payment method breakdown
  const paymentMethodBreakdown = await Payment.aggregate([
    {
      $match: {
        ...clinicFilter,
        paymentDate: { $gte: fromDate, $lte: toDate },
        status: { $in: ['captured', 'settled'] }
      }
    },
    {
      $group: {
        _id: '$paymentMethod',
        totalPaise: { $sum: '$amountPaise' },
        count: { $sum: 1 }
      }
    },
    { $sort: { totalPaise: -1 } }
  ]);

  // Revenue vs Expense Trend (monthly or daily)
  const isSingleMonth = dayjs(toDate).diff(dayjs(fromDate), 'days') <= 31;
  const trendData = [];

  if (isSingleMonth) {
    // Daily buckets
    const daysCount = dayjs(toDate).diff(dayjs(fromDate), 'days') + 1;
    for (let i = 0; i < Math.min(daysCount, 31); i++) {
      const d = dayjs(fromDate).add(i, 'day');
      const start = d.startOf('day').toDate();
      const end = d.endOf('day').toDate();

      const [dayRev, dayExp] = await Promise.all([
        Invoice.aggregate([
          { $match: { ...clinicFilter, createdAt: { $gte: start, $lte: end }, status: { $nin: ['draft', 'cancelled'] } } },
          { $group: { _id: null, total: { $sum: '$grandTotalPaise' } } }
        ]),
        Expense.aggregate([
          { $match: { ...clinicFilter, expenseDate: { $gte: start, $lte: end }, status: { $in: ['approved', 'paid'] } } },
          { $group: { _id: null, total: { $sum: '$totalAmountPaise' } } }
        ])
      ]);

      const rev = dayRev[0]?.total || 0;
      const exp = dayExp[0]?.total || 0;
      trendData.push({
        label: d.format('DD MMM'),
        revenuePaise: rev,
        expensePaise: exp,
        profitPaise: rev - exp
      });
    }
  } else {
    // Monthly buckets (e.g. FY)
    for (let m = 0; m < 12; m++) {
      const d = dayjs(fromDate).add(m, 'month');
      if (d.isAfter(dayjs())) break;
      const start = d.startOf('month').toDate();
      const end = d.endOf('month').toDate();

      const [mRev, mExp] = await Promise.all([
        Invoice.aggregate([
          { $match: { ...clinicFilter, createdAt: { $gte: start, $lte: end }, status: { $nin: ['draft', 'cancelled'] } } },
          { $group: { _id: null, total: { $sum: '$grandTotalPaise' } } }
        ]),
        Expense.aggregate([
          { $match: { ...clinicFilter, expenseDate: { $gte: start, $lte: end }, status: { $in: ['approved', 'paid'] } } },
          { $group: { _id: null, total: { $sum: '$totalAmountPaise' } } }
        ])
      ]);

      const rev = mRev[0]?.total || 0;
      const exp = mExp[0]?.total || 0;
      trendData.push({
        label: d.format('MMM YYYY'),
        revenuePaise: rev,
        expensePaise: exp,
        profitPaise: rev - exp
      });
    }
  }

  // Recent transactions
  const recentTransactions = await JournalEntry.find({ ...clinicFilter, status: 'posted' })
    .sort({ entryDate: -1, createdAt: -1 })
    .limit(8)
    .lean();

  // Pending financial approvals (Expenses submitted, Refunds requested)
  const [pendingExpensesCount, pendingRefundsCount] = await Promise.all([
    Expense.countDocuments({ ...clinicFilter, status: 'submitted' }),
    Refund.countDocuments({ ...clinicFilter, status: 'requested' })
  ]);

  sendSuccess(res, {
    filterRange: range,
    fromDate: fromDate.toISOString(),
    toDate: toDate.toISOString(),
    // Primary metrics
    todayCollectionsPaise,
    todayBilledRevenuePaise,
    todayExpensesPaise,
    todayRefundsPaise,
    outstandingPatientDuesPaise,
    currentCashBalancePaise,
    currentBankBalancePaise,
    monthlyNetProfitPaise,
    // Additional metrics
    consultationRevenuePaise,
    procedureRevenuePaise,
    pharmacyRevenuePaise,
    costOfGoodsSoldPaise,
    pharmacyGrossProfitPaise,
    employeeSalaryExpensePaise,
    doctorCompensationExpensePaise,
    supplierOutstandingPaise,
    pendingEmployeeSalaryPaise,
    pendingDoctorSettlementsPaise,
    patientAdvancesPaise,
    // Sections & Breakdowns
    trendData,
    incomeSources: [
      { name: 'Consultation', amountPaise: consultationRevenuePaise },
      { name: 'Procedures', amountPaise: procedureRevenuePaise },
      { name: 'Pharmacy Sales', amountPaise: pharmacyRevenuePaise }
    ],
    expenseCategories: categoryBreakdown.map((c) => ({
      name: c._id,
      amountPaise: c.totalPaise,
      count: c.count
    })),
    paymentMethods: paymentMethodBreakdown.map((p) => ({
      method: p._id,
      amountPaise: p.totalPaise,
      count: p.count
    })),
    accountBalances: [
      ...cashAccounts.map((a) => ({ name: a.name, code: a.code, type: 'Cash', balancePaise: a.currentBalancePaise })),
      ...bankAccounts.map((a) => ({
        name: a.name,
        code: a.code,
        type: 'Bank',
        bankName: a.bankName,
        last4: a.bankAccountNumberLast4,
        balancePaise: a.currentBalancePaise
      }))
    ],
    recentTransactions,
    pendingApprovals: {
      expenses: pendingExpensesCount,
      refunds: pendingRefundsCount,
      total: pendingExpensesCount + pendingRefundsCount
    }
  });
});

// ============================================================================
// Backward Compatibility Stubs
// ============================================================================

export const listAccountEntriesController = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await accountsService.list(req.tenantId!, req.branchId!, pagination);
  sendSuccess(res, result.items, { meta: result.meta });
});

export const createAccountEntryController = asyncHandler(async (req: Request, res: Response) => {
  const entry = await accountsService.create(
    req.tenantId!,
    req.branchId!,
    req.body as CreateAccountEntryDto,
    req.actor?.userId
  );
  sendCreated(res, entry, 'Ledger entry posted');
});

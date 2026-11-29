import mongoose, { Types } from 'mongoose';
import dayjs from 'dayjs';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { generateReferenceId } from '../../utils/identifiers.js';
import {
  Expense,
  ExpenseCategory,
  RecurringExpenseReminder,
  type IExpense,
  type IExpenseCategory,
  type IRecurringExpenseReminder
} from './model.js';
import { accountsService } from '../accounts/service.js';
import { Account } from '../accounts/model.js';
import type {
  CreateExpenseDto,
  UpdateExpenseDto,
  CreateExpenseCategoryDto
} from './types.js';

export const STANDARD_EXPENSE_CATEGORIES = [
  { code: 'RENT', name: 'Clinic Rent', accountCode: '6030', monthlyBudgetPaise: 5000000 },
  { code: 'ELECTRICITY', name: 'Electricity', accountCode: '6040', monthlyBudgetPaise: 1500000 },
  { code: 'WATER', name: 'Water', accountCode: '6040', monthlyBudgetPaise: 300000 },
  { code: 'INTERNET', name: 'Internet', accountCode: '6070', monthlyBudgetPaise: 200000 },
  { code: 'SALARY', name: 'Employee Salary', accountCode: '6010', monthlyBudgetPaise: 10000000 },
  { code: 'DOCTOR_PAYMENT', name: 'Doctor Payment', accountCode: '6020', monthlyBudgetPaise: 8000000 },
  { code: 'CLEANING', name: 'Cleaning', accountCode: '6050', monthlyBudgetPaise: 500000 },
  { code: 'OFFICE_SUPPLIES', name: 'Office Supplies', accountCode: '6070', monthlyBudgetPaise: 500000 },
  { code: 'MEDICAL_SUPPLIES', name: 'Medical Supplies', accountCode: '5020', monthlyBudgetPaise: 2500000 },
  { code: 'MEDICINE_PURCHASE', name: 'Medicine Purchase Expense', accountCode: '5010', monthlyBudgetPaise: 5000000 },
  { code: 'TRANSPORTATION', name: 'Transportation', accountCode: '6080', monthlyBudgetPaise: 400000 },
  { code: 'MARKETING', name: 'Marketing', accountCode: '6060', monthlyBudgetPaise: 2000000 },
  { code: 'MAINTENANCE', name: 'Maintenance', accountCode: '6050', monthlyBudgetPaise: 1000000 },
  { code: 'SOFTWARE', name: 'Software Charges', accountCode: '6070', monthlyBudgetPaise: 300000 },
  { code: 'BANK_CHARGES', name: 'Bank Charges', accountCode: '6090', monthlyBudgetPaise: 100000 },
  { code: 'OTHER', name: 'Other Expenses', accountCode: '6100', monthlyBudgetPaise: 500000 }
];

export class ExpensesService {
  /**
   * Seed standard expense categories for a clinic if missing
   */
  async seedCategories(clinicId: string, actorId?: string) {
    const existing = await ExpenseCategory.find({ clinicId }).lean();
    const existingCodes = new Set(existing.map((c) => c.code));

    const chart = await accountsService.getChartOfAccounts(clinicId);
    const toInsert = STANDARD_EXPENSE_CATEGORIES
      .filter((cat) => !existingCodes.has(cat.code))
      .map((cat) => {
        const acc = chart.find((a) => a.code === cat.accountCode);
        return {
          clinicId: new Types.ObjectId(clinicId),
          code: cat.code,
          name: cat.name,
          ledgerAccountId: acc?._id,
          monthlyBudgetPaise: cat.monthlyBudgetPaise,
          isActive: true,
          createdBy: actorId ? new Types.ObjectId(actorId) : undefined
        };
      });

    if (toInsert.length > 0) {
      await ExpenseCategory.insertMany(toInsert);
    }

    return ExpenseCategory.find({ clinicId }).lean();
  }

  /**
   * List categories
   */
  async listCategories(clinicId: string) {
    let categories = await ExpenseCategory.find({ clinicId, isActive: true }).sort({ name: 1 }).lean();
    if (categories.length === 0) {
      await this.seedCategories(clinicId);
      categories = await ExpenseCategory.find({ clinicId, isActive: true }).sort({ name: 1 }).lean();
    }
    return categories;
  }

  /**
   * Create custom category
   */
  async createCategory(clinicId: string, input: CreateExpenseCategoryDto, actorId?: string) {
    const code = input.code.trim().toUpperCase();
    const existing = await ExpenseCategory.findOne({ clinicId, code }).lean();
    if (existing) {
      throw new Error(`Expense category ${code} already exists.`);
    }

    return ExpenseCategory.create({
      clinicId: new Types.ObjectId(clinicId),
      code,
      name: input.name.trim(),
      parentCategoryId: input.parentCategoryId ? new Types.ObjectId(input.parentCategoryId) : undefined,
      ledgerAccountId: input.ledgerAccountId ? new Types.ObjectId(input.ledgerAccountId) : undefined,
      description: input.description?.trim(),
      monthlyBudgetPaise: input.monthlyBudgetPaise || 0,
      isActive: true,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined
    });
  }

  /**
   * List expenses with filters and pagination
   */
  async listExpenses(
    clinicId: string,
    filters: {
      branchId?: string;
      categoryId?: string;
      status?: string;
      paymentMethod?: string;
      fromDate?: Date;
      toDate?: Date;
      search?: string;
    },
    pagination: PaginationParams
  ) {
    const query: Record<string, unknown> = { clinicId: new Types.ObjectId(clinicId) };

    if (filters.branchId && filters.branchId !== 'all') {
      query.branchId = new Types.ObjectId(filters.branchId);
    }
    if (filters.categoryId) {
      query.categoryId = new Types.ObjectId(filters.categoryId);
    }
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.paymentMethod) {
      query.paymentMethod = filters.paymentMethod;
    }
    if (filters.fromDate || filters.toDate) {
      query.expenseDate = {};
      if (filters.fromDate) (query.expenseDate as Record<string, unknown>).$gte = filters.fromDate;
      if (filters.toDate) (query.expenseDate as Record<string, unknown>).$lte = filters.toDate;
    }
    if (filters.search) {
      query.$text = { $search: filters.search };
    }

    const [items, total] = await Promise.all([
      Expense.find(query)
        .populate('categoryId', 'name code')
        .populate('approvedById', 'name email')
        .sort({ expenseDate: -1, createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Expense.countDocuments(query)
    ]);

    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  /**
   * Get single expense
   */
  async getExpenseById(clinicId: string, expenseId: string) {
    return Expense.findOne({ _id: expenseId, clinicId })
      .populate('categoryId', 'name code')
      .populate('approvedById', 'name email')
      .populate('journalEntryId')
      .lean();
  }

  /**
   * Create an Expense
   */
  async createExpense(
    clinicId: string,
    branchId: string,
    input: CreateExpenseDto,
    actorId?: string
  ): Promise<IExpense> {
    const categories = await this.listCategories(clinicId);

    // Resolve category
    let category = categories.find((c) => String(c._id) === input.categoryId);
    if (!category && input.category) {
      category = categories.find(
        (c) => c.code.toLowerCase() === input.category?.toLowerCase() || c.name.toLowerCase().includes(input.category!.toLowerCase())
      );
    }
    if (!category) {
      category = categories[0]!;
    }

    // Resolve amounts
    let amountPaise = input.amountPaise;
    if (!amountPaise && input.amount) {
      amountPaise = Math.round(Number(input.amount) * 100);
    }
    if (!amountPaise || amountPaise <= 0) {
      throw new Error('Expense amount must be greater than zero.');
    }

    const taxAmountPaise = Math.round(Number(input.taxAmountPaise) || 0);
    const totalAmountPaise = amountPaise + taxAmountPaise;

    const count = await Expense.countDocuments({ clinicId });
    const expenseNumber = `EXP-${dayjs().format('YYYYMM')}-${String(count + 1).padStart(4, '0')}`;

    const effectiveBranchId = input.branchId || branchId;
    const expenseDate = input.expenseDate ? new Date(input.expenseDate) : new Date();

    const expense = await Expense.create({
      clinicId: new Types.ObjectId(clinicId),
      branchId: new Types.ObjectId(effectiveBranchId),
      expenseNumber,
      categoryId: category._id,
      expenseDate,
      vendorName: input.vendorName?.trim(),
      vendorGstin: input.vendorGstin?.trim(),
      invoiceReference: input.invoiceReference?.trim(),
      description: input.description?.trim() || input.title?.trim() || `Expense for ${category.name}`,
      amountPaise,
      taxAmountPaise,
      totalAmountPaise,
      paymentMethod: input.paymentMethod || 'cash',
      paymentReference: input.paymentReference?.trim(),
      isRecurring: Boolean(input.isRecurring),
      status: input.autoApprove ? 'approved' : 'submitted',
      notes: input.notes?.trim(),
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined
    });

    // If auto-approved, post double-entry immediately
    if (input.autoApprove) {
      await this.postExpenseToLedger(expense, actorId);
    }

    return expense;
  }

  /**
   * Update expense
   */
  async updateExpense(clinicId: string, expenseId: string, input: UpdateExpenseDto, actorId?: string) {
    const expense = await Expense.findOne({ _id: expenseId, clinicId });
    if (!expense) throw new Error('Expense not found.');
    if (expense.status === 'approved' || expense.status === 'paid') {
      throw new Error('Approved/paid expenses cannot be modified. Reverse or reject them first.');
    }

    if (input.categoryId) expense.categoryId = new Types.ObjectId(input.categoryId);
    if (input.expenseDate) expense.expenseDate = new Date(input.expenseDate);
    if (input.vendorName !== undefined) expense.vendorName = input.vendorName.trim();
    if (input.vendorGstin !== undefined) expense.vendorGstin = input.vendorGstin.trim();
    if (input.invoiceReference !== undefined) expense.invoiceReference = input.invoiceReference.trim();
    if (input.description !== undefined) expense.description = input.description.trim();
    if (input.amountPaise !== undefined) expense.amountPaise = input.amountPaise;
    if (input.taxAmountPaise !== undefined) expense.taxAmountPaise = input.taxAmountPaise;
    if (input.amountPaise !== undefined || input.taxAmountPaise !== undefined) {
      expense.totalAmountPaise = expense.amountPaise + expense.taxAmountPaise;
    }
    if (input.paymentMethod !== undefined) expense.paymentMethod = input.paymentMethod;
    if (input.paymentReference !== undefined) expense.paymentReference = input.paymentReference.trim();
    if (input.notes !== undefined) expense.notes = input.notes.trim();
    if (actorId) expense.updatedBy = new Types.ObjectId(actorId);

    await expense.save();
    return expense.toObject();
  }

  /**
   * Approve expense and trigger double-entry ledger posting
   */
  async approveExpense(clinicId: string, expenseId: string, actorId: string) {
    const expense = await Expense.findOne({ _id: expenseId, clinicId });
    if (!expense) throw new Error('Expense not found.');
    if (expense.status === 'approved' || expense.status === 'paid') {
      return expense.toObject();
    }

    expense.status = 'approved';
    expense.approvedById = new Types.ObjectId(actorId);
    expense.approvedAt = new Date();
    expense.paidAt = new Date();

    // Post to accounting
    await this.postExpenseToLedger(expense, actorId);
    await expense.save();

    return expense.toObject();
  }

  /**
   * Reject expense
   */
  async rejectExpense(clinicId: string, expenseId: string, reason: string, actorId: string) {
    const expense = await Expense.findOne({ _id: expenseId, clinicId });
    if (!expense) throw new Error('Expense not found.');
    if (expense.status === 'approved' || expense.status === 'paid') {
      throw new Error('Approved/paid expenses cannot be rejected directly.');
    }

    expense.status = 'rejected';
    expense.rejectionReason = reason.trim();
    expense.updatedBy = new Types.ObjectId(actorId);
    await expense.save();

    return expense.toObject();
  }

  /**
   * Post double-entry journal entry for expense
   */
  private async postExpenseToLedger(expense: IExpense, actorId?: string) {
    const chart = await accountsService.getChartOfAccounts(String(expense.clinicId));

    // 1. Identify Expense Account
    let expenseAccount = chart.find((a) => String(a._id) === String(expense.categoryId));
    if (!expenseAccount) {
      // Find category to inspect ledgerAccountId
      const cat = await ExpenseCategory.findById(expense.categoryId).lean();
      if (cat?.ledgerAccountId) {
        expenseAccount = chart.find((a) => String(a._id) === String(cat.ledgerAccountId));
      }
    }
    if (!expenseAccount) {
      expenseAccount = chart.find((a) => a.code === '6100') || chart.find((a) => a.accountType === 'expense');
    }
    if (!expenseAccount) {
      throw new Error('No valid expense account found in chart of accounts.');
    }

    // 2. Identify Cash/Bank Credit Account based on paymentMethod
    const isCash = expense.paymentMethod === 'cash' || expense.paymentMethod === 'petty_cash';
    let paymentAccount = isCash
      ? chart.find((a) => a.code === (expense.paymentMethod === 'petty_cash' ? '1030' : '1010'))
      : chart.find((a) => a.code === '1020');

    if (!paymentAccount) {
      paymentAccount = chart.find((a) => a.isBankOrCash) || chart.find((a) => a.accountType === 'asset');
    }
    if (!paymentAccount) {
      throw new Error('No valid cash or bank account found in chart of accounts.');
    }

    // 3. Build balanced lines
    const lines = [
      {
        accountId: String(expenseAccount._id),
        debitPaise: expense.amountPaise,
        creditPaise: 0,
        narration: `Expense: ${expense.description}`
      }
    ];

    if (expense.taxAmountPaise > 0) {
      const gstInputAccount = chart.find((a) => a.code === '1400') || expenseAccount;
      lines.push({
        accountId: String(gstInputAccount._id),
        debitPaise: expense.taxAmountPaise,
        creditPaise: 0,
        narration: `GST Input Tax on ${expense.expenseNumber}`
      });
    }

    lines.push({
      accountId: String(paymentAccount._id),
      debitPaise: 0,
      creditPaise: expense.totalAmountPaise,
      narration: `Paid via ${expense.paymentMethod} (${expense.paymentReference || 'Direct'})`
    });

    const journalEntry = await accountsService.postJournalEntry(
      String(expense.clinicId),
      String(expense.branchId),
      {
        branchId: String(expense.branchId),
        entryDate: expense.expenseDate,
        voucherType: 'payment',
        sourceModule: 'expenses',
        sourceModel: 'Expense',
        sourceId: String(expense._id),
        sourceNumber: expense.expenseNumber,
        idempotencyKey: `EXP-${expense._id}`,
        description: `Expense ${expense.expenseNumber} - ${expense.description}`,
        lines
      },
      actorId
    );

    expense.journalEntryId = journalEntry._id as Types.ObjectId;
  }

  /**
   * Update category
   */
  async updateCategory(
    clinicId: string,
    categoryId: string,
    input: { name?: string; description?: string; monthlyBudgetPaise?: number; isActive?: boolean },
    actorId?: string
  ) {
    const cat = await ExpenseCategory.findOne({ _id: categoryId, clinicId });
    if (!cat) throw new Error('Category not found');
    if (input.name !== undefined) cat.name = input.name.trim();
    if (input.description !== undefined) cat.description = input.description.trim();
    if (input.monthlyBudgetPaise !== undefined) cat.monthlyBudgetPaise = input.monthlyBudgetPaise;
    if (input.isActive !== undefined) cat.isActive = input.isActive;
    if (actorId) cat.updatedBy = new Types.ObjectId(actorId);
    await cat.save();
    return cat.toObject();
  }

  /**
   * Cancel an expense with reason
   */
  async cancelExpense(clinicId: string, expenseId: string, reason: string, actorId?: string) {
    const expense = await Expense.findOne({ _id: expenseId, clinicId });
    if (!expense) throw new Error('Expense not found');
    if (expense.status === 'cancelled') return expense.toObject();

    expense.status = 'cancelled';
    expense.rejectionReason = reason;
    if (actorId) expense.updatedBy = new Types.ObjectId(actorId);
    await expense.save();
    return expense.toObject();
  }

  /**
   * Record payment for an expense
   */
  async recordExpensePayment(
    clinicId: string,
    expenseId: string,
    input: { paymentMethod: any; paymentReference?: string; notes?: string },
    actorId?: string
  ) {
    const expense = await Expense.findOne({ _id: expenseId, clinicId });
    if (!expense) throw new Error('Expense not found');
    if (expense.status === 'paid') return expense.toObject();

    expense.status = 'paid';
    expense.paymentMethod = input.paymentMethod || expense.paymentMethod;
    if (input.paymentReference) expense.paymentReference = input.paymentReference.trim();
    if (input.notes) expense.notes = (expense.notes ? expense.notes + ' | ' : '') + input.notes.trim();
    expense.paidAt = new Date();
    if (actorId) expense.updatedBy = new Types.ObjectId(actorId);

    // If not posted to ledger yet, post now
    if (!expense.journalEntryId) {
      await this.postExpenseToLedger(expense, actorId);
    }
    await expense.save();
    return expense.toObject();
  }

  // =========================================================================
  // Recurring Reminders
  // =========================================================================

  async listRecurringReminders(clinicId: string, branchId?: string) {
    const query: Record<string, unknown> = { clinicId: new Types.ObjectId(clinicId) };
    if (branchId && branchId !== 'all') query.branchId = new Types.ObjectId(branchId);
    return RecurringExpenseReminder.find(query).sort({ nextDueDate: 1 }).lean();
  }

  async createRecurringReminder(
    clinicId: string,
    branchId: string,
    input: {
      categoryId: string;
      title: string;
      expectedAmountPaise: number;
      frequency?: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
      dueDay: number;
      reminderDaysBefore?: number;
      nextDueDate?: string;
      notes?: string;
    },
    actorId?: string
  ) {
    const category = await ExpenseCategory.findOne({ _id: input.categoryId, clinicId }).lean();
    if (!category) throw new Error('Category not found');

    const nextDueDate = input.nextDueDate
      ? new Date(input.nextDueDate)
      : dayjs().date(input.dueDay).toDate();

    return RecurringExpenseReminder.create({
      clinicId: new Types.ObjectId(clinicId),
      branchId: branchId ? new Types.ObjectId(branchId) : undefined,
      categoryId: new Types.ObjectId(input.categoryId),
      categoryName: category.name,
      title: input.title.trim(),
      expectedAmountPaise: input.expectedAmountPaise,
      frequency: input.frequency || 'monthly',
      dueDay: input.dueDay,
      reminderDaysBefore: input.reminderDaysBefore ?? 3,
      nextDueDate,
      notes: input.notes?.trim(),
      isActive: true,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined
    });
  }

  async updateRecurringReminder(
    clinicId: string,
    id: string,
    input: Partial<{
      title: string;
      expectedAmountPaise: number;
      frequency: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
      dueDay: number;
      reminderDaysBefore: number;
      nextDueDate: string;
      notes: string;
      isActive: boolean;
    }>,
    actorId?: string
  ) {
    const reminder = await RecurringExpenseReminder.findOne({ _id: id, clinicId });
    if (!reminder) throw new Error('Recurring reminder not found');

    if (input.title !== undefined) reminder.title = input.title.trim();
    if (input.expectedAmountPaise !== undefined) reminder.expectedAmountPaise = input.expectedAmountPaise;
    if (input.frequency !== undefined) reminder.frequency = input.frequency;
    if (input.dueDay !== undefined) reminder.dueDay = input.dueDay;
    if (input.reminderDaysBefore !== undefined) reminder.reminderDaysBefore = input.reminderDaysBefore;
    if (input.nextDueDate !== undefined) reminder.nextDueDate = new Date(input.nextDueDate);
    if (input.notes !== undefined) reminder.notes = input.notes.trim();
    if (input.isActive !== undefined) reminder.isActive = input.isActive;
    if (actorId) reminder.updatedBy = new Types.ObjectId(actorId);

    await reminder.save();
    return reminder.toObject();
  }

  async deleteRecurringReminder(clinicId: string, id: string) {
    await RecurringExpenseReminder.deleteOne({ _id: id, clinicId });
    return { success: true };
  }

  async getDueRecurringReminders(clinicId: string) {
    const windowEnd = dayjs().add(7, 'day').endOf('day');

    return RecurringExpenseReminder.find({
      clinicId: new Types.ObjectId(clinicId),
      isActive: true,
      nextDueDate: { $lte: windowEnd.toDate() }
    }).sort({ nextDueDate: 1 }).lean();
  }

  /**
   * Expense summary statistics
   */
  async getExpenseStats(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const todayStart = dayjs().startOf('day').toDate();
    const todayEnd = dayjs().endOf('day').toDate();
    const monthStart = dayjs().startOf('month').toDate();
    const monthEnd = dayjs().endOf('month').toDate();

    const query: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      status: { $in: ['approved', 'paid'] }
    };
    if (branchId && branchId !== 'all') query.branchId = new Types.ObjectId(branchId);
    if (fromDate || toDate) {
      query.expenseDate = {};
      if (fromDate) (query.expenseDate as Record<string, unknown>).$gte = fromDate;
      if (toDate) (query.expenseDate as Record<string, unknown>).$lte = toDate;
    }

    const baseClinicMatch: Record<string, unknown> = { clinicId: new Types.ObjectId(clinicId) };
    if (branchId && branchId !== 'all') baseClinicMatch.branchId = new Types.ObjectId(branchId);

    const [totalAgg, todayAgg, monthAgg, cashAgg, onlineAgg, pendingAgg, byCategory, byStatus] = await Promise.all([
      Expense.aggregate([
        { $match: query },
        { $group: { _id: null, totalPaise: { $sum: '$totalAmountPaise' }, count: { $sum: 1 } } }
      ]),
      Expense.aggregate([
        { $match: { ...baseClinicMatch, status: { $in: ['approved', 'paid'] }, expenseDate: { $gte: todayStart, $lte: todayEnd } } },
        { $group: { _id: null, totalPaise: { $sum: '$totalAmountPaise' } } }
      ]),
      Expense.aggregate([
        { $match: { ...baseClinicMatch, status: { $in: ['approved', 'paid'] }, expenseDate: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: null, totalPaise: { $sum: '$totalAmountPaise' } } }
      ]),
      Expense.aggregate([
        { $match: { ...baseClinicMatch, status: { $in: ['approved', 'paid'] }, paymentMethod: 'cash' } },
        { $group: { _id: null, totalPaise: { $sum: '$totalAmountPaise' } } }
      ]),
      Expense.aggregate([
        { $match: { ...baseClinicMatch, status: { $in: ['approved', 'paid'] }, paymentMethod: { $in: ['upi', 'card', 'bank_transfer'] } } },
        { $group: { _id: null, totalPaise: { $sum: '$totalAmountPaise' } } }
      ]),
      Expense.aggregate([
        { $match: { ...baseClinicMatch, status: { $in: ['submitted', 'draft'] } } },
        { $group: { _id: null, totalPaise: { $sum: '$totalAmountPaise' }, count: { $sum: 1 } } }
      ]),
      Expense.aggregate([
        { $match: query },
        {
          $lookup: {
            from: 'expensecategories',
            localField: 'categoryId',
            foreignField: '_id',
            as: 'cat'
          }
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: { $ifNull: ['$cat.name', 'General'] },
            totalPaise: { $sum: '$totalAmountPaise' },
            count: { $sum: 1 }
          }
        },
        { $sort: { totalPaise: -1 } }
      ]),
      Expense.aggregate([
        { $match: { clinicId: new Types.ObjectId(clinicId) } },
        { $group: { _id: '$status', count: { $sum: 1 }, totalPaise: { $sum: '$totalAmountPaise' } } }
      ])
    ]);

    return {
      totalAmountPaise: totalAgg[0]?.totalPaise || 0,
      totalCount: totalAgg[0]?.count || 0,
      todayExpensesPaise: todayAgg[0]?.totalPaise || 0,
      thisMonthExpensesPaise: monthAgg[0]?.totalPaise || 0,
      cashExpensesPaise: cashAgg[0]?.totalPaise || 0,
      onlineExpensesPaise: onlineAgg[0]?.totalPaise || 0,
      pendingExpensesPaise: pendingAgg[0]?.totalPaise || 0,
      pendingCount: pendingAgg[0]?.count || 0,
      byCategory,
      byStatus
    };
  }

  /**
   * Backward compatibility
   */
  async list(tenantId: string, branchId: string, pagination: PaginationParams) {
    return this.listExpenses(tenantId, { branchId }, pagination);
  }

  async create(tenantId: string, branchId: string, input: any, actorId?: string) {
    return this.createExpense(tenantId, branchId, input, actorId);
  }
}

export const expensesService = new ExpensesService();

import mongoose, { Types } from 'mongoose';
import dayjs from 'dayjs';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { generateReferenceId } from '../../utils/identifiers.js';
import { Expense, ExpenseCategory, RecurringExpenseReminder, type IExpense, type IExpenseCategory } from './model.js';
import type {
  CreateExpenseDto,
  UpdateExpenseDto,
  CreateExpenseCategoryDto
} from './types.js';

export const STANDARD_EXPENSE_CATEGORIES = [
  { code: 'RENT', name: 'Clinic Premises Rent', accountCode: '6030', monthlyBudgetPaise: 5000000 },
  { code: 'UTILITIES', name: 'Electricity, Water & Utilities', accountCode: '6040', monthlyBudgetPaise: 1500000 },
  { code: 'SUPPLIES', name: 'Medical Consumables & Supplies', accountCode: '5020', monthlyBudgetPaise: 2500000 },
  { code: 'MAINTENANCE', name: 'Equipment Maintenance & Repairs', accountCode: '6050', monthlyBudgetPaise: 1000000 },
  { code: 'MARKETING', name: 'Marketing & Practice Growth', accountCode: '6060', monthlyBudgetPaise: 2000000 },
  { code: 'ADMIN', name: 'Office Supplies & Software', accountCode: '6070', monthlyBudgetPaise: 1000000 },
  { code: 'STAFF_WELFARE', name: 'Staff Welfare & Refreshments', accountCode: '6020', monthlyBudgetPaise: 500000 },
  { code: 'MISC', name: 'Miscellaneous Expenses', accountCode: '6100', monthlyBudgetPaise: 1000000 }
];

export class ExpensesService {
  /**
   * Seed standard expense categories for a clinic if empty
   */
  async seedCategories(clinicId: string, actorId?: string) {
    const existing = await ExpenseCategory.find({ clinicId }).lean();
    if (existing.length > 0) return existing;

    const toInsert = STANDARD_EXPENSE_CATEGORIES.map((cat) => {
      return {
        clinicId: new Types.ObjectId(clinicId),
        code: cat.code,
        name: cat.name,
        monthlyBudgetPaise: cat.monthlyBudgetPaise,
        isActive: true,
        createdBy: actorId ? new Types.ObjectId(actorId) : undefined
      };
    });

    return ExpenseCategory.insertMany(toInsert);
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
    if (!category) throw new Error('Select a valid expense category.');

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

    const expenseNumber = `EXP-${dayjs().format('YYYYMM')}-${new Types.ObjectId().toHexString().toUpperCase()}`;

    const effectiveBranchId = branchId;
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
      status: 'submitted',
      notes: input.notes?.trim(),
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined
    });

    return expense;
  }

  /**
   * Update expense
   */
  async updateExpense(clinicId: string, expenseId: string, input: UpdateExpenseDto, actorId?: string) {
    const expense = await Expense.findOne({ _id: expenseId, clinicId });
    if (!expense) throw new Error('Expense not found.');
    if (!['draft','submitted'].includes(expense.status)) throw new Error('Only draft or submitted expenses can be modified.');

    if (input.categoryId) {
      if (!await ExpenseCategory.exists({_id:input.categoryId,clinicId,isActive:true})) throw new Error('Invalid expense category');
      expense.categoryId = new Types.ObjectId(input.categoryId);
    }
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
    const expense=await Expense.findOneAndUpdate({_id:expenseId,clinicId,status:'submitted'},{$set:{status:'approved',approvedAt:new Date(),approvedById:new Types.ObjectId(actorId)}},{new:true,runValidators:true}).lean();
    if(!expense)throw new Error('Only submitted expenses can be approved');
    return expense;
  }

  async markPaid(clinicId:string,branchId:string,expenseId:string,actorId:string,paymentReference?:string){
    const expense=await Expense.findOneAndUpdate({_id:expenseId,clinicId,branchId,status:'approved',paidAt:null},{$set:{status:'paid',paidAt:new Date(),updatedBy:new Types.ObjectId(actorId),...(paymentReference?{paymentReference}: {})}},{new:true,runValidators:true}).lean();
    if(!expense)throw new Error('Expense is not approved or was already paid');
    return expense;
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

  /**
   * Expense summary statistics
   */
  async getExpenseStats(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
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

    const [totalAgg, byCategory, byStatus] = await Promise.all([
      Expense.aggregate([
        { $match: query },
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

  // ─── Category update ─────────────────────────────────────────────────────────

  async updateCategory(clinicId: string, categoryId: string, input: Partial<{ name: string; description: string; monthlyBudgetPaise: number; isActive: boolean }>, actorId?: string) {
    const cat = await ExpenseCategory.findOne({ _id: categoryId, clinicId });
    if (!cat) throw new Error('Expense category not found.');
    if (input.name !== undefined) cat.name = input.name.trim();
    if (input.isActive !== undefined) cat.isActive = input.isActive;
    if (input.monthlyBudgetPaise !== undefined) cat.monthlyBudgetPaise = input.monthlyBudgetPaise;
    if (actorId) cat.updatedBy = new Types.ObjectId(actorId);
    await cat.save();
    return cat.toObject();
  }

  // ─── Record expense payment (mark as paid) ───────────────────────────────────

  async recordExpensePayment(clinicId: string, expenseId: string, input: { paymentReference?: string; paymentMethod?: string; notes?: string }, actorId?: string) {
    const expense = await Expense.findOne({ _id: expenseId, clinicId });
    if (!expense) throw new Error('Expense not found.');
    if(expense.status!=='approved')throw new Error('Only approved expenses can be paid.');

    expense.status = 'paid';
    expense.paidAt = new Date();
    if (input.paymentReference) expense.paymentReference = input.paymentReference;
    if (input.paymentMethod) expense.paymentMethod = input.paymentMethod as any;
    if (input.notes) expense.notes = input.notes;
    if (actorId) expense.updatedBy = new Types.ObjectId(actorId);
    await expense.save();
    return expense.toObject();
  }

  // ─── Cancel expense ───────────────────────────────────────────────────────────

  async cancelExpense(clinicId: string, expenseId: string, reason: string, actorId?: string) {
    const expense = await Expense.findOne({ _id: expenseId, clinicId });
    if (!expense) throw new Error('Expense not found.');
    if (!['draft','submitted','approved'].includes(expense.status)) throw new Error('Only unpaid active expenses can be cancelled.');
    if(typeof reason!=='string'||reason.trim().length<3)throw new Error('Cancellation reason is required.');

    expense.status = 'cancelled';
    expense.rejectionReason = reason.trim();
    if (actorId) expense.updatedBy = new Types.ObjectId(actorId);
    await expense.save();
    return expense.toObject();
  }

  // ─── Recurring reminders ──────────────────────────────────────────────────────

  async listRecurringReminders(clinicId: string, branchId?: string) {
    const q: Record<string, unknown> = { clinicId: new Types.ObjectId(clinicId) };
    if (branchId && branchId !== 'all') q.branchId = new Types.ObjectId(branchId);
    return RecurringExpenseReminder.find(q).sort({ nextDueDate: 1 }).lean();
  }

  async createRecurringReminder(clinicId: string, branchId: string, input: { categoryId: string; categoryName: string; title: string; expectedAmountPaise: number; frequency?: string; dueDay?: number; reminderDaysBefore?: number; nextDueDate?: string; notes?: string }, actorId?: string) {
    const category=await ExpenseCategory.findOne({_id:input.categoryId,clinicId,isActive:true}).lean();
    if(!category)throw new Error('Invalid expense category');
    const nextDueDate = input.nextDueDate ? new Date(input.nextDueDate) : dayjs().add(1, 'month').toDate();
    if(!Number.isFinite(nextDueDate.getTime()))throw new Error('Invalid due date');
    if(await RecurringExpenseReminder.exists({clinicId,branchId,categoryId:category._id,title:input.title.trim(),isActive:true}))throw new Error('An active reminder already exists');
    return RecurringExpenseReminder.create({
      clinicId: new Types.ObjectId(clinicId),
      branchId: branchId ? new Types.ObjectId(branchId) : undefined,
      categoryId: new Types.ObjectId(input.categoryId),
      categoryName: category.name,
      title: input.title,
      expectedAmountPaise: input.expectedAmountPaise,
      frequency: input.frequency || 'monthly',
      dueDay: input.dueDay || 1,
      reminderDaysBefore: input.reminderDaysBefore ?? 3,
      nextDueDate,
      notes: input.notes,
      isActive: true,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined,
    });
  }

  async updateRecurringReminder(clinicId: string, reminderId: string, input: Partial<{ title: string; expectedAmountPaise: number; frequency: string; dueDay: number; reminderDaysBefore: number; nextDueDate: string; notes: string; isActive: boolean }>, actorId?: string) {
    const reminder = await RecurringExpenseReminder.findOne({ _id: reminderId, clinicId });
    if (!reminder) throw new Error('Recurring reminder not found.');
    if (input.title !== undefined) reminder.title = input.title;
    if (input.expectedAmountPaise !== undefined) reminder.expectedAmountPaise = input.expectedAmountPaise;
    if (input.frequency !== undefined) reminder.frequency = input.frequency as any;
    if (input.dueDay !== undefined) reminder.dueDay = input.dueDay;
    if (input.reminderDaysBefore !== undefined) reminder.reminderDaysBefore = input.reminderDaysBefore;
    if (input.nextDueDate !== undefined) reminder.nextDueDate = new Date(input.nextDueDate);
    if (input.notes !== undefined) reminder.notes = input.notes;
    if (input.isActive !== undefined) reminder.isActive = input.isActive;
    if (actorId) reminder.updatedBy = new Types.ObjectId(actorId);
    await reminder.save();
    return reminder.toObject();
  }

  async deleteRecurringReminder(clinicId: string, reminderId: string) {
    const result = await RecurringExpenseReminder.updateOne({ _id: reminderId, clinicId },{$set:{isActive:false}});
    if (result.matchedCount === 0) throw new Error('Recurring reminder not found.');
    return { deleted: false, deactivated:true };
  }

  async getDueRecurringReminders(clinicId: string) {
    const now = dayjs();
    const reminderCutoff = now.add(7, 'day').toDate(); // reminders due within 7 days
    return RecurringExpenseReminder.find({
      clinicId: new Types.ObjectId(clinicId),
      isActive: true,
      nextDueDate: { $lte: reminderCutoff },
    }).sort({ nextDueDate: 1 }).lean();
  }
}

export const expensesService = new ExpensesService();

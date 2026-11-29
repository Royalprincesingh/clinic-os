import mongoose, { Schema, Document, Types } from 'mongoose';

// ============================================================================
// Enums & Constants
// ============================================================================

export const EXPENSE_PAYMENT_METHODS = ['cash', 'bank_transfer', 'upi', 'card', 'cheque', 'petty_cash'] as const;
export type ExpensePaymentMethod = (typeof EXPENSE_PAYMENT_METHODS)[number];

export const EXPENSE_STATUSES = ['draft', 'submitted', 'approved', 'paid', 'rejected', 'cancelled'] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

const integerPaise = {
  validator: Number.isInteger,
  message: 'Money fields must be integers in paise (minor currency unit)',
};

// ============================================================================
// 1. ExpenseCategory
// ============================================================================

export interface IExpenseCategory extends Document {
  clinicId: Types.ObjectId;
  code: string;
  name: string;
  parentCategoryId?: Types.ObjectId;
  ledgerAccountId?: Types.ObjectId;
  description?: string;
  /** Monthly budget cap in paise (integer, optional) */
  monthlyBudgetPaise?: number;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseCategorySchema = new Schema<IExpenseCategory>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    parentCategoryId: { type: Schema.Types.ObjectId, ref: 'ExpenseCategory' },
    ledgerAccountId: { type: Schema.Types.ObjectId, ref: 'Account' },
    description: { type: String, trim: true, maxlength: 400 },
    monthlyBudgetPaise: { type: Number, min: 0, validate: integerPaise },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ExpenseCategorySchema.index({ clinicId: 1, code: 1 }, { unique: true });
ExpenseCategorySchema.index({ name: 'text', code: 'text' });

export const ExpenseCategory =
  (mongoose.models.ExpenseCategory as mongoose.Model<IExpenseCategory>) ||
  mongoose.model<IExpenseCategory>('ExpenseCategory', ExpenseCategorySchema);

// ============================================================================
// 2. Expense
// ============================================================================

export interface IExpense extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  expenseNumber: string;
  categoryId: Types.ObjectId;
  expenseDate: Date;
  vendorName?: string;
  vendorGstin?: string;
  invoiceReference?: string;
  description: string;
  /** Subtotal before tax in paise (integer) */
  amountPaise: number;
  /** GST/Tax amount in paise (integer) */
  taxAmountPaise: number;
  /** Total expense amount in paise (integer) */
  totalAmountPaise: number;
  paymentMethod: ExpensePaymentMethod;
  paymentReference?: string;
  cashSessionId?: Types.ObjectId;
  attachmentFileIds: Types.ObjectId[];
  journalEntryId?: Types.ObjectId;
  isRecurring: boolean;
  status: ExpenseStatus;
  approvedById?: Types.ObjectId;
  approvedAt?: Date;
  rejectionReason?: string;
  paidAt?: Date;
  notes?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    expenseNumber: { type: String, required: true, trim: true, uppercase: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'ExpenseCategory', required: true, index: true },
    expenseDate: { type: Date, required: true, index: true },
    vendorName: { type: String, trim: true, maxlength: 160 },
    vendorGstin: { type: String, trim: true, uppercase: true, maxlength: 20 },
    invoiceReference: { type: String, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    amountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
    taxAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
    totalAmountPaise: { type: Number, required: true, min: 1, validate: integerPaise },
    paymentMethod: { type: String, enum: EXPENSE_PAYMENT_METHODS, required: true },
    paymentReference: { type: String, trim: true, maxlength: 120 },
    cashSessionId: { type: Schema.Types.ObjectId, ref: 'CashSession' },
    attachmentFileIds: [{ type: Schema.Types.ObjectId, ref: 'FileRecord' }],
    journalEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry', index: true },
    isRecurring: { type: Boolean, default: false },
    status: { type: String, enum: EXPENSE_STATUSES, default: 'submitted', index: true },
    approvedById: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectionReason: { type: String, trim: true, maxlength: 400 },
    paidAt: { type: Date },
    notes: { type: String, trim: true, maxlength: 600 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ExpenseSchema.index({ clinicId: 1, expenseNumber: 1 }, { unique: true });
ExpenseSchema.index({ clinicId: 1, branchId: 1, expenseDate: -1 });
ExpenseSchema.index({ clinicId: 1, categoryId: 1, expenseDate: -1 });
ExpenseSchema.index({ expenseNumber: 'text', vendorName: 'text', description: 'text' });

export const Expense =
  (mongoose.models.Expense as mongoose.Model<IExpense>) ||
  mongoose.model<IExpense>('Expense', ExpenseSchema);

export const ExpenseModel = Expense;

// ============================================================================
// 3. Recurring Expense Reminder
// ============================================================================

export interface IRecurringExpenseReminder extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  categoryId: Types.ObjectId;
  categoryName: string;
  title: string;
  expectedAmountPaise: number;
  frequency: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  dueDay: number;
  reminderDaysBefore: number;
  nextDueDate: Date;
  notes?: string;
  isActive: boolean;
  lastRemindedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const RecurringExpenseReminderSchema = new Schema<IRecurringExpenseReminder>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    categoryId: { type: Schema.Types.ObjectId, ref: 'ExpenseCategory', required: true },
    categoryName: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    expectedAmountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
    frequency: { type: String, enum: ['weekly', 'monthly', 'quarterly', 'yearly'], default: 'monthly' },
    dueDay: { type: Number, required: true, min: 1, max: 31, default: 1 },
    reminderDaysBefore: { type: Number, default: 3, min: 0, max: 30 },
    nextDueDate: { type: Date, required: true, index: true },
    notes: { type: String, trim: true, maxlength: 500 },
    isActive: { type: Boolean, default: true, index: true },
    lastRemindedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

RecurringExpenseReminderSchema.index({ clinicId: 1, nextDueDate: 1, isActive: 1 });

export const RecurringExpenseReminder =
  (mongoose.models.RecurringExpenseReminder as mongoose.Model<IRecurringExpenseReminder>) ||
  mongoose.model<IRecurringExpenseReminder>('RecurringExpenseReminder', RecurringExpenseReminderSchema);

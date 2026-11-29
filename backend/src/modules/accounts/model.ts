import mongoose, { Schema, Document, Types } from 'mongoose';

// ============================================================================
// Enums & Constants
// ============================================================================

export const ACCOUNT_TYPES = ['asset', 'liability', 'equity', 'income', 'expense'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const VOUCHER_TYPES = [
  'journal',
  'receipt',
  'payment',
  'contra',
  'credit_note',
  'debit_note',
  'system'
] as const;
export type VoucherType = (typeof VOUCHER_TYPES)[number];

export const SOURCE_MODULES = [
  'billing',
  'payments',
  'pharmacy',
  'purchases',
  'payroll',
  'expenses',
  'doctor_settlement',
  'manual',
  'opening'
] as const;
export type SourceModule = (typeof SOURCE_MODULES)[number];

export const JOURNAL_STATUSES = ['draft', 'posted', 'reversed'] as const;
export type JournalStatus = (typeof JOURNAL_STATUSES)[number];

export const ACCOUNTING_PERIOD_STATUSES = ['open', 'soft_closed', 'locked'] as const;
export type AccountingPeriodStatus = (typeof ACCOUNTING_PERIOD_STATUSES)[number];

export const RECONCILIATION_STATUSES = ['in_progress', 'reconciled', 'discrepancy'] as const;
export type ReconciliationStatus = (typeof RECONCILIATION_STATUSES)[number];

const integerPaise = {
  validator: Number.isInteger,
  message: 'Money fields must be integers in paise (minor currency unit)',
};

// ============================================================================
// 1. Account (Chart of Accounts)
// ============================================================================

export interface IAccount extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  code: string;
  name: string;
  accountType: AccountType;
  subType?: string; // e.g. Cash, Bank, Accounts Receivable, Revenue
  parentAccountId?: Types.ObjectId;
  normalBalance: 'debit' | 'credit';
  /** Opening balance in paise (signed integer) */
  openingBalancePaise: number;
  /** Current running balance in paise (signed integer) */
  currentBalancePaise: number;
  currency: string;
  isSystemAccount: boolean;
  isBankOrCash: boolean;
  bankAccountNumberLast4?: string;
  bankName?: string;
  ifscCode?: string;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AccountSchema = new Schema<IAccount>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    accountType: { type: String, enum: ACCOUNT_TYPES, required: true, index: true },
    subType: { type: String, trim: true, maxlength: 80 },
    parentAccountId: { type: Schema.Types.ObjectId, ref: 'Account' },
    normalBalance: { type: String, enum: ['debit', 'credit'], required: true },
    openingBalancePaise: { type: Number, default: 0, validate: integerPaise },
    currentBalancePaise: { type: Number, default: 0, validate: integerPaise },
    currency: { type: String, default: 'INR', uppercase: true },
    isSystemAccount: { type: Boolean, default: false },
    isBankOrCash: { type: Boolean, default: false },
    bankAccountNumberLast4: { type: String, trim: true, maxlength: 4 },
    bankName: { type: String, trim: true, maxlength: 100 },
    ifscCode: { type: String, trim: true, maxlength: 20 },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

AccountSchema.index({ clinicId: 1, code: 1 }, { unique: true });
AccountSchema.index({ clinicId: 1, accountType: 1, isActive: 1 });
AccountSchema.index({ name: 'text', code: 'text', subType: 'text' });

export const Account =
  (mongoose.models.Account as mongoose.Model<IAccount>) ||
  mongoose.model<IAccount>('Account', AccountSchema);

// ============================================================================
// 2. JournalEntry & JournalLine
// ============================================================================

export interface IJournalLine {
  accountId: Types.ObjectId;
  accountCodeSnapshot: string;
  accountNameSnapshot: string;
  branchId?: Types.ObjectId;
  /** Debit amount in paise (integer) */
  debitPaise: number;
  /** Credit amount in paise (integer) */
  creditPaise: number;
  narration?: string;
}

const JournalLineSchema = new Schema<IJournalLine>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    accountCodeSnapshot: { type: String, required: true, trim: true },
    accountNameSnapshot: { type: String, required: true, trim: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    debitPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
    creditPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
    narration: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false }
);

export interface IJournalEntry extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  entryNumber: string;
  entryDate: Date;
  accountingPeriodId?: Types.ObjectId;
  periodCode?: string;
  voucherType: VoucherType;
  sourceModule: SourceModule;
  sourceModel?: string;
  sourceId?: Types.ObjectId;
  sourceNumber?: string;
  idempotencyKey?: string;
  description: string;
  lines: IJournalLine[];
  /** Sum of debits in paise (integer; must equal totalCreditPaise when posted) */
  totalDebitPaise: number;
  /** Sum of credits in paise (integer) */
  totalCreditPaise: number;
  isBalanced: boolean;
  status: JournalStatus;
  postedAt?: Date;
  postedById?: Types.ObjectId;
  approvedById?: Types.ObjectId;
  approvedAt?: Date;
  reversedEntryId?: Types.ObjectId;
  reversalReason?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const JournalEntrySchema = new Schema<IJournalEntry>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    entryNumber: { type: String, required: true, trim: true, uppercase: true },
    entryDate: { type: Date, required: true, index: true },
    accountingPeriodId: { type: Schema.Types.ObjectId, ref: 'AccountingPeriod', index: true },
    periodCode: { type: String, trim: true, uppercase: true },
    voucherType: { type: String, enum: VOUCHER_TYPES, default: 'journal', index: true },
    sourceModule: {
      type: String,
      enum: SOURCE_MODULES,
      required: true,
      index: true,
    },
    sourceModel: { type: String, trim: true },
    sourceId: { type: Schema.Types.ObjectId, index: true },
    sourceNumber: { type: String, trim: true },
    idempotencyKey: { type: String, trim: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    lines: { type: [JournalLineSchema], default: [] },
    totalDebitPaise: { type: Number, required: true, min: 0, validate: integerPaise },
    totalCreditPaise: { type: Number, required: true, min: 0, validate: integerPaise },
    isBalanced: { type: Boolean, default: true },
    status: { type: String, enum: JOURNAL_STATUSES, default: 'draft', index: true },
    postedAt: { type: Date },
    postedById: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedById: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    reversedEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry' },
    reversalReason: { type: String, trim: true, maxlength: 400 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

JournalEntrySchema.index({ clinicId: 1, entryNumber: 1 }, { unique: true });
JournalEntrySchema.index({ clinicId: 1, branchId: 1, entryDate: -1 });
JournalEntrySchema.index({ clinicId: 1, sourceModule: 1, sourceId: 1 });
JournalEntrySchema.index({ clinicId: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });
JournalEntrySchema.index({ clinicId: 1, voucherType: 1, entryDate: -1 });
JournalEntrySchema.index({ entryNumber: 'text', description: 'text', sourceNumber: 'text' });

export const JournalEntry =
  (mongoose.models.JournalEntry as mongoose.Model<IJournalEntry>) ||
  mongoose.model<IJournalEntry>('JournalEntry', JournalEntrySchema);

// ============================================================================
// 3. AccountingPeriod
// ============================================================================

export interface IAccountingPeriod extends Document {
  clinicId: Types.ObjectId;
  fiscalYearLabel: string; // e.g. "FY 2026-27"
  periodCode: string; // e.g. "2026-11"
  name: string;
  startDate: Date;
  endDate: Date;
  status: AccountingPeriodStatus;
  closedById?: Types.ObjectId;
  closedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AccountingPeriodSchema = new Schema<IAccountingPeriod>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    fiscalYearLabel: { type: String, required: true, trim: true },
    periodCode: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ACCOUNTING_PERIOD_STATUSES, default: 'open', index: true },
    closedById: { type: Schema.Types.ObjectId, ref: 'User' },
    closedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

AccountingPeriodSchema.index({ clinicId: 1, periodCode: 1 }, { unique: true });
AccountingPeriodSchema.index({ clinicId: 1, startDate: 1, endDate: 1 });

export const AccountingPeriod =
  (mongoose.models.AccountingPeriod as mongoose.Model<IAccountingPeriod>) ||
  mongoose.model<IAccountingPeriod>('AccountingPeriod', AccountingPeriodSchema);

// ============================================================================
// 4. Reconciliation
// ============================================================================

export interface IReconciliation extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  reconciliationNumber: string;
  accountId: Types.ObjectId;
  statementDate: Date;
  /** Statement closing balance in paise (signed integer) */
  statementBalancePaise: number;
  /** Book ledger balance in paise (signed integer) */
  bookBalancePaise: number;
  /** Difference (statement - book) in paise (signed integer) */
  differencePaise: number;
  matchedJournalEntryIds: Types.ObjectId[];
  notes?: string;
  status: ReconciliationStatus;
  reconciledById?: Types.ObjectId;
  reconciledAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ReconciliationSchema = new Schema<IReconciliation>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    reconciliationNumber: { type: String, required: true, trim: true, uppercase: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true, index: true },
    statementDate: { type: Date, required: true },
    statementBalancePaise: { type: Number, required: true, validate: integerPaise },
    bookBalancePaise: { type: Number, required: true, validate: integerPaise },
    differencePaise: { type: Number, required: true, validate: integerPaise },
    matchedJournalEntryIds: [{ type: Schema.Types.ObjectId, ref: 'JournalEntry' }],
    notes: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: RECONCILIATION_STATUSES, default: 'in_progress', index: true },
    reconciledById: { type: Schema.Types.ObjectId, ref: 'User' },
    reconciledAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ReconciliationSchema.index({ clinicId: 1, reconciliationNumber: 1 }, { unique: true });
ReconciliationSchema.index({ clinicId: 1, accountId: 1, statementDate: -1 });

export const Reconciliation =
  (mongoose.models.Reconciliation as mongoose.Model<IReconciliation>) ||
  mongoose.model<IReconciliation>('Reconciliation', ReconciliationSchema);

export const AccountEntryModel = JournalEntry;

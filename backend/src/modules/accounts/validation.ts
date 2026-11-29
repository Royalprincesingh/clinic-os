import { z } from 'zod';
import { ACCOUNT_TYPES, VOUCHER_TYPES, SOURCE_MODULES, RECONCILIATION_STATUSES } from './model.js';

export const createAccountSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(140),
  accountType: z.enum(ACCOUNT_TYPES),
  subType: z.string().trim().max(80).optional(),
  normalBalance: z.enum(['debit', 'credit']),
  openingBalancePaise: z.number().int().default(0),
  isBankOrCash: z.boolean().optional(),
  bankAccountNumberLast4: z.string().trim().max(4).optional(),
  bankName: z.string().trim().max(100).optional(),
  ifscCode: z.string().trim().max(20).optional(),
});

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  subType: z.string().trim().max(80).optional(),
  isActive: z.boolean().optional(),
  bankAccountNumberLast4: z.string().trim().max(4).optional(),
  bankName: z.string().trim().max(100).optional(),
  ifscCode: z.string().trim().max(20).optional(),
});

export const journalLineSchema = z.object({
  accountId: z.string().min(1),
  debitPaise: z.number().int().min(0).default(0),
  creditPaise: z.number().int().min(0).default(0),
  narration: z.string().trim().max(300).optional(),
  branchId: z.string().optional(),
});

export const postJournalEntrySchema = z.object({
  branchId: z.string().optional(),
  entryDate: z.string().or(z.date()).optional(),
  voucherType: z.enum(VOUCHER_TYPES).optional(),
  sourceModule: z.enum(SOURCE_MODULES).optional(),
  sourceModel: z.string().trim().optional(),
  sourceId: z.string().optional(),
  sourceNumber: z.string().trim().optional(),
  idempotencyKey: z.string().trim().optional(),
  description: z.string().trim().min(3).max(500),
  lines: z.array(journalLineSchema).min(2),
  status: z.enum(['draft', 'posted']).optional(),
});

export const reverseJournalEntrySchema = z.object({
  reason: z.string().trim().min(3).max(400),
});

export const createVoucherSchema = z.object({
  branchId: z.string().optional(),
  voucherType: z.enum(['receipt', 'payment', 'contra', 'credit_note', 'debit_note']),
  date: z.string().or(z.date()).optional(),
  debitAccountId: z.string().min(1),
  creditAccountId: z.string().min(1),
  amountPaise: z.number().int().positive(),
  description: z.string().trim().min(3).max(500),
  referenceNumber: z.string().trim().max(100).optional(),
});

export const createPeriodSchema = z.object({
  fiscalYearLabel: z.string().trim().min(4).max(50),
  periodCode: z.string().trim().min(4).max(20),
  name: z.string().trim().min(2).max(100),
  startDate: z.string().or(z.date()),
  endDate: z.string().or(z.date()),
});

export const createReconciliationSchema = z.object({
  branchId: z.string().optional(),
  accountId: z.string().min(1),
  statementDate: z.string().or(z.date()),
  statementBalancePaise: z.number().int(),
  notes: z.string().trim().max(1000).optional(),
  matchedJournalEntryIds: z.array(z.string()).optional(),
});

export const updateReconciliationSchema = z.object({
  matchedJournalEntryIds: z.array(z.string()).optional(),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(RECONCILIATION_STATUSES).optional(),
});

export const createAccountEntrySchema = z.object({
  entryType: z.enum(['credit', 'debit']),
  accountHead: z.string().trim().min(2).max(120),
  amount: z.number().positive(),
  referenceType: z.string().trim().max(60).optional(),
  referenceId: z.string().trim().max(80).optional(),
  description: z.string().trim().max(300).optional()
});

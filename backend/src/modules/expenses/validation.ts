import { z } from 'zod';
import { EXPENSE_PAYMENT_METHODS } from './model.js';

export const createExpenseSchema = z.object({
  branchId: z.string().optional(),
  categoryId: z.string().min(1).optional(),
  expenseDate: z.string().or(z.date()).optional(),
  vendorName: z.string().trim().max(160).optional(),
  vendorGstin: z.string().trim().max(20).optional(),
  invoiceReference: z.string().trim().max(80).optional(),
  description: z.string().trim().min(2).max(500).optional(),
  amountPaise: z.number().int().min(1).optional(),
  taxAmountPaise: z.number().int().min(0).default(0),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).default('cash'),
  paymentReference: z.string().trim().max(120).optional(),
  isRecurring: z.boolean().default(false),
  notes: z.string().trim().max(600).optional(),
  autoApprove: z.boolean().default(false),
  // Legacy fields
  title: z.string().trim().max(160).optional(),
  amount: z.number().optional(),
  category: z.string().optional()
});

export const updateExpenseSchema = z.object({
  categoryId: z.string().optional(),
  expenseDate: z.string().or(z.date()).optional(),
  vendorName: z.string().trim().max(160).optional(),
  vendorGstin: z.string().trim().max(20).optional(),
  invoiceReference: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).optional(),
  amountPaise: z.number().int().min(1).optional(),
  taxAmountPaise: z.number().int().min(0).optional(),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).optional(),
  paymentReference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(600).optional()
});

export const rejectExpenseSchema = z.object({
  reason: z.string().trim().min(3).max(400)
});

export const createExpenseCategorySchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  parentCategoryId: z.string().optional(),
  ledgerAccountId: z.string().optional(),
  description: z.string().trim().max(400).optional(),
  monthlyBudgetPaise: z.number().int().min(0).optional()
});

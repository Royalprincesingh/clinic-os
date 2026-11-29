import type { ExpensePaymentMethod, ExpenseStatus } from './model.js';

export interface CreateExpenseDto {
  branchId?: string;
  categoryId: string;
  expenseDate: string | Date;
  vendorName?: string;
  vendorGstin?: string;
  invoiceReference?: string;
  description: string;
  amountPaise: number;
  taxAmountPaise?: number;
  paymentMethod: ExpensePaymentMethod;
  paymentReference?: string;
  isRecurring?: boolean;
  notes?: string;
  autoApprove?: boolean;
  // Legacy fields
  title?: string;
  amount?: number;
  category?: string;
}

export interface UpdateExpenseDto {
  categoryId?: string;
  expenseDate?: string | Date;
  vendorName?: string;
  vendorGstin?: string;
  invoiceReference?: string;
  description?: string;
  amountPaise?: number;
  taxAmountPaise?: number;
  paymentMethod?: ExpensePaymentMethod;
  paymentReference?: string;
  notes?: string;
}

export interface CreateExpenseCategoryDto {
  code: string;
  name: string;
  parentCategoryId?: string;
  ledgerAccountId?: string;
  description?: string;
  monthlyBudgetPaise?: number;
}

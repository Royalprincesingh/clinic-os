import type {
  AccountType,
  JournalStatus,
  VoucherType,
  SourceModule,
  AccountingPeriodStatus,
  ReconciliationStatus
} from './model.js';

export interface CreateAccountDto {
  code: string;
  name: string;
  accountType: AccountType;
  subType?: string;
  normalBalance: 'debit' | 'credit';
  openingBalancePaise?: number;
  isBankOrCash?: boolean;
  bankAccountNumberLast4?: string;
  bankName?: string;
  ifscCode?: string;
}

export interface UpdateAccountDto {
  name?: string;
  subType?: string;
  isActive?: boolean;
  bankAccountNumberLast4?: string;
  bankName?: string;
  ifscCode?: string;
}

export interface JournalLineDto {
  accountId: string;
  debitPaise: number;
  creditPaise: number;
  narration?: string;
  branchId?: string;
}

export interface PostJournalEntryDto {
  branchId?: string;
  entryDate?: string | Date;
  voucherType?: VoucherType;
  sourceModule?: SourceModule;
  sourceModel?: string;
  sourceId?: string;
  sourceNumber?: string;
  idempotencyKey?: string;
  description: string;
  lines: JournalLineDto[];
  status?: JournalStatus;
}

export interface ReverseJournalEntryDto {
  reason: string;
}

export interface CreateVoucherDto {
  branchId?: string;
  voucherType: 'receipt' | 'payment' | 'contra' | 'credit_note' | 'debit_note';
  date?: string | Date;
  debitAccountId: string;
  creditAccountId: string;
  amountPaise: number;
  description: string;
  referenceNumber?: string;
}

export interface CreatePeriodDto {
  fiscalYearLabel: string;
  periodCode: string;
  name: string;
  startDate: string | Date;
  endDate: string | Date;
}

export interface CreateReconciliationDto {
  branchId: string;
  accountId: string;
  statementDate: string | Date;
  statementBalancePaise: number;
  notes?: string;
  matchedJournalEntryIds?: string[];
}

export interface UpdateReconciliationDto {
  matchedJournalEntryIds?: string[];
  notes?: string;
  status?: ReconciliationStatus;
}

export interface TrialBalanceItem {
  accountId: string;
  code: string;
  name: string;
  accountType: AccountType;
  debitPaise: number;
  creditPaise: number;
}

export interface TrialBalanceReport {
  asOfDate: string;
  items: TrialBalanceItem[];
  totalDebitPaise: number;
  totalCreditPaise: number;
  isBalanced: boolean;
}

export interface ProfitAndLossReport {
  fromDate: string;
  toDate: string;
  income: {
    items: { accountId: string; code: string; name: string; amountPaise: number }[];
    totalPaise: number;
  };
  cogs: {
    items: { accountId: string; code: string; name: string; amountPaise: number }[];
    totalPaise: number;
  };
  grossProfitPaise: number;
  operatingExpenses: {
    items: { accountId: string; code: string; name: string; amountPaise: number }[];
    totalPaise: number;
  };
  netProfitPaise: number;
}

export interface BalanceSheetReport {
  asOfDate: string;
  assets: {
    currentAssets: { accountId: string; code: string; name: string; balancePaise: number }[];
    nonCurrentAssets: { accountId: string; code: string; name: string; balancePaise: number }[];
    totalPaise: number;
  };
  liabilities: {
    currentLiabilities: { accountId: string; code: string; name: string; balancePaise: number }[];
    nonCurrentLiabilities: { accountId: string; code: string; name: string; balancePaise: number }[];
    totalPaise: number;
  };
  equity: {
    items: { accountId: string; code: string; name: string; balancePaise: number }[];
    retainedEarningsPaise: number;
    currentPeriodNetProfitPaise: number;
    totalPaise: number;
  };
  totalLiabilitiesAndEquityPaise: number;
  isBalanced: boolean;
}

export interface CashbookReport {
  fromDate: string;
  toDate: string;
  openingBalancePaise: number;
  totalInPaise: number;
  totalOutPaise: number;
  closingBalancePaise: number;
  entries: {
    date: Date;
    entryNumber: string;
    voucherType: VoucherType;
    sourceModule: SourceModule;
    description: string;
    inPaise: number;
    outPaise: number;
    runningBalancePaise: number;
  }[];
}

export interface BankbookReport {
  bankAccount: {
    id: string;
    code: string;
    name: string;
    bankName?: string;
    last4?: string;
  };
  fromDate: string;
  toDate: string;
  openingBalancePaise: number;
  totalInPaise: number;
  totalOutPaise: number;
  closingBalancePaise: number;
  entries: {
    date: Date;
    entryNumber: string;
    voucherType: VoucherType;
    sourceModule: SourceModule;
    description: string;
    depositPaise: number;
    withdrawalPaise: number;
    runningBalancePaise: number;
  }[];
}

export interface CreateAccountEntryDto {
  entryType: 'credit' | 'debit';
  accountHead: string;
  amount: number;
  referenceType?: string;
  referenceId?: string;
  description?: string;
}

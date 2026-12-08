import mongoose, { Types, type ClientSession } from 'mongoose';
import dayjs from 'dayjs';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { generateSequenceNumber } from '../../shared/numbering.js';
import { generateReferenceId } from '../../utils/identifiers.js';
import { BadRequestError } from '../../shared/errors.js';
import { Branch } from '../branches/model.js';
import {
  Account,
  JournalEntry,
  AccountingPeriod,
  Reconciliation,
  type IAccount,
  type IJournalEntry,
  type IJournalLine,
  type AccountType,
  type VoucherType,
  type SourceModule,
  AccountEntryModel
} from './model.js';
import type {
  CreateAccountDto,
  UpdateAccountDto,
  PostJournalEntryDto,
  CreateVoucherDto,
  CreatePeriodDto,
  CreateReconciliationDto,
  UpdateReconciliationDto,
  TrialBalanceReport,
  ProfitAndLossReport,
  BalanceSheetReport,
  CashbookReport,
  BankbookReport,
  CreateAccountEntryDto
} from './types.js';

export const STANDARD_DEFAULT_ACCOUNTS: Array<{
  code: string;
  name: string;
  accountType: AccountType;
  subType: string;
  normalBalance: 'debit' | 'credit';
  isBankOrCash?: boolean;
}> = [
  // Assets (1000 - 1999)
  { code: '1010', name: 'Cash in Hand', accountType: 'asset', subType: 'Cash', normalBalance: 'debit', isBankOrCash: true },
  { code: '1020', name: 'Main Bank Account', accountType: 'asset', subType: 'Bank', normalBalance: 'debit', isBankOrCash: true },
  { code: '1030', name: 'Petty Cash', accountType: 'asset', subType: 'Cash', normalBalance: 'debit', isBankOrCash: true },
  { code: '1200', name: 'Patient Receivables', accountType: 'asset', subType: 'Accounts Receivable', normalBalance: 'debit' },
  { code: '1300', name: 'Pharmacy Inventory', accountType: 'asset', subType: 'Inventory', normalBalance: 'debit' },
  { code: '1400', name: 'GST Input Tax Credit', accountType: 'asset', subType: 'Tax', normalBalance: 'debit' },

  // Liabilities (2000 - 2999)
  { code: '2010', name: 'Supplier Payables', accountType: 'liability', subType: 'Accounts Payable', normalBalance: 'credit' },
  { code: '2020', name: 'Salaries Payable', accountType: 'liability', subType: 'Payroll', normalBalance: 'credit' },
  { code: '2030', name: 'Doctor Compensation Payable', accountType: 'liability', subType: 'Doctor Settlements', normalBalance: 'credit' },
  { code: '2040', name: 'Patient Advances Liability', accountType: 'liability', subType: 'Customer Advances', normalBalance: 'credit' },
  { code: '2050', name: 'GST Output Tax Payable', accountType: 'liability', subType: 'Tax', normalBalance: 'credit' },

  // Equity (3000 - 3999)
  { code: '3010', name: 'Clinic Owner Capital', accountType: 'equity', subType: 'Capital', normalBalance: 'credit' },
  { code: '3020', name: 'Retained Earnings', accountType: 'equity', subType: 'Reserves', normalBalance: 'credit' },

  // Revenue / Income (4000 - 4999)
  { code: '4010', name: 'Consultation Revenue', accountType: 'income', subType: 'OPD Services', normalBalance: 'credit' },
  { code: '4020', name: 'Procedure & Treatment Revenue', accountType: 'income', subType: 'Procedures', normalBalance: 'credit' },
  { code: '4030', name: 'Pharmacy Sales Revenue', accountType: 'income', subType: 'Pharmacy Retail', normalBalance: 'credit' },
  { code: '4040', name: 'Other Clinical Services Revenue', accountType: 'income', subType: 'Clinical Services', normalBalance: 'credit' },
  { code: '4090', name: 'Patient Discounts & Concessions', accountType: 'income', subType: 'Contra Revenue', normalBalance: 'debit' },

  // Direct Costs / COGS (5000 - 5999)
  { code: '5010', name: 'Cost of Goods Sold - Pharmacy', accountType: 'expense', subType: 'COGS', normalBalance: 'debit' },
  { code: '5020', name: 'Medical Consumables & Direct Supplies', accountType: 'expense', subType: 'Direct Costs', normalBalance: 'debit' },

  // Operating Expenses (6000 - 6999)
  { code: '6010', name: 'Doctor Fees & Commission Expense', accountType: 'expense', subType: 'Doctor Compensation', normalBalance: 'debit' },
  { code: '6020', name: 'Staff Salaries & Wages Expense', accountType: 'expense', subType: 'Payroll', normalBalance: 'debit' },
  { code: '6030', name: 'Clinic Rent Expense', accountType: 'expense', subType: 'Rent', normalBalance: 'debit' },
  { code: '6040', name: 'Electricity & Water Utilities', accountType: 'expense', subType: 'Utilities', normalBalance: 'debit' },
  { code: '6050', name: 'Equipment Maintenance & Repairs', accountType: 'expense', subType: 'Maintenance', normalBalance: 'debit' },
  { code: '6060', name: 'Marketing & Practice Growth', accountType: 'expense', subType: 'Marketing', normalBalance: 'debit' },
  { code: '6070', name: 'Office Supplies & Administrative Expense', accountType: 'expense', subType: 'Administrative', normalBalance: 'debit' },
  { code: '6080', name: 'Bank & Payment Gateway Charges', accountType: 'expense', subType: 'Financial', normalBalance: 'debit' },
  { code: '6100', name: 'Miscellaneous General Expenses', accountType: 'expense', subType: 'General', normalBalance: 'debit' }
];

export class AccountsService {
  /**
   * Seed standard Chart of Accounts for a clinic if empty or missing system accounts
   */
  async seedDefaultAccounts(clinicId: string, actorId?: string) {
    const existing = await Account.find({ clinicId }).select('code').lean();
    const existingCodes = new Set(existing.map((a) => a.code));

    const toInsert = STANDARD_DEFAULT_ACCOUNTS.filter((acc) => !existingCodes.has(acc.code)).map((acc) => ({
      clinicId: new Types.ObjectId(clinicId),
      code: acc.code,
      name: acc.name,
      accountType: acc.accountType,
      subType: acc.subType,
      normalBalance: acc.normalBalance,
      openingBalancePaise: 0,
      currentBalancePaise: 0,
      currency: 'INR',
      isSystemAccount: true,
      isBankOrCash: Boolean(acc.isBankOrCash),
      isActive: true,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined
    }));

    if (toInsert.length > 0) {
      await Account.insertMany(toInsert);
    }

    return Account.find({ clinicId }).sort({ code: 1 }).lean();
  }

  /**
   * Get Chart of Accounts for clinic (auto-seeds if not present)
   */
  async getChartOfAccounts(clinicId: string) {
    let accounts = await Account.find({ clinicId }).sort({ code: 1 }).lean();
    if (accounts.length === 0) {
      accounts = await this.seedDefaultAccounts(clinicId);
    }
    return accounts;
  }

  /**
   * Create custom account
   */
  async createAccount(clinicId: string, input: CreateAccountDto, actorId?: string) {
    const code = input.code.trim().toUpperCase();
    const existing = await Account.findOne({ clinicId, code }).lean();
    if (existing) {
      throw new Error(`Account code ${code} already exists for this clinic.`);
    }

    const account = await Account.create({
      clinicId: new Types.ObjectId(clinicId),
      code,
      name: input.name.trim(),
      accountType: input.accountType,
      subType: input.subType?.trim(),
      normalBalance: input.normalBalance,
      openingBalancePaise: input.openingBalancePaise ?? 0,
      currentBalancePaise: 0,
      isBankOrCash: Boolean(input.isBankOrCash),
      bankAccountNumberLast4: input.bankAccountNumberLast4,
      bankName: input.bankName,
      ifscCode: input.ifscCode,
      isSystemAccount: false,
      isActive: true,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined
    });

    if (input.openingBalancePaise && input.openingBalancePaise > 0) {
      const chart = await this.getChartOfAccounts(clinicId);
      const equityAcc = chart.find((a) => a.code === '3010') || chart.find((a) => a.accountType === 'equity')!;
      const isDebit = input.normalBalance === 'debit';
      const branch = Types.ObjectId.isValid(clinicId)
        ? await Branch.findOne({ clinicId })
        : await Branch.findOne({ tenantId: clinicId });
      const branchId = String(account.branchId || branch?._id || new Types.ObjectId());

      await this.postJournalEntry(
        clinicId,
        branchId,
        {
          voucherType: 'journal',
          sourceModule: 'opening',
          sourceId: String(account._id),
          sourceNumber: account.code,
          description: `Opening balance for ${account.name}`,
          lines: [
            {
              accountId: String(account._id),
              debitPaise: isDebit ? input.openingBalancePaise : 0,
              creditPaise: isDebit ? 0 : input.openingBalancePaise,
              narration: `Opening balance`
            },
            {
              accountId: String(equityAcc._id),
              debitPaise: isDebit ? 0 : input.openingBalancePaise,
              creditPaise: isDebit ? input.openingBalancePaise : 0,
              narration: `Opening balance offset`
            }
          ]
        },
        actorId
      );

      account.currentBalancePaise = input.openingBalancePaise;
    }

    return account;
  }

  /**
   * Update account
   */
  async updateAccount(clinicId: string, accountId: string, input: UpdateAccountDto, actorId?: string) {
    const account = await Account.findOne({ _id: accountId, clinicId });
    if (!account) {
      throw new Error('Account not found.');
    }

    if (input.name !== undefined) account.name = input.name.trim();
    if (input.subType !== undefined) account.subType = input.subType.trim();
    if (input.isActive !== undefined) account.isActive = input.isActive;
    if (input.bankAccountNumberLast4 !== undefined) account.bankAccountNumberLast4 = input.bankAccountNumberLast4;
    if (input.bankName !== undefined) account.bankName = input.bankName;
    if (input.ifscCode !== undefined) account.ifscCode = input.ifscCode;
    if (actorId) account.updatedBy = new Types.ObjectId(actorId);

    await account.save();
    return account.toObject();
  }

  /**
   * Central Double-Entry Posting Engine
   * Validates: Total Debit == Total Credit, safe integers, idempotent, updates account running balances.
   */
  async postJournalEntry(
    clinicId: string,
    branchId: string,
    input: PostJournalEntryDto,
    actorId?: string,
    session?: ClientSession
  ): Promise<IJournalEntry> {
    // 1. Idempotency check
    if (input.idempotencyKey) {
      const existing = await JournalEntry.findOne({
        clinicId,
        idempotencyKey: input.idempotencyKey
      }).session(session ?? null);
      if (existing) {
        return existing;
      }
    }

    // 2. Validate Lines
    if (!input.lines || input.lines.length < 2) {
      throw new BadRequestError('A double-entry journal transaction requires at least 2 lines (debit & credit).');
    }

    let totalDebitPaise = 0;
    let totalCreditPaise = 0;

    const populatedLines: IJournalLine[] = [];
    const accountsToUpdate: Array<{ account: IAccount; deltaPaise: number }> = [];

    // Fetch account details to verify existence, normal balances, and snapshots
    for (const line of input.lines) {
      const debit = Math.round(Number(line.debitPaise) || 0);
      const credit = Math.round(Number(line.creditPaise) || 0);

      if (debit < 0 || credit < 0) {
        throw new BadRequestError('Debit and credit amounts must be non-negative integers in paise.');
      }
      if (debit === 0 && credit === 0) {
        continue; // skip zero-value lines
      }
      if (debit > 0 && credit > 0) {
        throw new BadRequestError('A single journal line cannot contain both debit and credit amounts.');
      }

      totalDebitPaise += debit;
      totalCreditPaise += credit;

      const account = await Account.findOne({ _id: line.accountId, clinicId }).session(session ?? null);
      if (!account) {
        throw new BadRequestError(`Account with ID ${line.accountId} not found in clinic chart of accounts.`);
      }
      if (!account.isActive) {
        throw new BadRequestError(`Account ${account.code} (${account.name}) is inactive and cannot accept postings.`);
      }

      populatedLines.push({
        accountId: account._id as Types.ObjectId,
        accountCodeSnapshot: account.code,
        accountNameSnapshot: account.name,
        branchId: line.branchId ? new Types.ObjectId(line.branchId) : new Types.ObjectId(branchId),
        debitPaise: debit,
        creditPaise: credit,
        narration: line.narration?.trim()
      });

      // Calculate balance impact on account:
      // Asset & Expense normalBalance is 'debit': Debit increases (+), Credit decreases (-)
      // Liability, Equity, Income normalBalance is 'credit': Credit increases (+), Debit decreases (-)
      let deltaPaise = 0;
      if (account.normalBalance === 'debit') {
        deltaPaise = debit - credit;
      } else {
        deltaPaise = credit - debit;
      }

      accountsToUpdate.push({ account, deltaPaise });
    }

    // 3. Strict Balance Check: Total Debit === Total Credit
    if (totalDebitPaise !== totalCreditPaise) {
      throw new BadRequestError(
        `Unbalanced journal entry rejected! Total Debit (₹${(totalDebitPaise / 100).toFixed(
          2
        )}) must exactly equal Total Credit (₹${(totalCreditPaise / 100).toFixed(2)}).`
      );
    }
    if (totalDebitPaise <= 0) {
      throw new BadRequestError('Journal entry amount must be greater than zero.');
    }

    // 4. Generate sequential journal entry number
    const prefix = input.voucherType
      ? input.voucherType === 'receipt'
        ? 'RV'
        : input.voucherType === 'payment'
        ? 'PV'
        : input.voucherType === 'contra'
        ? 'CV'
        : input.voucherType === 'credit_note'
        ? 'CN'
        : input.voucherType === 'debit_note'
        ? 'DN'
        : 'JE'
      : 'JE';

    const randomSuffix = Math.random().toString(36).substring(2, 8).toUpperCase() + Math.random().toString(36).substring(2, 5).toUpperCase();
    const entryNumber = `${prefix}-${dayjs(input.entryDate || new Date()).format('YYYYMM')}-${randomSuffix}`;

    // 5. Check or assign accounting period
    const entryDate = input.entryDate ? new Date(input.entryDate) : new Date();
    const periodCode = dayjs(entryDate).format('YYYY-MM');
    const period = await AccountingPeriod.findOne({ clinicId, periodCode }).session(session ?? null);

    if (period && period.status === 'locked') {
      throw new BadRequestError(`Accounting period ${periodCode} is locked. Transactions cannot be posted to closed periods.`);
    }

    // 6. Persist Journal Entry
    const [entry] = await JournalEntry.create(
      [
        {
          clinicId: new Types.ObjectId(clinicId),
          branchId: new Types.ObjectId(branchId),
          entryNumber,
          entryDate,
          accountingPeriodId: period?._id,
          periodCode,
          voucherType: input.voucherType ?? 'journal',
          sourceModule: input.sourceModule ?? 'manual',
          sourceModel: input.sourceModel,
          sourceId: input.sourceId ? new Types.ObjectId(input.sourceId) : undefined,
          sourceNumber: input.sourceNumber,
          ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
          description: input.description.trim(),
          lines: populatedLines,
          totalDebitPaise,
          totalCreditPaise,
          isBalanced: true,
          status: 'posted',
          postedAt: new Date(),
          postedById: actorId ? new Types.ObjectId(actorId) : undefined,
          createdBy: actorId ? new Types.ObjectId(actorId) : undefined
        }
      ],
      { session }
    );

    if (!entry) {
      throw new Error('Failed to create journal entry.');
    }

    // 7. Update Running Balances on Accounts
    for (const { account, deltaPaise } of accountsToUpdate) {
      await Account.updateOne(
        { _id: account._id },
        {
          $inc: { currentBalancePaise: deltaPaise },
          $set: { updatedAt: new Date() }
        },
        { session }
      );
    }

    return entry;
  }

  /**
   * Reverse an existing posted Journal Entry
   */
  async reverseJournalEntry(clinicId: string, entryId: string, reason: string, actorId?: string) {
    const entry = await JournalEntry.findOne({ _id: entryId, clinicId });
    if (!entry) {
      throw new Error('Journal entry not found.');
    }
    if (entry.status === 'reversed') {
      throw new Error('Journal entry has already been reversed.');
    }

    // Build inverse lines: Debits become Credits, Credits become Debits
    const inverseLines: PostJournalEntryDto['lines'] = entry.lines.map((line) => ({
      accountId: String(line.accountId),
      debitPaise: line.creditPaise,
      creditPaise: line.debitPaise,
      narration: `Reversal of ${entry.entryNumber}: ${line.narration || ''}`.trim()
    }));

    const reversalEntry = await this.postJournalEntry(
      clinicId,
      String(entry.branchId),
      {
        voucherType: 'journal',
        sourceModule: entry.sourceModule,
        sourceId: String(entry._id),
        sourceNumber: entry.entryNumber,
        description: `Reversal of ${entry.entryNumber}. Reason: ${reason}`,
        lines: inverseLines
      },
      actorId
    );

    entry.status = 'reversed';
    entry.reversedEntryId = reversalEntry._id as Types.ObjectId;
    entry.reversalReason = reason;
    entry.updatedBy = actorId ? new Types.ObjectId(actorId) : undefined;
    await entry.save();

    return { original: entry, reversal: reversalEntry };
  }

  /**
   * Create specialized voucher (Receipt, Payment, Contra, Credit Note, Debit Note)
   */
  async createVoucher(clinicId: string, branchId: string, input: CreateVoucherDto, actorId?: string) {
    const lines = [
      {
        accountId: input.debitAccountId,
        debitPaise: input.amountPaise,
        creditPaise: 0,
        narration: input.description
      },
      {
        accountId: input.creditAccountId,
        debitPaise: 0,
        creditPaise: input.amountPaise,
        narration: input.description
      }
    ];

    return this.postJournalEntry(
      clinicId,
      branchId,
      {
        branchId,
        entryDate: input.date,
        voucherType: input.voucherType,
        sourceModule: 'manual',
        sourceNumber: input.referenceNumber,
        description: input.description,
        lines
      },
      actorId
    );
  }

  /**
   * List journal entries with filters & pagination
   */
  async listJournalEntries(
    clinicId: string,
    filters: {
      branchId?: string;
      voucherType?: string;
      sourceModule?: string;
      periodCode?: string;
      fromDate?: Date;
      toDate?: Date;
      search?: string;
    },
    pagination: PaginationParams
  ) {
    const query: Record<string, unknown> = { clinicId: new Types.ObjectId(clinicId) };

    if (filters.branchId) {
      query.branchId = new Types.ObjectId(filters.branchId);
    }
    if (filters.voucherType) {
      query.voucherType = filters.voucherType;
    }
    if (filters.sourceModule) {
      query.sourceModule = filters.sourceModule;
    }
    if (filters.periodCode) {
      query.periodCode = filters.periodCode;
    }
    if (filters.fromDate || filters.toDate) {
      query.entryDate = {};
      if (filters.fromDate) (query.entryDate as Record<string, unknown>).$gte = filters.fromDate;
      if (filters.toDate) (query.entryDate as Record<string, unknown>).$lte = filters.toDate;
    }
    if (filters.search) {
      query.$text = { $search: filters.search };
    }

    const [items, total] = await Promise.all([
      JournalEntry.find(query)
        .sort({ entryDate: -1, createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      JournalEntry.countDocuments(query)
    ]);

    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  /**
   * Get single journal entry
   */
  async getJournalEntryById(clinicId: string, entryId: string) {
    return JournalEntry.findOne({ _id: entryId, clinicId }).lean();
  }

  /**
   * Account-wise General Ledger with running balance
   */
  async getAccountLedger(
    clinicId: string,
    accountId: string,
    fromDate?: Date,
    toDate?: Date,
    branchId?: string
  ) {
    const account = await Account.findOne({ _id: accountId, clinicId }).lean();
    if (!account) {
      throw new Error('Account not found.');
    }

    const matchQuery: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      'lines.accountId': new Types.ObjectId(accountId),
      status: 'posted'
    };
    if (branchId) {
      matchQuery.branchId = new Types.ObjectId(branchId);
    }

    // 1. Calculate opening balance before fromDate
    let openingBalancePaise = account.openingBalancePaise || 0;
    if (fromDate) {
      const priorEntries = await JournalEntry.find({
        ...matchQuery,
        entryDate: { $lt: fromDate }
      }).select('lines').lean();

      for (const entry of priorEntries) {
        for (const line of entry.lines) {
          if (String(line.accountId) === String(accountId)) {
            if (account.normalBalance === 'debit') {
              openingBalancePaise += line.debitPaise - line.creditPaise;
            } else {
              openingBalancePaise += line.creditPaise - line.debitPaise;
            }
          }
        }
      }
    }

    // 2. Query period entries
    const periodQuery: Record<string, unknown> = { ...matchQuery };
    if (fromDate || toDate) {
      periodQuery.entryDate = {};
      if (fromDate) (periodQuery.entryDate as Record<string, unknown>).$gte = fromDate;
      if (toDate) (periodQuery.entryDate as Record<string, unknown>).$lte = toDate;
    }

    const entries = await JournalEntry.find(periodQuery).sort({ entryDate: 1, createdAt: 1 }).lean();

    let runningBalancePaise = openingBalancePaise;
    let periodTotalDebitPaise = 0;
    let periodTotalCreditPaise = 0;

    const statementLines = [];
    for (const entry of entries) {
      for (const line of entry.lines) {
        if (String(line.accountId) === String(accountId)) {
          periodTotalDebitPaise += line.debitPaise;
          periodTotalCreditPaise += line.creditPaise;

          if (account.normalBalance === 'debit') {
            runningBalancePaise += line.debitPaise - line.creditPaise;
          } else {
            runningBalancePaise += line.creditPaise - line.debitPaise;
          }

          statementLines.push({
            entryId: entry._id,
            entryNumber: entry.entryNumber,
            entryDate: entry.entryDate,
            voucherType: entry.voucherType,
            description: entry.description,
            narration: line.narration,
            debitPaise: line.debitPaise,
            creditPaise: line.creditPaise,
            runningBalancePaise
          });
        }
      }
    }

    return {
      account,
      openingBalancePaise,
      periodTotalDebitPaise,
      periodTotalCreditPaise,
      closingBalancePaise: runningBalancePaise,
      lines: statementLines
    };
  }

  /**
   * Real-time Trial Balance Report
   * Asserts Total Debit == Total Credit
   */
  async getTrialBalance(clinicId: string, asOfDate?: Date, branchId?: string): Promise<TrialBalanceReport> {
    const accounts = await this.getChartOfAccounts(clinicId);

    const matchQuery: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      status: 'posted'
    };
    if (branchId) matchQuery.branchId = new Types.ObjectId(branchId);
    if (asOfDate) matchQuery.entryDate = { $lte: asOfDate };

    // Aggregate debits and credits per account
    const linesAgg = await JournalEntry.aggregate([
      { $match: matchQuery },
      { $unwind: '$lines' },
      {
        $group: {
          _id: '$lines.accountId',
          totalDebitPaise: { $sum: '$lines.debitPaise' },
          totalCreditPaise: { $sum: '$lines.creditPaise' }
        }
      }
    ]);

    const lineMap = new Map<string, { totalDebitPaise: number; totalCreditPaise: number }>();
    for (const item of linesAgg) {
      lineMap.set(String(item._id), {
        totalDebitPaise: item.totalDebitPaise,
        totalCreditPaise: item.totalCreditPaise
      });
    }

    let grandTotalDebitPaise = 0;
    let grandTotalCreditPaise = 0;

    const items = accounts.map((acc) => {
      const activity = lineMap.get(String(acc._id)) || { totalDebitPaise: 0, totalCreditPaise: 0 };

      let netDebit = 0;
      let netCredit = 0;

      if (activity.totalDebitPaise >= activity.totalCreditPaise) {
        netDebit = activity.totalDebitPaise - activity.totalCreditPaise;
      } else {
        netCredit = activity.totalCreditPaise - activity.totalDebitPaise;
      }

      grandTotalDebitPaise += netDebit;
      grandTotalCreditPaise += netCredit;

      return {
        accountId: String(acc._id),
        code: acc.code,
        name: acc.name,
        accountType: acc.accountType,
        debitPaise: netDebit,
        creditPaise: netCredit
      };
    });

    return {
      asOfDate: (asOfDate || new Date()).toISOString(),
      items: items.filter((item) => item.debitPaise > 0 || item.creditPaise > 0),
      totalDebitPaise: grandTotalDebitPaise,
      totalCreditPaise: grandTotalCreditPaise,
      isBalanced: grandTotalDebitPaise === grandTotalCreditPaise
    };
  }

  /**
   * Profit & Loss (Income Statement) Report
   */
  async getProfitAndLoss(
    clinicId: string,
    fromDate: Date,
    toDate: Date,
    branchId?: string
  ): Promise<ProfitAndLossReport> {
    const accounts = await this.getChartOfAccounts(clinicId);

    const matchQuery: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      entryDate: { $gte: fromDate, $lte: toDate },
      status: 'posted'
    };
    if (branchId) matchQuery.branchId = new Types.ObjectId(branchId);

    const linesAgg = await JournalEntry.aggregate([
      { $match: matchQuery },
      { $unwind: '$lines' },
      {
        $group: {
          _id: '$lines.accountId',
          totalDebitPaise: { $sum: '$lines.debitPaise' },
          totalCreditPaise: { $sum: '$lines.creditPaise' }
        }
      }
    ]);

    const activityMap = new Map<string, { totalDebitPaise: number; totalCreditPaise: number }>();
    for (const item of linesAgg) {
      activityMap.set(String(item._id), {
        totalDebitPaise: item.totalDebitPaise,
        totalCreditPaise: item.totalCreditPaise
      });
    }

    const incomeItems = [];
    let totalIncomePaise = 0;

    const cogsItems = [];
    let totalCogsPaise = 0;

    const operatingExpenseItems = [];
    let totalOperatingExpensesPaise = 0;

    for (const acc of accounts) {
      const act = activityMap.get(String(acc._id));
      if (!act) continue;

      if (acc.accountType === 'income') {
        // Income is credited; contra revenue (like discounts) is debited
        const netIncome = act.totalCreditPaise - act.totalDebitPaise;
        if (netIncome !== 0) {
          incomeItems.push({ accountId: String(acc._id), code: acc.code, name: acc.name, amountPaise: netIncome });
          totalIncomePaise += netIncome;
        }
      } else if (acc.accountType === 'expense') {
        const netExpense = act.totalDebitPaise - act.totalCreditPaise;
        if (netExpense !== 0) {
          if (acc.subType === 'COGS' || acc.code.startsWith('50')) {
            cogsItems.push({ accountId: String(acc._id), code: acc.code, name: acc.name, amountPaise: netExpense });
            totalCogsPaise += netExpense;
          } else {
            operatingExpenseItems.push({ accountId: String(acc._id), code: acc.code, name: acc.name, amountPaise: netExpense });
            totalOperatingExpensesPaise += netExpense;
          }
        }
      }
    }

    const grossProfitPaise = totalIncomePaise - totalCogsPaise;
    const netProfitPaise = grossProfitPaise - totalOperatingExpensesPaise;

    return {
      fromDate: fromDate.toISOString(),
      toDate: toDate.toISOString(),
      income: { items: incomeItems, totalPaise: totalIncomePaise },
      cogs: { items: cogsItems, totalPaise: totalCogsPaise },
      grossProfitPaise,
      operatingExpenses: { items: operatingExpenseItems, totalPaise: totalOperatingExpensesPaise },
      netProfitPaise
    };
  }

  /**
   * Balance Sheet Report
   */
  async getBalanceSheet(clinicId: string, asOfDate: Date, branchId?: string): Promise<BalanceSheetReport> {
    const trialBalance = await this.getTrialBalance(clinicId, asOfDate, branchId);
    const tbMap = new Map(trialBalance.items.map((i) => [i.accountId, i]));

    const accounts = await this.getChartOfAccounts(clinicId);

    const currentAssets = [];
    const nonCurrentAssets = [];
    let totalAssetsPaise = 0;

    const currentLiabilities = [];
    const nonCurrentLiabilities = [];
    let totalLiabilitiesPaise = 0;

    const equityItems = [];
    let totalEquityPaise = 0;

    // Calculate Net Profit from start up to asOfDate
    const startOfTime = new Date(0);
    const pnl = await this.getProfitAndLoss(clinicId, startOfTime, asOfDate, branchId);
    const currentPeriodNetProfitPaise = pnl.netProfitPaise;

    for (const acc of accounts) {
      const tb = tbMap.get(String(acc._id));
      const balance = tb ? (acc.normalBalance === 'debit' ? tb.debitPaise - tb.creditPaise : tb.creditPaise - tb.debitPaise) : 0;

      if (acc.accountType === 'asset' && balance !== 0) {
        if (acc.subType === 'Fixed Asset') {
          nonCurrentAssets.push({ accountId: String(acc._id), code: acc.code, name: acc.name, balancePaise: balance });
        } else {
          currentAssets.push({ accountId: String(acc._id), code: acc.code, name: acc.name, balancePaise: balance });
        }
        totalAssetsPaise += balance;
      } else if (acc.accountType === 'liability' && balance !== 0) {
        if (acc.subType === 'Long Term Liability') {
          nonCurrentLiabilities.push({ accountId: String(acc._id), code: acc.code, name: acc.name, balancePaise: balance });
        } else {
          currentLiabilities.push({ accountId: String(acc._id), code: acc.code, name: acc.name, balancePaise: balance });
        }
        totalLiabilitiesPaise += balance;
      } else if (acc.accountType === 'equity') {
        if (balance !== 0) {
          equityItems.push({ accountId: String(acc._id), code: acc.code, name: acc.name, balancePaise: balance });
          totalEquityPaise += balance;
        }
      }
    }

    // Add Net Profit to Equity
    totalEquityPaise += currentPeriodNetProfitPaise;

    const totalLiabilitiesAndEquityPaise = totalLiabilitiesPaise + totalEquityPaise;

    return {
      asOfDate: asOfDate.toISOString(),
      assets: {
        currentAssets,
        nonCurrentAssets,
        totalPaise: totalAssetsPaise
      },
      liabilities: {
        currentLiabilities,
        nonCurrentLiabilities,
        totalPaise: totalLiabilitiesPaise
      },
      equity: {
        items: equityItems,
        retainedEarningsPaise: 0,
        currentPeriodNetProfitPaise,
        totalPaise: totalEquityPaise
      },
      totalLiabilitiesAndEquityPaise,
      isBalanced: totalAssetsPaise === totalLiabilitiesAndEquityPaise
    };
  }

  /**
   * Cashbook Statement
   */
  async getCashbook(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date): Promise<CashbookReport> {
    const cashAccounts = await Account.find({
      clinicId,
      accountType: 'asset',
      $or: [{ subType: 'Cash' }, { isBankOrCash: true, code: { $in: ['1010', '1030'] } }]
    }).lean();

    const cashAccountIds = cashAccounts.map((a) => a._id);

    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    // Opening balance before fromDate
    let openingBalancePaise = cashAccounts.reduce((sum, a) => sum + (a.openingBalancePaise || 0), 0);

    const priorEntries = await JournalEntry.find({
      clinicId,
      ...(branchId ? { branchId } : {}),
      entryDate: { $lt: from },
      'lines.accountId': { $in: cashAccountIds },
      status: 'posted'
    }).select('lines').lean();

    for (const e of priorEntries) {
      for (const line of e.lines) {
        if (cashAccountIds.some((id) => String(id) === String(line.accountId))) {
          openingBalancePaise += line.debitPaise - line.creditPaise;
        }
      }
    }

    // Period entries
    const entries = await JournalEntry.find({
      clinicId,
      ...(branchId ? { branchId } : {}),
      entryDate: { $gte: from, $lte: to },
      'lines.accountId': { $in: cashAccountIds },
      status: 'posted'
    }).sort({ entryDate: 1, createdAt: 1 }).lean();

    let running = openingBalancePaise;
    let totalIn = 0;
    let totalOut = 0;

    const formattedEntries = [];
    for (const e of entries) {
      let inPaise = 0;
      let outPaise = 0;

      for (const line of e.lines) {
        if (cashAccountIds.some((id) => String(id) === String(line.accountId))) {
          inPaise += line.debitPaise;
          outPaise += line.creditPaise;
        }
      }

      running += inPaise - outPaise;
      totalIn += inPaise;
      totalOut += outPaise;

      formattedEntries.push({
        date: e.entryDate,
        entryNumber: e.entryNumber,
        voucherType: e.voucherType,
        sourceModule: e.sourceModule,
        description: e.description,
        inPaise,
        outPaise,
        runningBalancePaise: running
      });
    }

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      openingBalancePaise,
      totalInPaise: totalIn,
      totalOutPaise: totalOut,
      closingBalancePaise: running,
      entries: formattedEntries
    };
  }

  /**
   * Bankbook Statement
   */
  async getBankbook(
    clinicId: string,
    bankAccountId?: string,
    branchId?: string,
    fromDate?: Date,
    toDate?: Date
  ): Promise<BankbookReport> {
    let bankAccount = bankAccountId
      ? await Account.findOne({ _id: bankAccountId, clinicId }).lean()
      : await Account.findOne({ clinicId, accountType: 'asset', subType: 'Bank' }).lean();

    if (!bankAccount) {
      const allAccs = await this.getChartOfAccounts(clinicId);
      bankAccount = allAccs.find((a) => a.code === '1020') || allAccs[0]!;
    }

    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    let openingBalancePaise = bankAccount.openingBalancePaise || 0;

    const priorEntries = await JournalEntry.find({
      clinicId,
      ...(branchId ? { branchId } : {}),
      entryDate: { $lt: from },
      'lines.accountId': bankAccount._id,
      status: 'posted'
    }).select('lines').lean();

    for (const e of priorEntries) {
      for (const line of e.lines) {
        if (String(line.accountId) === String(bankAccount._id)) {
          openingBalancePaise += line.debitPaise - line.creditPaise;
        }
      }
    }

    const entries = await JournalEntry.find({
      clinicId,
      ...(branchId ? { branchId } : {}),
      entryDate: { $gte: from, $lte: to },
      'lines.accountId': bankAccount._id,
      status: 'posted'
    }).sort({ entryDate: 1, createdAt: 1 }).lean();

    let running = openingBalancePaise;
    let totalIn = 0;
    let totalOut = 0;

    const formattedEntries = [];
    for (const e of entries) {
      let depositPaise = 0;
      let withdrawalPaise = 0;

      for (const line of e.lines) {
        if (String(line.accountId) === String(bankAccount._id)) {
          depositPaise += line.debitPaise;
          withdrawalPaise += line.creditPaise;
        }
      }

      running += depositPaise - withdrawalPaise;
      totalIn += depositPaise;
      totalOut += withdrawalPaise;

      formattedEntries.push({
        date: e.entryDate,
        entryNumber: e.entryNumber,
        voucherType: e.voucherType,
        sourceModule: e.sourceModule,
        description: e.description,
        depositPaise,
        withdrawalPaise,
        runningBalancePaise: running
      });
    }

    return {
      bankAccount: {
        id: String(bankAccount._id),
        code: bankAccount.code,
        name: bankAccount.name,
        bankName: bankAccount.bankName,
        last4: bankAccount.bankAccountNumberLast4
      },
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      openingBalancePaise,
      totalInPaise: totalIn,
      totalOutPaise: totalOut,
      closingBalancePaise: running,
      entries: formattedEntries
    };
  }

  /**
   * Financial Periods
   */
  async listPeriods(clinicId: string) {
    let periods = await AccountingPeriod.find({ clinicId }).sort({ startDate: -1 }).lean();
    if (periods.length === 0) {
      // Auto-create current monthly period
      const now = dayjs();
      await AccountingPeriod.create({
        clinicId: new Types.ObjectId(clinicId),
        fiscalYearLabel: `FY ${now.month() >= 3 ? now.year() : now.year() - 1}-${(now.month() >= 3 ? now.year() + 1 : now.year()) % 100}`,
        periodCode: now.format('YYYY-MM'),
        name: now.format('MMMM YYYY'),
        startDate: now.startOf('month').toDate(),
        endDate: now.endOf('month').toDate(),
        status: 'open'
      });
      periods = await AccountingPeriod.find({ clinicId }).sort({ startDate: -1 }).lean();
    }
    return periods;
  }

  async createPeriod(clinicId: string, input: CreatePeriodDto, actorId?: string) {
    const existing = await AccountingPeriod.findOne({ clinicId, periodCode: input.periodCode.toUpperCase() });
    if (existing) {
      throw new Error(`Period ${input.periodCode} already exists.`);
    }

    return AccountingPeriod.create({
      clinicId: new Types.ObjectId(clinicId),
      fiscalYearLabel: input.fiscalYearLabel.trim(),
      periodCode: input.periodCode.trim().toUpperCase(),
      name: input.name.trim(),
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      status: 'open',
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined
    });
  }

  async closePeriod(clinicId: string, periodId: string, status: 'soft_closed' | 'locked', actorId?: string) {
    const period = await AccountingPeriod.findOne({ _id: periodId, clinicId });
    if (!period) throw new Error('Period not found.');

    period.status = status;
    period.closedById = actorId ? new Types.ObjectId(actorId) : undefined;
    period.closedAt = new Date();
    await period.save();
    return period.toObject();
  }

  /**
   * Bank Reconciliations
   */
  async listReconciliations(clinicId: string, branchId?: string) {
    const filter: Record<string, unknown> = { clinicId };
    if (branchId) filter.branchId = branchId;
    return Reconciliation.find(filter).populate('accountId', 'code name').sort({ statementDate: -1 }).lean();
  }

  async createReconciliation(clinicId: string, branchId: string, input: CreateReconciliationDto, actorId?: string) {
    const statementDate = new Date(input.statementDate);
    const bankbook = await this.getBankbook(clinicId, input.accountId, branchId, undefined, statementDate);
    const bookBalancePaise = bankbook.closingBalancePaise;
    const differencePaise = input.statementBalancePaise - bookBalancePaise;

    const count = await Reconciliation.countDocuments({ clinicId });
    const reconciliationNumber = `REC-${dayjs().format('YYYYMM')}-${String(count + 1).padStart(4, '0')}`;

    return Reconciliation.create({
      clinicId: new Types.ObjectId(clinicId),
      branchId: new Types.ObjectId(branchId),
      reconciliationNumber,
      accountId: new Types.ObjectId(input.accountId),
      statementDate,
      statementBalancePaise: input.statementBalancePaise,
      bookBalancePaise,
      differencePaise,
      matchedJournalEntryIds: (input.matchedJournalEntryIds || []).map((id) => new Types.ObjectId(id)),
      notes: input.notes,
      status: differencePaise === 0 ? 'reconciled' : 'in_progress',
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined
    });
  }

  async updateReconciliation(clinicId: string, reconciliationId: string, input: UpdateReconciliationDto, actorId?: string) {
    const rec = await Reconciliation.findOne({ _id: reconciliationId, clinicId });
    if (!rec) throw new Error('Reconciliation record not found.');

    if (input.matchedJournalEntryIds) {
      rec.matchedJournalEntryIds = input.matchedJournalEntryIds.map((id) => new Types.ObjectId(id));
    }
    if (input.notes !== undefined) rec.notes = input.notes;
    if (input.status) {
      rec.status = input.status;
      if (input.status === 'reconciled') {
        rec.reconciledById = actorId ? new Types.ObjectId(actorId) : undefined;
        rec.reconciledAt = new Date();
      }
    }

    await rec.save();
    return rec.toObject();
  }

  /**
   * Backward-compatibility stubs
   */
  async list(tenantId: string, branchId: string, pagination: PaginationParams) {
    return this.listJournalEntries(tenantId, { branchId }, pagination);
  }

  async create(tenantId: string, branchId: string, input: CreateAccountEntryDto, actorId?: string) {
    const accounts = await this.getChartOfAccounts(tenantId);
    const cashAcc = accounts.find((a) => a.code === '1010') || accounts[0]!;
    const incomeAcc = accounts.find((a) => a.code === '4010') || accounts[1]!;

    const amountPaise = Math.round(Number(input.amount) * 100);
    const isDebit = input.entryType === 'debit';

    return this.postJournalEntry(
      tenantId,
      branchId,
      {
        description: input.description || `${input.entryType.toUpperCase()} entry: ${input.accountHead}`,
        lines: [
          {
            accountId: isDebit ? String(cashAcc._id) : String(incomeAcc._id),
            debitPaise: amountPaise,
            creditPaise: 0
          },
          {
            accountId: isDebit ? String(incomeAcc._id) : String(cashAcc._id),
            debitPaise: 0,
            creditPaise: amountPaise
          }
        ]
      },
      actorId
    );
  }
}

export const accountsService = new AccountsService();

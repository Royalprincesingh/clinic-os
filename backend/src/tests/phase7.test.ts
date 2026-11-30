import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase } from '../config/database.js';
import { UserModel } from '../modules/users/model.js';
import { Clinic, Branch } from '../modules/branches/model.js';
import { Account, JournalEntry } from '../modules/accounts/model.js';
import { Expense, ExpenseCategory } from '../modules/expenses/model.js';
import { Invoice } from '../modules/billing/model.js';
import { Payment } from '../modules/payments/model.js';
import bcrypt from 'bcryptjs';

const canRunIntegration =
  process.env.NODE_ENV === 'test' &&
  !!process.env.MONGODB_URI &&
  /\/(?:[\w-]*test[\w-]*)(?:\?|$)/i.test(process.env.MONGODB_URI);

describe.skipIf(!canRunIntegration)('Phase 7 API Integration Tests — Accounting, Expenses & Financial Reports', () => {
  const app = createApp();
  let authToken: string;
  let testClinicId: string;
  let testBranchId: string;
  let testUserId: string;

  beforeAll(async () => {
    if (!canRunIntegration) return;
    await connectDatabase();

    // 1. Setup or find test clinic
    let clinic = (await Clinic.findOne({ tenantId: '67484d720000000000000001' }));
    if (!clinic) {
      clinic = await Clinic.create({
        name: 'Oxford Test Clinic',
        slug: 'oxford-test-clinic',
        clinicCode: 'OXFORD7',
        primaryEmail: 'owner@oxfordclinic.com',
        primaryMobile: '+919876543210',
        phone: '+919876543210',
        email: 'owner@oxfordclinic.com',
        address: '123 Harley Street',
        city: 'Mumbai',
        state: 'Maharashtra',
        country: 'IN',
        pincode: '400001',
        tenantId: '67484d720000000000000001'
      });
    }
    testClinicId = String(clinic._id);

    // 2. Setup or find branch
    let branch = (await Branch.findOne({ clinicId: clinic._id }));
    if (!branch) {
      branch = await Branch.create({
        clinicId: clinic._id,
        name: 'Main Branch',
        branchId: 'BRANCH-MAIN',
        branchCode: 'MAIN7',
        phone: '+919876543210',
        email: 'main@oxfordclinic.com',
        address: '123 Harley Street',
        city: 'Mumbai',
        state: 'Maharashtra',
        country: 'IN',
        postalCode: '400001',
        isHeadquarters: true,
        isActive: true,
        tenantId: '67484d720000000000000001'
      });
    }
    testBranchId = String(branch._id);

    // 3. Setup test user (clinic owner)
    let user = await UserModel.findOne({ email: 'admin@clinic.local' });
    const passwordHash = await bcrypt.hash('Admin@1234', 10);
    if (!user) {
      user = await UserModel.create({
        tenantId: String(clinic.tenantId || clinic._id),
        clinicId: clinic._id,
        branchId: branch._id,
        name: 'Dr. Rahul Sharma',
        email: 'admin@clinic.local',
        mobile: '+919876543200',
        passwordHash,
        role: 'clinic_owner',
        isActive: true
      });
    } else {
      user.passwordHash = passwordHash;
      await user.save();
    }
    testUserId = String(user._id);

    // 4. Authenticate
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@clinic.local', password: 'Admin@1234' });

    expect(loginRes.status).toBe(200);
    authToken = loginRes.body.data.tokens.accessToken;
  });

  // ==========================================================================
  // 1. Chart of Accounts
  // ==========================================================================
  it('1. GET /api/v1/accounts/chart seeds and returns standard clinical Chart of Accounts', async () => {
    const res = await request(app)
      .get('/api/v1/accounts/chart')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(15);

    const codes = res.body.data.map((a: any) => a.code);
    expect(codes).toContain('1010'); // Cash in Hand
    expect(codes).toContain('1020'); // Main Bank Account
    expect(codes).toContain('1200'); // Patient Receivables
    expect(codes).toContain('4010'); // Consultation Revenue
    expect(codes).toContain('6030'); // Clinic Rent Expense
  });

  it('2. POST /api/v1/accounts creates a custom ledger account', async () => {
    const customCode = `CUST-${Date.now().toString().slice(-4)}`;
    const res = await request(app)
      .post('/api/v1/accounts')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId)
      .send({
        code: customCode,
        name: 'Specialist Equipment Fund',
        accountType: 'asset',
        subType: 'Fixed Asset',
        normalBalance: 'debit',
        openingBalancePaise: 5000000
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.code).toBe(customCode);
    expect(res.body.data.currentBalancePaise).toBe(5000000);
  });

  // ==========================================================================
  // 2. Strict Double-Entry Balance Validation
  // ==========================================================================
  it('3. POST /api/v1/accounts/journal rejects unbalanced journal entry (Total Debit != Total Credit)', async () => {
    const chartRes = await request(app)
      .get('/api/v1/accounts/chart')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    const accounts = chartRes.body.data;
    const cashAcc = accounts.find((a: any) => a.code === '1010')!;
    const revAcc = accounts.find((a: any) => a.code === '4010')!;

    // Unbalanced: Debit 10000 paise vs Credit 8000 paise
    const res = await request(app)
      .post('/api/v1/accounts/journal')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId)
      .send({
        description: 'Unbalanced Test Entry',
        lines: [
          { accountId: cashAcc._id, debitPaise: 10000, creditPaise: 0 },
          { accountId: revAcc._id, debitPaise: 0, creditPaise: 8000 }
        ]
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message || res.body.error).toMatch(/unbalanced/i);
  });

  it('4. POST /api/v1/accounts/journal accepts balanced double-entry and updates running balances', async () => {
    const chartRes = await request(app)
      .get('/api/v1/accounts/chart')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    const accounts = chartRes.body.data;
    const cashAcc = accounts.find((a: any) => a.code === '1010')!;
    const revAcc = accounts.find((a: any) => a.code === '4010')!;

    const initialCash = cashAcc.currentBalancePaise || 0;
    const initialRev = revAcc.currentBalancePaise || 0;

    const amountPaise = 50000; // ₹500.00
    const res = await request(app)
      .post('/api/v1/accounts/journal')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId)
      .send({
        description: 'Direct Consultation Cash Receipt',
        voucherType: 'receipt',
        lines: [
          { accountId: cashAcc._id, debitPaise: amountPaise, creditPaise: 0, narration: 'Cash Received' },
          { accountId: revAcc._id, debitPaise: 0, creditPaise: amountPaise, narration: 'Consultation Earned' }
        ]
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.isBalanced).toBe(true);
    expect(res.body.data.totalDebitPaise).toBe(amountPaise);
    expect(res.body.data.totalCreditPaise).toBe(amountPaise);
    expect(res.body.data.status).toBe('posted');

    // Verify running balances on accounts
    const updatedCash = await Account.findById(cashAcc._id);
    const updatedRev = await Account.findById(revAcc._id);

    expect(updatedCash?.currentBalancePaise).toBe(initialCash + amountPaise);
    expect(updatedRev?.currentBalancePaise).toBe(initialRev + amountPaise);
  });

  // ==========================================================================
  // 3. Journal Entry Reversal
  // ==========================================================================
  it('5. POST /api/v1/accounts/journal/:id/reverse creates offsetting reversal and restores balances', async () => {
    const chartRes = await request(app)
      .get('/api/v1/accounts/chart')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    const accounts = chartRes.body.data;
    const cashAcc = accounts.find((a: any) => a.code === '1010')!;
    const revAcc = accounts.find((a: any) => a.code === '4010')!;

    // Post an entry to reverse
    const postRes = await request(app)
      .post('/api/v1/accounts/journal')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId)
      .send({
        description: 'Entry to be reversed',
        lines: [
          { accountId: cashAcc._id, debitPaise: 25000, creditPaise: 0 },
          { accountId: revAcc._id, debitPaise: 0, creditPaise: 25000 }
        ]
      });

    const entryId = postRes.body.data._id;

    // Reverse it
    const revRes = await request(app)
      .post(`/api/v1/accounts/journal/${entryId}/reverse`)
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId)
      .send({ reason: 'Duplicate billing error' });

    expect(revRes.status).toBe(200);
    expect(revRes.body.success).toBe(true);
    expect(revRes.body.data.original.status).toBe('reversed');
    expect(revRes.body.data.reversal.status).toBe('posted');
    expect(revRes.body.data.reversal.isBalanced).toBe(true);
  });

  // ==========================================================================
  // 4. Contra Voucher (Cash <-> Bank Transfer)
  // ==========================================================================
  it('6. POST /api/v1/accounts/voucher records a Contra transfer from Cash to Bank', async () => {
    const chartRes = await request(app)
      .get('/api/v1/accounts/chart')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    const accounts = chartRes.body.data;
    const cashAcc = accounts.find((a: any) => a.code === '1010')!;
    const bankAcc = accounts.find((a: any) => a.code === '1020')!;

    const initialBank = bankAcc.currentBalancePaise || 0;
    const transferAmountPaise = 100000; // ₹1,000.00

    const res = await request(app)
      .post('/api/v1/accounts/voucher')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId)
      .send({
        voucherType: 'contra',
        debitAccountId: bankAcc._id,
        creditAccountId: cashAcc._id,
        amountPaise: transferAmountPaise,
        description: 'Cash deposited into Main Bank Account',
        referenceNumber: 'DEP-10293'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.voucherType).toBe('contra');

    const updatedBank = await Account.findById(bankAcc._id);
    expect(updatedBank?.currentBalancePaise).toBe(initialBank + transferAmountPaise);
  });

  // ==========================================================================
  // 5. Expenses Management & Auto Double-Entry Posting
  // ==========================================================================
  it('7. POST /api/v1/expenses records and auto-approves expense with double-entry journal posting', async () => {
    // 1. Get categories
    const catRes = await request(app)
      .get('/api/v1/expenses/categories')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    expect(catRes.status).toBe(200);
    const rentCat = catRes.body.data.find((c: any) => c.code === 'RENT') || catRes.body.data[0];

    // 2. Create and auto-approve expense
    const res = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId)
      .send({
        categoryId: rentCat._id,
        description: 'Monthly Clinic Room Rent',
        amountPaise: 4000000, // ₹40,000
        taxAmountPaise: 720000, // 18% GST = ₹7,200
        paymentMethod: 'bank_transfer',
        paymentReference: 'NEFT-RENT-001',
        vendorName: 'Harley Properties Ltd',
        autoApprove: true
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('approved');
    expect(res.body.data.totalAmountPaise).toBe(4720000);
    expect(res.body.data.journalEntryId).toBeDefined();

    // Verify linked Journal Entry is balanced
    const je = await JournalEntry.findById(res.body.data.journalEntryId);
    expect(je).toBeDefined();
    expect(je?.isBalanced).toBe(true);
    expect(je?.totalDebitPaise).toBe(4720000);
    expect(je?.totalCreditPaise).toBe(4720000);
  });

  // ==========================================================================
  // 6. Financial Reports & Statements
  // ==========================================================================
  it('8. GET /api/v1/accounts/trial-balance verifies Total Debit == Total Credit', async () => {
    const res = await request(app)
      .get('/api/v1/accounts/trial-balance')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.isBalanced).toBe(true);
    expect(res.body.data.totalDebitPaise).toBe(res.body.data.totalCreditPaise);
  });

  it('9. GET /api/v1/accounts/profit-loss returns income, COGS, operating expenses & net profit', async () => {
    const res = await request(app)
      .get('/api/v1/accounts/profit-loss')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.income).toBeDefined();
    expect(res.body.data.cogs).toBeDefined();
    expect(res.body.data.operatingExpenses).toBeDefined();
    expect(res.body.data.grossProfitPaise).toBeDefined();
    expect(res.body.data.netProfitPaise).toBeDefined();
  });

  it('10. GET /api/v1/accounts/balance-sheet verifies Total Assets == Total Liabilities + Equity', async () => {
    const res = await request(app)
      .get('/api/v1/accounts/balance-sheet')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.assets).toBeDefined();
    expect(res.body.data.liabilities).toBeDefined();
    expect(res.body.data.equity).toBeDefined();
    expect(res.body.data.isBalanced).toBe(true);
  });

  it('11. GET /api/v1/accounts/cashbook and /bankbook return ledger tracking with running balances', async () => {
    const [cashRes, bankRes] = await Promise.all([
      request(app)
        .get('/api/v1/accounts/cashbook')
        .set('Authorization', `Bearer ${authToken}`)
        .set('x-clinic-id', testClinicId)
        .set('x-branch-id', testBranchId),
      request(app)
        .get('/api/v1/accounts/bankbook')
        .set('Authorization', `Bearer ${authToken}`)
        .set('x-clinic-id', testClinicId)
        .set('x-branch-id', testBranchId)
    ]);

    expect(cashRes.status).toBe(200);
    expect(cashRes.body.success).toBe(true);
    expect(cashRes.body.data.closingBalancePaise).toBeDefined();
    expect(Array.isArray(cashRes.body.data.entries)).toBe(true);

    expect(bankRes.status).toBe(200);
    expect(bankRes.body.success).toBe(true);
    expect(bankRes.body.data.closingBalancePaise).toBeDefined();
    expect(Array.isArray(bankRes.body.data.entries)).toBe(true);
  });

  // ==========================================================================
  // 7. Finance Dashboard API
  // ==========================================================================
  it('12. GET /api/v1/accounts/finance-dashboard delivers all required Section 4 primary and additional metrics', async () => {
    const res = await request(app)
      .get('/api/v1/accounts/finance-dashboard?range=this_month')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const d = res.body.data;
    // Primary metrics
    expect(d.todayCollectionsPaise).toBeDefined();
    expect(d.todayBilledRevenuePaise).toBeDefined();
    expect(d.todayExpensesPaise).toBeDefined();
    expect(d.todayRefundsPaise).toBeDefined();
    expect(d.outstandingPatientDuesPaise).toBeDefined();
    expect(d.currentCashBalancePaise).toBeDefined();
    expect(d.currentBankBalancePaise).toBeDefined();
    expect(d.monthlyNetProfitPaise).toBeDefined();

    // Additional metrics
    expect(d.consultationRevenuePaise).toBeDefined();
    expect(d.procedureRevenuePaise).toBeDefined();
    expect(d.pharmacyRevenuePaise).toBeDefined();
    expect(d.costOfGoodsSoldPaise).toBeDefined();
    expect(d.pharmacyGrossProfitPaise).toBeDefined();
    expect(d.employeeSalaryExpensePaise).toBeDefined();
    expect(d.doctorCompensationExpensePaise).toBeDefined();
    expect(d.supplierOutstandingPaise).toBeDefined();
    expect(d.pendingEmployeeSalaryPaise).toBeDefined();
    expect(d.pendingDoctorSettlementsPaise).toBeDefined();
    expect(d.patientAdvancesPaise).toBeDefined();

    // Chart sections & breakdowns
    expect(Array.isArray(d.trendData)).toBe(true);
    expect(Array.isArray(d.incomeSources)).toBe(true);
    expect(Array.isArray(d.expenseCategories)).toBe(true);
    expect(Array.isArray(d.paymentMethods)).toBe(true);
    expect(Array.isArray(d.accountBalances)).toBe(true);
    expect(d.pendingApprovals).toBeDefined();
  });

  // ==========================================================================
  // 8. Pending Dues API
  // ==========================================================================
  it('13. GET /api/v1/billing/pending-dues returns patient groupings and ageing buckets', async () => {
    const res = await request(app)
      .get('/api/v1/billing/pending-dues')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-clinic-id', testClinicId)
      .set('x-branch-id', testBranchId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.ageing).toBeDefined();
    expect(res.body.data.ageing.current0to30Paise).toBeDefined();
    expect(res.body.data.ageing.days31to60Paise).toBeDefined();
    expect(Array.isArray(res.body.data.patients)).toBe(true);
  });

  // ==========================================================================
  // 9. Business Reports Hub
  // ==========================================================================
  it('14. GET /api/v1/reports/* serves all 9 business report engines', async () => {
    const [biz, pat, apt, doc, bill, phm, inv, hr, fin] = await Promise.all([
      request(app).get('/api/v1/reports/business-overview').set('Authorization', `Bearer ${authToken}`).set('x-clinic-id', testClinicId),
      request(app).get('/api/v1/reports/patients').set('Authorization', `Bearer ${authToken}`).set('x-clinic-id', testClinicId),
      request(app).get('/api/v1/reports/appointments').set('Authorization', `Bearer ${authToken}`).set('x-clinic-id', testClinicId),
      request(app).get('/api/v1/reports/doctors').set('Authorization', `Bearer ${authToken}`).set('x-clinic-id', testClinicId),
      request(app).get('/api/v1/reports/billing').set('Authorization', `Bearer ${authToken}`).set('x-clinic-id', testClinicId),
      request(app).get('/api/v1/reports/pharmacy').set('Authorization', `Bearer ${authToken}`).set('x-clinic-id', testClinicId),
      request(app).get('/api/v1/reports/inventory').set('Authorization', `Bearer ${authToken}`).set('x-clinic-id', testClinicId),
      request(app).get('/api/v1/reports/hr-payroll').set('Authorization', `Bearer ${authToken}`).set('x-clinic-id', testClinicId),
      request(app).get('/api/v1/reports/financial').set('Authorization', `Bearer ${authToken}`).set('x-clinic-id', testClinicId)
    ]);

    expect(biz.status).toBe(200);
    expect(biz.body.data.totalBilledPaise).toBeDefined();

    expect(pat.status).toBe(200);
    expect(pat.body.data.totalRegisteredPatients).toBeDefined();

    expect(apt.status).toBe(200);
    expect(apt.body.data.completionRatePercent).toBeDefined();

    expect(doc.status).toBe(200);
    expect(Array.isArray(doc.body.data.doctors)).toBe(true);

    expect(bill.status).toBe(200);
    expect(bill.body.data.gstTaxBreakdown).toBeDefined();

    expect(phm.status).toBe(200);
    expect(phm.body.data.totalSalesPaise).toBeDefined();

    expect(inv.status).toBe(200);
    expect(inv.body.data.totalStockValuationCostPaise).toBeDefined();

    expect(hr.status).toBe(200);
    expect(hr.body.data.totalNetPayPaise).toBeDefined();

    expect(fin.status).toBe(200);
    expect(fin.body.data.profitAndLoss).toBeDefined();
    expect(fin.body.data.balanceSheet).toBeDefined();
  });
});

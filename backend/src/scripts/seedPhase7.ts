import 'dotenv/config';
import mongoose, { Types } from 'mongoose';
import dayjs from 'dayjs';
import { connectDatabase, disconnectDatabase } from '../shared/database.js';
import { accountsService } from '../modules/accounts/service.js';
import { expensesService } from '../modules/expenses/service.js';
import { Account, JournalEntry, AccountingPeriod } from '../modules/accounts/model.js';
import { Expense, ExpenseCategory } from '../modules/expenses/model.js';
import { Invoice } from '../modules/billing/model.js';
import { Payment } from '../modules/payments/model.js';
import { PatientModel } from '../modules/patients/model.js';
import { UserModel } from '../modules/users/model.js';

async function seedPhase7() {
  console.log('Connecting to database...');
  await connectDatabase();

  const clinicId = '67484d720000000000000001';
  const branchId = '67484d720000000000000002';
  const tenantId = clinicId;

  // 1. Get user
  const user = await UserModel.findOne({ email: 'admin@clinic.local' });
  const userId = user ? String(user._id) : undefined;

  console.log('1. Seeding Chart of Accounts...');
  const chart = await accountsService.seedDefaultAccounts(clinicId, userId);
  const accMap = new Map(chart.map((a) => [a.code, a]));

  const cashAcc = accMap.get('1010')!;
  const bankAcc = accMap.get('1020')!;
  const receivablesAcc = accMap.get('1200')!;
  const equityAcc = accMap.get('3010')!;
  const consultRevenueAcc = accMap.get('4010')!;
  const pharmacyRevenueAcc = accMap.get('4020')!;
  const procedureRevenueAcc = accMap.get('4030')!;
  const cogsAcc = accMap.get('5010')!;
  const salaryExpenseAcc = accMap.get('6010')!;
  const doctorCompAcc = accMap.get('6020')!;
  const rentExpenseAcc = accMap.get('6030')!;
  const utilitiesExpenseAcc = accMap.get('6040')!;
  const suppliesExpenseAcc = accMap.get('6050')!;
  const payablesAcc = accMap.get('2010')!;

  console.log('2. Seeding Expense Categories...');
  const categories = await expensesService.seedCategories(clinicId, userId);
  const rentCat = categories.find((c) => c.name.toLowerCase().includes('rent')) || categories[0];
  const utilCat = categories.find((c) => c.name.toLowerCase().includes('utility') || c.name.toLowerCase().includes('utilities')) || categories[0];
  const medCat = categories.find((c) => c.name.toLowerCase().includes('supplies') || c.name.toLowerCase().includes('medical')) || categories[0];

  console.log('3. Seeding Financial Period...');
  await AccountingPeriod.findOneAndUpdate(
    { clinicId, periodCode: 'FY2026-27' },
    {
      clinicId: new Types.ObjectId(clinicId),
      fiscalYearLabel: 'FY 2026-27',
      periodCode: 'FY2026-27',
      name: 'Financial Year 2026-2027',
      startDate: new Date('2026-04-01T00:00:00.000Z'),
      endDate: new Date('2027-03-31T23:59:59.999Z'),
      status: 'open',
      createdBy: userId ? new Types.ObjectId(userId) : undefined
    },
    { upsert: true, new: true }
  );

  console.log('4. Checking existing journal entries...');
  const existingEntries = await JournalEntry.countDocuments({ clinicId });
  if (existingEntries === 0) {
    console.log('Posting initial balanced double-entry journals...');

    // Entry 1: Capital injection (Owner Capital: 10,00,000 INR -> Bank: 8,00,000, Cash: 2,00,000)
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'receipt',
      entryDate: dayjs().subtract(30, 'day').toDate(),
      sourceModule: 'opening',
      sourceId: 'SEED-CAPITAL-01',
      sourceNumber: 'CAP-001',
      description: "Initial Clinic Capital Infusion from Dr. Rahul Sharma",
      lines: [
        { accountId: String(bankAcc._id), debitPaise: 80000000, creditPaise: 0, narration: 'Bank opening capital' },
        { accountId: String(cashAcc._id), debitPaise: 20000000, creditPaise: 0, narration: 'Cash in hand capital' },
        { accountId: String(equityAcc._id), debitPaise: 0, creditPaise: 100000000, narration: "Owner's capital investment" }
      ]
    }, userId);

    // Entry 2: Rent payment via Bank: 45,000 INR
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'payment',
      entryDate: dayjs().subtract(20, 'day').toDate(),
      sourceModule: 'expenses',
      sourceId: 'SEED-RENT-01',
      sourceNumber: 'EXP-RENT-01',
      description: 'Monthly Clinic Premises Rent - 100ft Road',
      lines: [
        { accountId: String(rentExpenseAcc._id), debitPaise: 4500000, creditPaise: 0, narration: 'Rent for clinic premises' },
        { accountId: String(bankAcc._id), debitPaise: 0, creditPaise: 4500000, narration: 'Paid via Bank NEFT' }
      ]
    }, userId);

    // Entry 3: Medical Supplies via Bank: 18,500 INR
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'payment',
      entryDate: dayjs().subtract(15, 'day').toDate(),
      sourceModule: 'expenses',
      sourceId: 'SEED-SUPP-01',
      sourceNumber: 'EXP-SUPP-01',
      description: 'Gloves, Syringes, Disinfectants & Dressing Gauze',
      lines: [
        { accountId: String(suppliesExpenseAcc._id), debitPaise: 1850000, creditPaise: 0, narration: 'Medical consumables' },
        { accountId: String(bankAcc._id), debitPaise: 0, creditPaise: 1850000, narration: 'Vendor payment to MediCorp' }
      ]
    }, userId);

    // Entry 4: Utilities paid in Cash: 6,200 INR
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'payment',
      entryDate: dayjs().subtract(10, 'day').toDate(),
      sourceModule: 'expenses',
      sourceId: 'SEED-UTIL-01',
      sourceNumber: 'EXP-UTIL-01',
      description: 'Clinic Electricity and Water Board bill',
      lines: [
        { accountId: String(utilitiesExpenseAcc._id), debitPaise: 620000, creditPaise: 0, narration: 'BESCOM electricity' },
        { accountId: String(cashAcc._id), debitPaise: 0, creditPaise: 620000, narration: 'Disbursed from cash counter' }
      ]
    }, userId);

    // Entry 5: Consultation Revenue collections: 28,000 INR (18k Cash, 10k UPI)
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'receipt',
      entryDate: dayjs().subtract(5, 'day').toDate(),
      sourceModule: 'billing',
      sourceId: 'SEED-REV-01',
      sourceNumber: 'BILL-REV-01',
      description: 'OPD Consultation Revenue for week 1',
      lines: [
        { accountId: String(cashAcc._id), debitPaise: 1800000, creditPaise: 0, narration: 'Cash consultation collections' },
        { accountId: String(bankAcc._id), debitPaise: 1000000, creditPaise: 0, narration: 'UPI consultation collections' },
        { accountId: String(consultRevenueAcc._id), debitPaise: 0, creditPaise: 2800000, narration: 'Consultation fees earned' }
      ]
    }, userId);

    // Entry 6: Pharmacy Revenue: 34,500 INR with COGS: 20,700 INR
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'receipt',
      entryDate: dayjs().subtract(3, 'day').toDate(),
      sourceModule: 'pharmacy',
      sourceId: 'SEED-PHARM-01',
      sourceNumber: 'PHM-REV-01',
      description: 'Pharmacy OTC and prescription dispensing sales',
      lines: [
        { accountId: String(bankAcc._id), debitPaise: 2450000, creditPaise: 0, narration: 'Card and UPI collections' },
        { accountId: String(cashAcc._id), debitPaise: 1000000, creditPaise: 0, narration: 'Cash counter collections' },
        { accountId: String(pharmacyRevenueAcc._id), debitPaise: 0, creditPaise: 3450000, narration: 'Gross pharmacy sales' }
      ]
    }, userId);

    // Entry 7: Doctor Compensation: 35,000 INR
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'payment',
      entryDate: dayjs().subtract(2, 'day').toDate(),
      sourceModule: 'payroll',
      sourceId: 'SEED-DOCPAY-01',
      sourceNumber: 'DOC-PAY-01',
      description: 'Doctor fee share settlement to Dr. Neha Sharma',
      lines: [
        { accountId: String(doctorCompAcc._id), debitPaise: 3500000, creditPaise: 0, narration: 'Consultation share' },
        { accountId: String(bankAcc._id), debitPaise: 0, creditPaise: 3500000, narration: 'Direct bank transfer' }
      ]
    }, userId);

    // Entry 8: Today's OPD Consultations: 8,500 INR in Cash
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'receipt',
      entryDate: new Date(),
      sourceModule: 'billing',
      sourceId: 'SEED-TODAY-01',
      sourceNumber: 'BILL-TODAY-01',
      description: "Today's OPD patient consultation collections",
      lines: [
        { accountId: String(cashAcc._id), debitPaise: 850000, creditPaise: 0, narration: 'Cash collections at reception' },
        { accountId: String(consultRevenueAcc._id), debitPaise: 0, creditPaise: 850000, narration: 'OPD fees today' }
      ]
    }, userId);

    // Entry 9: Today's Pharmacy sales: 12,000 INR (8,000 UPI, 4,000 Cash)
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'receipt',
      entryDate: new Date(),
      sourceModule: 'pharmacy',
      sourceId: 'SEED-TODAY-02',
      sourceNumber: 'PHM-TODAY-01',
      description: "Today's medicine counter sales",
      lines: [
        { accountId: String(bankAcc._id), debitPaise: 800000, creditPaise: 0, narration: 'UPI payments received' },
        { accountId: String(cashAcc._id), debitPaise: 400000, creditPaise: 0, narration: 'Cash payments received' },
        { accountId: String(pharmacyRevenueAcc._id), debitPaise: 0, creditPaise: 1200000, narration: 'Pharmacy revenue today' }
      ]
    }, userId);

    // Entry 10: Today's petty cash expense: 1,200 INR (Tea, water, sanitation)
    await accountsService.postJournalEntry(clinicId, branchId, {
      voucherType: 'payment',
      entryDate: new Date(),
      sourceModule: 'expenses',
      sourceId: 'SEED-TODAY-03',
      sourceNumber: 'EXP-TODAY-01',
      description: 'Daily pantry, refreshments & cleaning supplies',
      lines: [
        { accountId: String(suppliesExpenseAcc._id), debitPaise: 120000, creditPaise: 0, narration: 'Clinic refreshments & cleaning' },
        { accountId: String(cashAcc._id), debitPaise: 0, creditPaise: 120000, narration: 'Paid from cash counter' }
      ]
    }, userId);

    console.log('✅ 10 balanced double-entry journal entries posted successfully!');
  }

  console.log('5. Seeding Pending Dues Invoices...');
  const patientAarav = await PatientModel.findOne({ uhid: 'PT-000001' });
  const patientSunita = await PatientModel.findOne({ uhid: 'PT-000004' });

  if (patientAarav) {
    await Invoice.findOneAndUpdate(
      { clinicId, invoiceNumber: 'INV-DUE-001' },
      {
        clinicId: new Types.ObjectId(clinicId),
        branchId: new Types.ObjectId(branchId),
        tenantId,
        invoiceNumber: 'INV-DUE-001',
        patientId: patientAarav._id,
        patientName: patientAarav.name,
        patientPhone: patientAarav.mobile,
        items: [
          {
            description: 'Comprehensive Health Checkup Package',
            itemType: 'package',
            quantity: 1,
            unitPricePaise: 500000,
            totalPaise: 500000,
            taxRatePercent: 0,
            taxPaise: 0,
            discountPaise: 0,
            netAmountPaise: 500000
          }
        ],
        subtotalPaise: 500000,
        taxAmountPaise: 0,
        discountAmountPaise: 0,
        totalAmountPaise: 500000,
        paidAmountPaise: 200000,
        dueAmountPaise: 300000,
        paymentStatus: 'partial',
        status: 'issued',
        issueDate: dayjs().subtract(14, 'day').toDate(),
        dueDate: dayjs().add(16, 'day').toDate()
      },
      { upsert: true, new: true }
    );
  }

  if (patientSunita) {
    await Invoice.findOneAndUpdate(
      { clinicId, invoiceNumber: 'INV-DUE-002' },
      {
        clinicId: new Types.ObjectId(clinicId),
        branchId: new Types.ObjectId(branchId),
        tenantId,
        invoiceNumber: 'INV-DUE-002',
        patientId: patientSunita._id,
        patientName: patientSunita.name,
        patientPhone: patientSunita.mobile,
        items: [
          {
            description: 'Pulmonary Function & Spirometry Test',
            itemType: 'procedure',
            quantity: 1,
            unitPricePaise: 450000,
            totalPaise: 450000,
            taxRatePercent: 0,
            taxPaise: 0,
            discountPaise: 0,
            netAmountPaise: 450000
          }
        ],
        subtotalPaise: 450000,
        taxAmountPaise: 0,
        discountAmountPaise: 0,
        totalAmountPaise: 450000,
        paidAmountPaise: 0,
        dueAmountPaise: 450000,
        paymentStatus: 'unpaid',
        status: 'issued',
        issueDate: dayjs().subtract(42, 'day').toDate(),
        dueDate: dayjs().subtract(12, 'day').toDate()
      },
      { upsert: true, new: true }
    );
  }

  console.log('6. Seeding sample registered expenses...');
  const existingExp = await Expense.countDocuments({ clinicId });
  if (existingExp === 0) {
    // Approved Expense 1
    if (utilCat) {
      await Expense.create({
        clinicId: new Types.ObjectId(clinicId),
        branchId: new Types.ObjectId(branchId),
        tenantId,
        expenseNumber: 'EXP-2026-0001',
        title: 'Facility Maintenance & Sanitization',
        categoryId: utilCat._id,
        categoryName: utilCat.name,
        amountPaise: 480000,
        paymentMode: 'bank_transfer',
        disbursedFromAccountId: bankAcc._id,
        expenseAccountId: utilitiesExpenseAcc._id,
        vendorName: 'CleanPro Hygiene Solutions',
        invoiceNumber: 'INV-CP-9921',
        date: dayjs().subtract(4, 'day').toDate(),
        description: 'Quarterly deep cleaning and clinic sanitization',
        status: 'approved',
        approvedBy: userId ? new Types.ObjectId(userId) : undefined,
        approvedAt: new Date()
      });
    }

    // Pending Expense 2 (for pending approvals banner)
    if (medCat) {
      await Expense.create({
        clinicId: new Types.ObjectId(clinicId),
        branchId: new Types.ObjectId(branchId),
        tenantId,
        expenseNumber: 'EXP-2026-0002',
        title: 'X-Ray Calibration & Safety Inspection',
        categoryId: medCat._id,
        categoryName: medCat.name,
        amountPaise: 1250000,
        paymentMode: 'bank_transfer',
        disbursedFromAccountId: bankAcc._id,
        expenseAccountId: suppliesExpenseAcc._id,
        vendorName: 'Apex Bio-Tech Services',
        invoiceNumber: 'APEX-8832',
        date: new Date(),
        description: 'Annual regulatory calibration of diagnostic radiology unit',
        status: 'pending',
        createdBy: userId ? new Types.ObjectId(userId) : undefined
      });
    }
    console.log('✅ Sample expenses seeded!');
  }

  console.log('✨ Phase 7 Financial Data Seeding Complete!');
  await disconnectDatabase();
}

seedPhase7().catch((err) => {
  console.error('Phase 7 Seeding failed:', err);
  process.exit(1);
});

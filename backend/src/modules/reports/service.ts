import mongoose, { Types } from 'mongoose';
import dayjs from 'dayjs';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { SavedReportModel } from './model.js';
import type { GenerateReportDto } from './types.js';
import { Patient } from '../patients/model.js';
const Appointment = (mongoose.models.Appointment as mongoose.Model<any>) || mongoose.model<any>('Appointment', new mongoose.Schema({}, { strict: false }));
import { Doctor } from '../doctors/model.js';
import { Invoice, DoctorRevenue } from '../billing/model.js';
import { Payment, Refund } from '../payments/model.js';
import { Expense } from '../expenses/model.js';
import { PharmacySale } from '../pharmacy/model.js';
import { Medicine, MedicineBatch } from '../inventory/model.js';
const Payslip = (mongoose.models.Payslip as mongoose.Model<any>) || mongoose.model<any>('Payslip', new mongoose.Schema({}, { strict: false }));
import { accountsService } from '../accounts/service.js';

export class ReportsService {
  /**
   * 1. Business Overview Executive KPI Report
   */
  async getBusinessOverview(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    const query: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      createdAt: { $gte: from, $lte: to }
    };
    if (branchId && branchId !== 'all') {
      query.branchId = new Types.ObjectId(branchId);
    }

    // Revenue & Invoices
    const invoiceAgg = await Invoice.aggregate([
      { $match: { ...query, status: { $nin: ['draft', 'cancelled'] } } },
      {
        $group: {
          _id: null,
          totalBilledPaise: { $sum: '$grandTotalPaise' },
          totalPaidPaise: { $sum: '$paidAmountPaise' },
          totalDuePaise: { $sum: '$outstandingAmountPaise' },
          totalDiscountsPaise: { $sum: '$discountAmountPaise' },
          totalTaxPaise: { $sum: '$taxAmountPaise' },
          invoicesCount: { $sum: 1 }
        }
      }
    ]);
    const invData = invoiceAgg[0] || {
      totalBilledPaise: 0,
      totalPaidPaise: 0,
      totalDuePaise: 0,
      totalDiscountsPaise: 0,
      totalTaxPaise: 0,
      invoicesCount: 0
    };

    // Collections
    const paymentQuery = { ...query };
    delete paymentQuery.createdAt;
    paymentQuery.paymentDate = { $gte: from, $lte: to };
    paymentQuery.status = { $in: ['captured', 'settled'] };

    const paymentAgg = await Payment.aggregate([
      { $match: paymentQuery },
      { $group: { _id: null, totalCollectionsPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } }
    ]);
    const totalCollectionsPaise = paymentAgg[0]?.totalCollectionsPaise || 0;

    // Expenses
    const expenseQuery = { ...query };
    delete expenseQuery.createdAt;
    expenseQuery.expenseDate = { $gte: from, $lte: to };
    expenseQuery.status = { $in: ['approved', 'paid'] };

    const expenseAgg = await Expense.aggregate([
      { $match: expenseQuery },
      { $group: { _id: null, totalExpensesPaise: { $sum: '$totalAmountPaise' }, count: { $sum: 1 } } }
    ]);
    const totalExpensesPaise = expenseAgg[0]?.totalExpensesPaise || 0;

    // Refunds
    const refundAgg = await Refund.aggregate([
      { $match: { ...query, status: 'completed' } },
      { $group: { _id: null, totalRefundsPaise: { $sum: '$refundAmountPaise' }, count: { $sum: 1 } } }
    ]);
    const totalRefundsPaise = refundAgg[0]?.totalRefundsPaise || 0;

    // Net Cash Flow = Collections - Expenses - Refunds
    const netCashFlowPaise = totalCollectionsPaise - totalExpensesPaise - totalRefundsPaise;

    // Patient visits
    const aptAgg = await Appointment.aggregate([
      { $match: { ...query, status: 'completed' } },
      {
        $group: {
          _id: null,
          totalVisits: { $sum: 1 },
          uniquePatients: { $addToSet: '$patientId' }
        }
      }
    ]);
    const totalVisits = aptAgg[0]?.totalVisits || 0;
    const uniquePatientsCount = aptAgg[0]?.uniquePatients?.length || 0;

    // Net Profit from Double-Entry P&L
    const pnl = await accountsService.getProfitAndLoss(clinicId, from, to, branchId);

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      totalBilledPaise: invData.totalBilledPaise,
      totalCollectionsPaise,
      totalExpensesPaise,
      totalRefundsPaise,
      netCashFlowPaise,
      netProfitPaise: pnl.netProfitPaise,
      grossProfitPaise: pnl.grossProfitPaise,
      invoicesCount: invData.invoicesCount,
      averageInvoiceValuePaise: invData.invoicesCount > 0 ? Math.round(invData.totalBilledPaise / invData.invoicesCount) : 0,
      totalDiscountsPaise: invData.totalDiscountsPaise,
      totalTaxPaise: invData.totalTaxPaise,
      outstandingDuePaise: invData.totalDuePaise,
      totalVisits,
      uniquePatientsCount
    };
  }

  /**
   * 2. Patient Demographics & Analytics Report
   */
  async getPatientReport(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    const clinicQuery = { clinicId: new Types.ObjectId(clinicId) };

    const totalPatients = await Patient.countDocuments(clinicQuery);
    const newPatients = await Patient.countDocuments({
      ...clinicQuery,
      createdAt: { $gte: from, $lte: to }
    });

    // Gender breakdown
    const genderAgg = await Patient.aggregate([
      { $match: clinicQuery },
      { $group: { _id: { $ifNull: ['$gender', 'Unknown'] }, count: { $sum: 1 } } }
    ]);

    // Age distribution
    const patients = await Patient.find(clinicQuery).select('age dateOfBirth').lean();
    const ageBuckets = { '0-18': 0, '19-35': 0, '36-50': 0, '51-65': 0, '65+': 0, 'Unknown': 0 };

    for (const p of patients) {
      let age = p.age;
      if (!age && p.dateOfBirth) {
        age = dayjs().diff(dayjs(p.dateOfBirth), 'year');
      }
      if (age === undefined || age === null) {
        ageBuckets['Unknown']++;
      } else if (age <= 18) {
        ageBuckets['0-18']++;
      } else if (age <= 35) {
        ageBuckets['19-35']++;
      } else if (age <= 50) {
        ageBuckets['36-50']++;
      } else if (age <= 65) {
        ageBuckets['51-65']++;
      } else {
        ageBuckets['65+']++;
      }
    }

    // Top patients by billed revenue
    const topPatients = await Invoice.aggregate([
      {
        $match: {
          clinicId: new Types.ObjectId(clinicId),
          status: { $nin: ['draft', 'cancelled'] },
          createdAt: { $gte: from, $lte: to }
        }
      },
      {
        $group: {
          _id: '$patientId',
          patientName: { $first: '$patientNameSnapshot' },
          totalBilledPaise: { $sum: '$grandTotalPaise' },
          totalPaidPaise: { $sum: '$paidAmountPaise' },
          outstandingPaise: { $sum: '$outstandingAmountPaise' },
          invoicesCount: { $sum: 1 }
        }
      },
      { $sort: { totalBilledPaise: -1 } },
      { $limit: 10 }
    ]);

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      totalRegisteredPatients: totalPatients,
      newRegistrationsInPeriod: newPatients,
      genderDistribution: genderAgg.map((g) => ({ gender: g._id, count: g.count })),
      ageDistribution: Object.entries(ageBuckets).map(([bucket, count]) => ({ bucket, count })),
      topPatients
    };
  }

  /**
   * 3. Appointment & OPD Utilization Report
   */
  async getAppointmentReport(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    const query: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      appointmentDate: { $gte: from, $lte: to }
    };
    if (branchId && branchId !== 'all') {
      query.branchId = new Types.ObjectId(branchId);
    }

    // Status breakdown
    const statusAgg = await Appointment.aggregate([
      { $match: query },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    // Booking source / channel breakdown
    const channelAgg = await Appointment.aggregate([
      { $match: query },
      { $group: { _id: { $ifNull: ['$source', 'front_desk'] }, count: { $sum: 1 } } }
    ]);

    // Total counts
    let totalAppointments = 0;
    let completed = 0;
    let cancelled = 0;
    let noShow = 0;

    for (const s of statusAgg) {
      totalAppointments += s.count;
      if (s._id === 'completed') completed = s.count;
      if (s._id === 'cancelled') cancelled = s.count;
      if (s._id === 'no_show') noShow = s.count;
    }

    const completionRate = totalAppointments > 0 ? Math.round((completed / totalAppointments) * 100) : 0;
    const cancellationRate = totalAppointments > 0 ? Math.round((cancelled / totalAppointments) * 100) : 0;

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      totalAppointments,
      completedCount: completed,
      cancelledCount: cancelled,
      noShowCount: noShow,
      completionRatePercent: completionRate,
      cancellationRatePercent: cancellationRate,
      statusBreakdown: statusAgg.map((s: any) => ({ status: s._id, count: s.count })),
      sourceBreakdown: channelAgg.map((c: any) => ({ channel: c._id, count: c.count }))
    };
  }

  /**
   * 4. Doctor Performance & Revenue Share Report
   */
  async getDoctorReport(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    const doctors = await Doctor.find({ clinicId: new Types.ObjectId(clinicId), isActive: true })
      .populate('userId', 'name email mobile')
      .lean();

    const query: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      createdAt: { $gte: from, $lte: to },
      status: { $nin: ['draft', 'cancelled'] }
    };
    if (branchId && branchId !== 'all') {
      query.branchId = new Types.ObjectId(branchId);
    }

    // Revenue per doctor from invoices
    const revAgg = await Invoice.aggregate([
      { $match: { ...query, doctorId: { $exists: true, $ne: null } } },
      {
        $group: {
          _id: '$doctorId',
          doctorName: { $first: '$doctorNameSnapshot' },
          totalBilledPaise: { $sum: '$grandTotalPaise' },
          totalCollectedPaise: { $sum: '$paidAmountPaise' },
          totalInvoices: { $sum: 1 }
        }
      }
    ]);
    const revMap = new Map(revAgg.map((r) => [String(r._id), r]));

    // Appointments per doctor
    const aptAgg = await Appointment.aggregate([
      {
        $match: {
          clinicId: new Types.ObjectId(clinicId),
          appointmentDate: { $gte: from, $lte: to },
          ...(branchId && branchId !== 'all' ? { branchId: new Types.ObjectId(branchId) } : {})
        }
      },
      {
        $group: {
          _id: '$doctorId',
          totalAppointments: { $sum: 1 },
          completedAppointments: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          }
        }
      }
    ]);
    const aptMap = new Map<string, any>(aptAgg.map((a: any) => [String(a._id), a]));

    const doctorReports = doctors.map((doc: any) => {
      const docId = String(doc._id);
      const rev = revMap.get(docId) || { totalBilledPaise: 0, totalCollectedPaise: 0, totalInvoices: 0 };
      const apt = aptMap.get(docId) || { totalAppointments: 0, completedAppointments: 0 };

      const name = doc.name || (doc.userId as any)?.name || 'Dr. Doctor';
      const spec = (doc.specializations && doc.specializations.length > 0) ? doc.specializations.join(', ') : 'General Practice';

      return {
        doctorId: docId,
        doctorName: name,
        specialization: spec,
        department: doc.doctorCode || 'OPD',
        consultationsCount: apt.completedAppointments,
        totalAppointments: apt.totalAppointments,
        totalBilledPaise: rev.totalBilledPaise,
        totalCollectedPaise: rev.totalCollectedPaise,
        invoicesCount: rev.totalInvoices
      };
    });

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      doctors: doctorReports.sort((a, b) => b.totalBilledPaise - a.totalBilledPaise)
    };
  }

  /**
   * 5. Billing & Invoicing Register Report
   */
  async getBillingReport(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    const query: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      createdAt: { $gte: from, $lte: to }
    };
    if (branchId && branchId !== 'all') {
      query.branchId = new Types.ObjectId(branchId);
    }

    // Totals by invoice type
    const byType = await Invoice.aggregate([
      { $match: { ...query, status: { $nin: ['draft', 'cancelled'] } } },
      {
        $group: {
          _id: '$invoiceType',
          count: { $sum: 1 },
          totalBilledPaise: { $sum: '$grandTotalPaise' },
          totalPaidPaise: { $sum: '$paidAmountPaise' },
          totalDuePaise: { $sum: '$outstandingAmountPaise' }
        }
      }
    ]);

    // Payment collection modes
    const paymentQuery = { ...query };
    delete paymentQuery.createdAt;
    paymentQuery.paymentDate = { $gte: from, $lte: to };
    paymentQuery.status = { $in: ['captured', 'settled'] };

    const byMode = await Payment.aggregate([
      { $match: paymentQuery },
      {
        $group: {
          _id: '$paymentMethod',
          count: { $sum: 1 },
          totalAmountPaise: { $sum: '$amountPaise' }
        }
      },
      { $sort: { totalAmountPaise: -1 } }
    ]);

    // Tax Breakdown (CGST, SGST, IGST)
    const invoices = await Invoice.find({
      ...query,
      status: { $nin: ['draft', 'cancelled'] }
    }).select('items grandTotalPaise taxAmountPaise discountAmountPaise').lean();

    let totalCgstPaise = 0;
    let totalSgstPaise = 0;
    let totalIgstPaise = 0;
    let totalTaxPaise = 0;
    let totalDiscountPaise = 0;
    let grandTotalPaise = 0;

    for (const inv of invoices as any[]) {
      grandTotalPaise += inv.grandTotalPaise || 0;
      totalTaxPaise += inv.taxAmountPaise || 0;
      totalDiscountPaise += inv.discountAmountPaise || 0;

      for (const item of inv.items || []) {
        totalCgstPaise += item.cgstAmountPaise || 0;
        totalSgstPaise += item.sgstAmountPaise || 0;
        totalIgstPaise += item.igstAmountPaise || 0;
      }
    }

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      grandTotalPaise,
      totalTaxPaise,
      totalDiscountPaise,
      gstTaxBreakdown: {
        cgstPaise: totalCgstPaise,
        sgstPaise: totalSgstPaise,
        igstPaise: totalIgstPaise,
        totalGstPaise: totalTaxPaise
      },
      byInvoiceType: byType.map((t) => ({
        type: t._id,
        count: t.count,
        billedPaise: t.totalBilledPaise,
        paidPaise: t.totalPaidPaise,
        duePaise: t.totalDuePaise
      })),
      byPaymentMode: byMode.map((m: any) => ({
        method: m._id,
        count: m.count,
        amountPaise: m.totalAmountPaise
      }))
    };
  }

  /**
   * 6. Pharmacy Sales & Dispensing Profitability Report
   */
  async getPharmacyReport(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    const query: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      createdAt: { $gte: from, $lte: to },
      status: 'completed'
    };
    if (branchId && branchId !== 'all') {
      query.branchId = new Types.ObjectId(branchId);
    }

    const sales = await PharmacySale.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalSalesPaise: { $sum: '$grandTotalPaise' },
          totalTaxPaise: { $sum: '$taxAmountPaise' },
          totalDiscountsPaise: { $sum: '$discountAmountPaise' },
          salesCount: { $sum: 1 }
        }
      }
    ]);
    const summary = sales[0] || { totalSalesPaise: 0, totalTaxPaise: 0, totalDiscountsPaise: 0, salesCount: 0 };

    // Fetch COGS from double-entry PnL
    const pnl = await accountsService.getProfitAndLoss(clinicId, from, to, branchId);
    const cogsPaise = pnl.cogs.totalPaise;
    const grossProfitPaise = Math.max(0, summary.totalSalesPaise - cogsPaise);
    const grossMarginPercent = summary.totalSalesPaise > 0 ? Math.round((grossProfitPaise / summary.totalSalesPaise) * 100) : 0;

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      totalSalesPaise: summary.totalSalesPaise,
      cogsPaise,
      grossProfitPaise,
      grossMarginPercent,
      salesCount: summary.salesCount,
      averageSaleValuePaise: summary.salesCount > 0 ? Math.round(summary.totalSalesPaise / summary.salesCount) : 0,
      totalDiscountsPaise: summary.totalDiscountsPaise,
      totalTaxPaise: summary.totalTaxPaise
    };
  }

  /**
   * 7. Inventory & Stock Valuation Report
   */
  async getInventoryReport(clinicId: string, branchId?: string) {
    const query: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId)
    };
    if (branchId && branchId !== 'all') {
      query.branchId = new Types.ObjectId(branchId);
    }

    const [totalMedicines, batches] = await Promise.all([
      Medicine.countDocuments({ clinicId: new Types.ObjectId(clinicId), isActive: true }),
      MedicineBatch.find({ ...query, availableQuantity: { $gt: 0 } }).lean()
    ]);

    let totalStockValuationCostPaise = 0;
    let totalStockValuationMrpPaise = 0;
    let lowStockCount = 0;
    let nearExpiryCount = 0;
    let expiredCount = 0;

    const now = dayjs();
    const thirtyDaysLater = now.add(30, 'day').toDate();

    for (const b of batches as any[]) {
      const qty = b.availableQuantity || 0;
      const cost = b.purchaseRatePaise || b.purchaseRate || 0;
      const mrp = b.mrpPaise || b.mrp || cost;

      totalStockValuationCostPaise += qty * cost;
      totalStockValuationMrpPaise += qty * mrp;

      if (b.expiryDate) {
        const exp = dayjs(b.expiryDate);
        if (exp.isBefore(now)) {
          expiredCount++;
        } else if (exp.isBefore(thirtyDaysLater)) {
          nearExpiryCount++;
        }
      }
    }

    return {
      asOfDate: new Date().toISOString(),
      totalActiveMedicines: totalMedicines,
      totalActiveBatches: batches.length,
      totalStockValuationCostPaise,
      totalStockValuationMrpPaise,
      potentialProfitMarginPaise: Math.max(0, totalStockValuationMrpPaise - totalStockValuationCostPaise),
      nearExpiryBatchesCount: nearExpiryCount,
      expiredBatchesCount: expiredCount
    };
  }

  /**
   * 8. HR & Payroll Disbursements Report
   */
  async getHrPayrollReport(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    const query: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      createdAt: { $gte: from, $lte: to }
    };
    if (branchId && branchId !== 'all') {
      query.branchId = new Types.ObjectId(branchId);
    }

    const payslips = await Payslip.find(query)
      .populate('employeeId', 'firstName lastName employeeCode department designation')
      .lean();

    let totalGrossPayPaise = 0;
    let totalDeductionsPaise = 0;
    let totalNetPayPaise = 0;
    let totalTdsPaise = 0;

    const list = payslips.map((p: any) => {
      totalGrossPayPaise += p.grossAmountPaise || 0;
      totalDeductionsPaise += p.deductionsAmountPaise || 0;
      totalNetPayPaise += p.netAmountPaise || 0;
      totalTdsPaise += p.taxDeductionPaise || 0;

      const emp = p.employeeId;
      return {
        payslipId: p._id,
        payslipNumber: p.payslipNumber,
        employeeName: emp ? `${emp.firstName} ${emp.lastName}` : 'Employee',
        employeeCode: emp?.employeeCode || '',
        department: emp?.department || 'Operations',
        designation: emp?.designation || '',
        period: p.periodCode || p.month,
        grossPaise: p.grossAmountPaise || 0,
        deductionsPaise: p.deductionsAmountPaise || 0,
        netPayPaise: p.netAmountPaise || 0,
        status: p.status
      };
    });

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      totalGrossPayPaise,
      totalDeductionsPaise,
      totalNetPayPaise,
      totalTdsPaise,
      payslipsCount: payslips.length,
      payslips: list
    };
  }

  /**
   * 9. Financial Statements Report (P&L, Balance Sheet, Trial Balance)
   */
  async getFinancialReport(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    const [pnl, balanceSheet, trialBalance] = await Promise.all([
      accountsService.getProfitAndLoss(clinicId, from, to, branchId),
      accountsService.getBalanceSheet(clinicId, to, branchId),
      accountsService.getTrialBalance(clinicId, to, branchId)
    ]);

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
      profitAndLoss: pnl,
      balanceSheet,
      trialBalance
    };
  }

  /**
   * GST Report: Aggregated HSN/SAC summary, taxable value, CGST, SGST, IGST, B2B vs B2C
   */
  async getGstReport(clinicId: string, branchId?: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate || dayjs().startOf('month').toDate();
    const to = toDate || dayjs().endOf('month').toDate();

    const query: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      invoiceDate: { $gte: from, $lte: to },
      status: { $nin: ['draft', 'cancelled'] }
    };
    if (branchId && branchId !== 'all') {
      query.branchId = new Types.ObjectId(branchId);
    }

    const invoices = await Invoice.find(query).lean();

    let totalTaxablePaise = 0;
    let totalCgstPaise = 0;
    let totalSgstPaise = 0;
    let totalIgstPaise = 0;
    let totalTaxPaise = 0;
    let b2bInvoicesCount = 0;
    let b2cInvoicesCount = 0;

    const hsnMap = new Map<string, {
      hsnSacCode: string;
      description: string;
      taxRatePercent: number;
      taxableAmountPaise: number;
      cgstAmountPaise: number;
      sgstAmountPaise: number;
      igstAmountPaise: number;
      totalTaxPaise: number;
      count: number;
    }>();

    for (const inv of invoices) {
      if (inv.patientGstin) {
        b2bInvoicesCount++;
      } else {
        b2cInvoicesCount++;
      }

      for (const item of (inv.items || [])) {
        const code = item.hsnSacCode || '999312';
        const rate = (item.taxRateBps || 0) / 100;
        const taxable = item.taxableAmountPaise || 0;
        const cgst = item.cgstAmountPaise || 0;
        const sgst = item.sgstAmountPaise || 0;
        const igst = item.igstAmountPaise || 0;
        const tax = cgst + sgst + igst;

        totalTaxablePaise += taxable;
        totalCgstPaise += cgst;
        totalSgstPaise += sgst;
        totalIgstPaise += igst;
        totalTaxPaise += tax;

        const current = hsnMap.get(code) || {
          hsnSacCode: code,
          description: item.description || 'Clinical / Healthcare Service',
          taxRatePercent: rate,
          taxableAmountPaise: 0,
          cgstAmountPaise: 0,
          sgstAmountPaise: 0,
          igstAmountPaise: 0,
          totalTaxPaise: 0,
          count: 0
        };

        current.taxableAmountPaise += taxable;
        current.cgstAmountPaise += cgst;
        current.sgstAmountPaise += sgst;
        current.igstAmountPaise += igst;
        current.totalTaxPaise += tax;
        current.count += item.quantity || 1;

        hsnMap.set(code, current);
      }
    }

    return {
      summary: {
        totalInvoices: invoices.length,
        b2bInvoicesCount,
        b2cInvoicesCount,
        totalTaxablePaise,
        totalCgstPaise,
        totalSgstPaise,
        totalIgstPaise,
        totalTaxPaise
      },
      hsnSummary: Array.from(hsnMap.values())
    };
  }

  /**
   * Backward-compatibility stubs
   */
  async list(tenantId: string, branchId: string, pagination: PaginationParams) {
    const filter = { tenantId, branchId, archivedAt: null };
    const [items, total] = await Promise.all([
      SavedReportModel.find(filter).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      SavedReportModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async generate(tenantId: string, branchId: string, input: GenerateReportDto, actorId?: string) {
    return SavedReportModel.create({
      ...input,
      dateFrom: new Date(input.dateFrom),
      dateTo: new Date(input.dateTo),
      tenantId,
      branchId,
      createdBy: actorId
    });
  }
}

export const reportsService = new ReportsService();

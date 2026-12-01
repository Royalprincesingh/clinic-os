import {needsInvoiceReview} from './invoiceIntegrity.js';
import {hasGstRegistration,withoutCollectedGst} from './gstPolicy.js';
import {getBillingConfig} from '../settings/billingConfig.js';
import { ClinicSettingsModel } from '../settings/model.js';
import { a5PrintService } from '../../services/print/a5PrintService.js';
import { Medicine } from '../inventory/model.js';
import {consumeInvoiceStock} from '../pharmacy/stock.js';
import { Clinic } from '../branches/model.js';
import { NotFoundError, BadRequestError, ConflictError, ForbiddenError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { generateInvoiceNumber as utilGenerateInvoiceNumber } from '@clinic-os/utilities';
import { calculateLineItem, calculateInvoiceTotals, validateMoneyAmounts, amountInWords } from '@clinic-os/utilities';
import {
  InvoiceModel, InvoiceSnapshotModel, InvoiceSequenceModel,
  PaymentAllocationModel, PaymentReceiptModel,
  RefundRequestModel, CreditNoteModel,
  PatientAdvanceModel, AdvanceAllocationModel,
  CashSessionModel, CashMovementModel, CashClosingModel,
  PrintSettingModel, PrintTemplateModel,
  PaymentGatewayOrderModel, WebhookEventModel, IdempotencyRecordModel,
  JournalEntryModel, JournalLineModel, DoctorRevenueModel
} from './model.js';
import { PaymentModel } from '../payments/model.js';
import { ClinicServiceModel as ServiceModel } from '../services/model.js';
import { DoctorModel } from '../doctors/model.js';
import { PatientModel } from '../patients/model.js';
import { createAuditLog } from '../../shared/audit.js';
import mongoose, { Types } from 'mongoose';
import dayjs from 'dayjs';

async function ensureTransactionSupport(){
  const hello=await mongoose.connection.db?.admin().command({hello:1});
  if(!hello?.setName&&hello?.msg!=='isdbgrid')throw new ConflictError('Billing requires a MongoDB replica set. Configure and restart the database before saving or finalizing bills.');
}

export class BillingService {
  // ============================================================================
  // Invoice Number Generation (atomic, concurrent-safe)
  // ============================================================================
  async generateInvoiceNumber(clinicId: string, branchId?: string, options?: { entityType?: string; prefix?: string; financialYear?: string; padding?: number }): Promise<string> {
    const entityType = options?.entityType ?? 'invoice';
    const filter={clinicId,branchId:branchId??null,entityType};
    const sequence=await InvoiceSequenceModel.findOneAndUpdate(filter,{$inc:{currentValue:1},$setOnInsert:{prefix:options?.prefix??'INV',suffix:'',separator:'-',paddingLength:options?.padding??5,resetPolicy:'never',isActive:true}},{upsert:true,new:true,setDefaultsOnInsert:false,runValidators:true});
    if(!sequence||!sequence.isActive)throw new ConflictError('Invoice sequence disabled');
    const fy=options?.financialYear??(dayjs().month()>=3?`${dayjs().year()}-${String(dayjs().year()+1).slice(-2)}`:`${dayjs().year()-1}-${String(dayjs().year()).slice(-2)}`);
    return utilGenerateInvoiceNumber(sequence.currentValue,{prefix:sequence.prefix,financialYear:fy,padding:sequence.paddingLength});
  }

  // ============================================================================
  // Calculate invoice (server-side validation, never trust frontend)
  // ============================================================================
  async calculateInvoice(clinicId: string, branchId: string, input: {
    items: Array<{
      serviceId?: string;
      medicineId?: string;
      itemType: string;
      description: string;
      quantity: number;
      unitPricePaise: number;
      discountType?: 'none' | 'flat' | 'percent';
      discountValue?: number;
      taxRateBps?: number;
      isTaxInclusive?: boolean;
      cgstRateBps?: number;
      sgstRateBps?: number;
      igstRateBps?: number;
      hsnSacCode?: string;
      doctorId?: string;
    }>;
    invoiceLevelDiscountType?: 'none' | 'flat' | 'percent';
    invoiceLevelDiscountValue?: number;
    roundOffPaise?: number;
  }) {
    const lineItems: any[] = [];
    if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 100) throw new BadRequestError('Add between 1 and 100 billing items');
    if (input.invoiceLevelDiscountValue != null && (!Number.isSafeInteger(input.invoiceLevelDiscountValue) || input.invoiceLevelDiscountValue < 0)) throw new BadRequestError('Invalid discount');
    const clinic=await Clinic.findById(clinicId).select('gstin').lean();
    if(!clinic)throw new NotFoundError('Clinic profile');
    const gstRegistered=hasGstRegistration(clinic.gstin);
    for (const item of input.items) {
      if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 10000 || !Number.isSafeInteger(item.unitPricePaise) || item.unitPricePaise < 0) throw new BadRequestError('Invalid quantity or price');
      if (item.itemType === 'medicine') {
        if (!item.medicineId || !Types.ObjectId.isValid(item.medicineId)) throw new BadRequestError('Select a medicine from the catalogue');
        const medicine=await Medicine.findOne({_id:item.medicineId,clinicId,status:'active'}).lean();
        if(!medicine)throw new NotFoundError('Active medicine');
        if(medicine.prescriptionRequired || !['OTC','Consumable'].includes(medicine.regulatorySchedule)) throw new BadRequestError('Prescription-controlled sales are not enabled');
        item.description=medicine.name;
        item.unitPricePaise=medicine.defaultSellingPricePaise;
        item.taxRateBps=Math.round(medicine.gstRatePercent*100);
        item.isTaxInclusive=true;
        item.hsnSacCode=medicine.hsnCode;
      } else if (item.serviceId) {
        const service=await ServiceModel.findOne({_id:item.serviceId,clinicId,isActive:true,$or:[{branchId},{branchId:null}]}).lean();
        if(!service)throw new NotFoundError('Active service');
        item.description=service.name;
        item.unitPricePaise=service.basePricePaise;
        item.taxRateBps=service.taxRateBps;
        item.isTaxInclusive=service.isTaxInclusive;
        item.hsnSacCode=service.sacHsnCode;
      } else throw new BadRequestError('Select a valid service or medicine');
      if(!gstRegistered)Object.assign(item,withoutCollectedGst());
      const rate=item.taxRateBps??0;
      const cgst=item.cgstRateBps??0,sgst=item.sgstRateBps??0,igst=item.igstRateBps??0;
      if (![rate,cgst,sgst,igst].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=10000) || cgst+sgst+igst!==rate || (igst>0&&(cgst>0||sgst>0)) || cgst!==sgst) throw new BadRequestError('Select a valid GST breakdown');
      if(rate>0){
        if((input.invoiceLevelDiscountValue??0)>0)throw new BadRequestError('Invoice-level discount on taxable items is not enabled until tax allocation is verified');
      }
      const calc = calculateLineItem({
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        discountType: item.discountType,
        discountValue: item.discountValue,
        taxRateBps: item.taxRateBps,
        isTaxInclusive: item.isTaxInclusive,
        cgstRateBps: item.cgstRateBps,
        sgstRateBps: item.sgstRateBps,
        igstRateBps: item.igstRateBps
      });
      lineItems.push({
        ...calc,
        serviceId: item.serviceId ? new Types.ObjectId(item.serviceId) : undefined,
        medicineId: item.medicineId ? new Types.ObjectId(item.medicineId) : undefined,
        doctorId: item.doctorId ? new Types.ObjectId(item.doctorId) : undefined,
        description: item.description,
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        discountType: item.discountType ?? 'none',
        discountValue: item.discountValue ?? 0,
        taxRateBps: item.taxRateBps ?? 0,
        cgstRateBps: item.cgstRateBps ?? 0,
        sgstRateBps: item.sgstRateBps ?? 0,
        igstRateBps: item.igstRateBps ?? 0,
        isTaxInclusive: item.isTaxInclusive ?? false,
        hsnSacCode: item.hsnSacCode,
        itemType: item.itemType
      });
    }
    const totals = calculateInvoiceTotals(lineItems, {
      invoiceLevelDiscountType: input.invoiceLevelDiscountType,
      invoiceLevelDiscountValue: input.invoiceLevelDiscountValue,
      roundOffPaise: input.roundOffPaise
    });
    const validation = validateMoneyAmounts(totals);
    if (!validation.valid) {
      throw new BadRequestError(validation.errors.join('; '));
    }
    return { lineItems, totals, gstRegistered, amountInWords: amountInWords(totals.grandTotalPaise) };
  }

  // ============================================================================
  // Create draft invoice
  // ============================================================================
  async createDraftInvoice(clinicId: string, branchId: string, input: any, actorId?: string) {
    if(!actorId||!Types.ObjectId.isValid(actorId))throw new ForbiddenError('Authenticated billing user required');
    if(!Array.isArray(input.items)||!input.items.length||!Types.ObjectId.isValid(input.patientId))throw new BadRequestError('Select patient and billing items');
    const requestedKind=input.invoiceType||'consultation';
    if(!['consultation','follow_up','procedure','service','pharmacy','mixed'].includes(requestedKind))throw new BadRequestError('Unsupported bill type');
    const hasMedicine=input.items.some((i:any)=>i.itemType==='medicine');
    const hasService=input.items.some((i:any)=>i.itemType!=='medicine');
    const kind=hasMedicine?(hasService?'mixed':'pharmacy'):(['consultation','follow_up','procedure','service'].includes(requestedKind)?requestedKind:'consultation');
    const patient = await PatientModel.findOne({ _id: input.patientId, clinicId:{$in:[clinicId,new Types.ObjectId(clinicId)]}, archivedAt: null }).lean();
    if (!patient) throw new NotFoundError('Patient');
    const doctor=input.doctorId?await DoctorModel.findOne({_id:input.doctorId,clinicId:{$in:[clinicId,new Types.ObjectId(clinicId)]},status:'active'}).lean():null;
    if(input.doctorId&&!doctor)throw new NotFoundError('Active doctor');

    await ensureTransactionSupport();
    const invoiceNumber = await this.generateInvoiceNumber(clinicId, branchId, {
      entityType: 'invoice',
      financialYear: input.financialYear
    });

    const financialYear = input.financialYear || (dayjs().month() >= 3 ? `${dayjs().year()}-${String(dayjs().year() + 1).slice(-2)}` : `${dayjs().year() - 1}-${String(dayjs().year()).slice(-2)}`);

    const calculation = await this.calculateInvoice(clinicId, branchId, {
      items: input.items.map((item: any) => ({
        serviceId: item.serviceId,
        medicineId: item.medicineId,
        itemType: item.itemType || 'service',
        description: item.description,
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        discountType: item.discountType,
        discountValue: item.discountValue,
        taxRateBps: item.taxRateBps,
        isTaxInclusive: item.isTaxInclusive,
        cgstRateBps: item.cgstRateBps,
        sgstRateBps: item.sgstRateBps,
        igstRateBps: item.igstRateBps,
        hsnSacCode: item.hsnSacCode,
        doctorId: item.doctorId
      })),
      invoiceLevelDiscountType: input.invoiceLevelDiscountType,
      invoiceLevelDiscountValue: input.invoiceLevelDiscountValue,
      roundOffPaise: input.roundOffPaise
    });

    const invoiceId = new Types.ObjectId();
    const invoice = await InvoiceModel.create({
      _id: invoiceId,
      ...tenantRefs(clinicId, branchId),
      invoiceNumber,
      financialYear,
      invoiceType: kind,
      gstRegisteredAtBilling: calculation.gstRegistered,
      patientId: input.patientId,
      patientUhidSnapshot: patient.uhid || '',
      patientNameSnapshot: patient.name,
      patientAgeSnapshot: patient.age,
      patientGenderSnapshot: patient.gender,
      patientMobileSnapshot: patient.mobile || '',
      doctorId: input.doctorId ? new Types.ObjectId(input.doctorId) : undefined,
      doctorNameSnapshot: doctor?.name || '',
      visitId: input.visitId ? new Types.ObjectId(input.visitId) : undefined,
      appointmentId: input.appointmentId ? new Types.ObjectId(input.appointmentId) : undefined,
      opdTokenId: input.opdTokenId ? new Types.ObjectId(input.opdTokenId) : undefined,
      billingEmployeeId: new Types.ObjectId(actorId || 'system'),
      billingEmployeeNameSnapshot: input.billingEmployeeNameSnapshot || 'Staff',
      currency: input.currency || 'INR',
      lineItems: calculation.lineItems.map((li: any, idx: number) => ({
        ...li,
        ...tenantRefs(clinicId, branchId),
        invoiceId,
        lineNumber: idx + 1,
        patientId: new Types.ObjectId(input.patientId)
      })),
      subtotalPaise: calculation.totals.subtotalPaise,
      totalItemDiscountsPaise: calculation.lineItems.reduce((n,li)=>n+li.discountAmountPaise,0),
      invoiceLevelDiscountType: input.invoiceLevelDiscountType || 'none',
      invoiceLevelDiscountValue: input.invoiceLevelDiscountValue || 0,
      invoiceLevelDiscountAmountPaise: Math.max(0,calculation.totals.totalDiscountPaise-calculation.lineItems.reduce((n,li)=>n+li.discountAmountPaise,0)),
      discountReason: input.discountReason,
      taxableTotalPaise: calculation.totals.taxableTotalPaise,
      cgstTotalPaise: calculation.totals.cgstTotalPaise,
      sgstTotalPaise: calculation.totals.sgstTotalPaise,
      igstTotalPaise: calculation.totals.igstTotalPaise,
      taxTotalPaise: calculation.totals.taxTotalPaise,
      roundOffPaise: calculation.totals.roundOffPaise,
      grandTotalPaise: calculation.totals.grandTotalPaise,
      paidAmountPaise: 0,
      advanceAppliedPaise: 0,
      outstandingAmountPaise: calculation.totals.grandTotalPaise,
      refundedAmountPaise: 0,
      creditNoteAmountPaise: 0,
      status: 'draft',
      paymentStatus: 'initiated',
      isLocked: false,
      notes: input.notes,
      paymentTerms: input.paymentTerms,
      dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
      pricingRuleUsed: input.pricingRuleUsed,
      printCount: 0,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined,
      updatedBy: actorId ? new Types.ObjectId(actorId) : undefined
    });

    await createAuditLog({
      clinicId, branchId, actorId,
      module: 'billing',
      resourceType: 'invoice',
      resourceId: invoice._id,
      resourceIdentifier: invoiceNumber,
      action: 'create',
      summary: `Draft invoice ${invoiceNumber} created for patient ${patient.name}`,
      newSnapshot: { invoiceNumber, status: 'draft', grandTotalPaise: calculation.totals.grandTotalPaise },
      severity: 'info'
    });

    return invoice;
  }

  // ============================================================================
  // Finalize invoice (lock, create snapshot, post journal entries)
  // ============================================================================
  async finalizeInvoice(clinicId: string, branchId: string, invoiceId: string, actorId?: string) {
    await ensureTransactionSupport();
    const session=await mongoose.startSession();
    session.startTransaction();
    try{
      const invoice=await InvoiceModel.findOne({_id:invoiceId,clinicId,branchId,status:'draft',isLocked:false}).session(session);
      if(!invoice)throw new ConflictError('Invoice not found or already finalized');
      if(needsInvoiceReview(invoice))throw new ConflictError('Incomplete legacy invoice. Review the original record before finalizing.');
      await consumeInvoiceStock(clinicId,branchId,invoice,actorId,session);
      invoice.isLocked = true;
      invoice.status = invoice.grandTotalPaise === 0 ? 'paid' : 'unpaid';
      invoice.paymentStatus = invoice.grandTotalPaise === 0 ? 'successful' : 'pending';
      invoice.finalizedAt = new Date();
      (invoice as any).updatedBy = actorId ? new Types.ObjectId(actorId) : undefined;
      await invoice.save({ session });

      const issuer=await Clinic.findById(clinicId).select('name address city state postalCode primaryMobile primaryEmail gstin registrationNumber logoUrl').session(session).lean();
      if(!issuer)throw new NotFoundError('Clinic profile');
      const gstRegistered=hasGstRegistration(issuer.gstin);
      if((invoice.gstRegisteredAtBilling!==undefined&&invoice.gstRegisteredAtBilling!==gstRegistered)||(!gstRegistered&&invoice.taxTotalPaise>0))throw new ConflictError('GST registration changed. Create a new bill using the current clinic settings.');
      const documentSettings=await ClinicSettingsModel.findOne({clinicId,scope:'clinic'}).session(session).lean();
      const printSettings=await a5PrintService.getPrintSettings(clinicId,branchId);
      const billingConfig=await getBillingConfig(clinicId);
      // Create immutable snapshot
      await InvoiceSnapshotModel.create([{
        clinicId, branchId,
        invoiceId: invoice._id,
        invoiceNumber: invoice.invoiceNumber,
        snapshotType: 'finalized',
        snapshotData: {...invoice.toObject(),issuerSnapshot:issuer,pharmacySnapshot:{name:billingConfig.pharmacyName,licence:billingConfig.pharmacyLicence},documentSettingsSnapshot:{footer:documentSettings?.billing?.invoiceFooterNote,terms:documentSettings?.billing?.termsAndConditions},printSettingsSnapshot:printSettings}
      }], { session });

      // Billing-only scope: invoice and immutable snapshot are authoritative; do not post synthetic ledger or commission entries.

      await session.commitTransaction();
      return invoice;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  // ============================================================================
  // Cancel invoice
  // ============================================================================
  async cancelInvoice(clinicId: string, branchId: string, invoiceId: string, reason: string, actorId?: string, approvedBy?: string) {
    if(typeof reason!=='string'||reason.trim().length<3||reason.length>500)throw new BadRequestError('Cancellation reason is required');
    const session=await mongoose.startSession();session.startTransaction();
    try{
      const invoice=await InvoiceModel.findOne({_id:invoiceId,clinicId,branchId,status:{$ne:'cancelled'}}).session(session);
      if(!invoice)throw new NotFoundError('Cancellable invoice');
      if(invoice.paidAmountPaise>0||invoice.advanceAppliedPaise>0||invoice.creditNoteAmountPaise>0)throw new BadRequestError('Paid or adjusted invoices require the refund or credit workflow');
      if(invoice.isLocked&&invoice.taxTotalPaise>0)throw new BadRequestError('Tax invoices require an authorized statutory adjustment');
      invoice.outstandingAmountPaise=0;
      invoice.status = 'cancelled';
      invoice.paymentStatus = 'cancelled';
      invoice.cancelledAt = new Date();
      invoice.cancelReason = reason;
      invoice.cancelledBy = actorId ? new Types.ObjectId(actorId) : undefined;
      invoice.isLocked = true;
      (invoice as any).updatedBy = actorId ? new Types.ObjectId(actorId) : undefined;
      await invoice.save({ session });

      await InvoiceSnapshotModel.create([{
        clinicId, branchId,
        invoiceId: invoice._id,
        invoiceNumber: invoice.invoiceNumber,
        snapshotType: 'cancelled',
        snapshotData: invoice.toObject()
      }], { session });

      await session.commitTransaction();

      await createAuditLog({
        clinicId, branchId, actorId,
        module: 'billing',
        resourceType: 'invoice',
        resourceId: invoice._id,
        resourceIdentifier: invoice.invoiceNumber,
        action: 'status_change',
        summary: `Invoice ${invoice.invoiceNumber} cancelled: ${reason}`,
        newSnapshot: { status: 'cancelled', cancelReason: reason },
        severity: 'critical'
      });

      return invoice;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  // ============================================================================
  // List invoices with filtering
  // ============================================================================
  async listInvoices(clinicId: string, branchId: string, pagination: PaginationParams, filters: any) {
    const filter: any = { clinicId, branchId, archivedAt: null };
    if (filters.status) filter.status = filters.status;
    if (filters.paymentStatus) filter.paymentStatus = filters.paymentStatus;
    if(filters.refundable){filter.isLocked=true;filter.status={$in:['paid','partially_paid','partially_refunded','refunded']};filter.paidAmountPaise={$type:'number'};filter.refundedAmountPaise={$type:'number'};filter.$expr={$gt:['$paidAmountPaise','$refundedAmountPaise']};}
    if (filters.invoiceType) filter.invoiceType = filters.invoiceType;
    if (filters.doctorId) filter.doctorId = filters.doctorId;
    if (filters.patientId) filter.patientId = filters.patientId;
    if (filters.startDate || filters.endDate) {
      filter.createdAt = {};
      if (filters.startDate) filter.createdAt.$gte = new Date(filters.startDate);
      if (filters.endDate) filter.createdAt.$lte = new Date(filters.endDate);
    }
    if (filters.minAmount || filters.maxAmount) {
      filter.grandTotalPaise = {};
      if (filters.minAmount) filter.grandTotalPaise.$gte = Number(filters.minAmount) * 100;
      if (filters.maxAmount) filter.grandTotalPaise.$lte = Number(filters.maxAmount) * 100;
    }
    if (pagination.search) {
      const term=pagination.search.slice(0,120).replace(/[.*+?^${}()|[\]\\]/g,ch=>'\\'+ch);
      filter.$or = [
        { invoiceNumber: { $regex: term, $options: 'i' } },
        { patientNameSnapshot: { $regex: term, $options: 'i' } },
        { patientUhidSnapshot: { $regex: term } },
        { patientMobileSnapshot: { $regex: term } }
      ];
    }

    const sort: any = { [pagination.sortBy]: pagination.sortOrder === 'asc' ? 1 : -1, _id: pagination.sortOrder === 'asc' ? 1 : -1 };
    const [items, total] = await Promise.all([
      InvoiceModel.find(filter).sort(sort).skip(pagination.skip).limit(pagination.limit).lean(),
      InvoiceModel.countDocuments(filter)
    ]);

    return { items: await Promise.all(items.map(i=>this.invoiceView(clinicId,i))), meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  // ============================================================================
  // Get invoice by ID with line items
  // ============================================================================
  async getInvoice(clinicId: string, branchId: string, invoiceId: string) {
    const invoice = await InvoiceModel.findOne({ _id: invoiceId, clinicId, branchId, archivedAt: null }).lean();
    if (!invoice) throw new NotFoundError('Invoice');
    return this.invoiceView(clinicId,invoice);
  }

  private async invoiceView<T extends {patientId:unknown;patientNameSnapshot?:string}>(clinicId:string,invoice:T){
    const requiresReview=needsInvoiceReview(invoice);
    const patient=requiresReview&&Types.ObjectId.isValid(String(invoice.patientId))?await PatientModel.findOne({_id:invoice.patientId,clinicId:{$in:[clinicId,new Types.ObjectId(clinicId)]}}).select('name uhid').lean():null;
    return {...invoice,requiresReview,displayPatientName:invoice.patientNameSnapshot||patient?.name||null};
  }

  // ============================================================================
  // Get invoice history (snapshots)
  // ============================================================================
  async getInvoiceHistory(clinicId: string, invoiceId: string) {
    return InvoiceSnapshotModel.find({ clinicId, invoiceId }).sort({ createdAt: -1 }).lean();
  }

  // ============================================================================
  // Get pending dues with patient grouping & ageing analysis
  // ============================================================================
  async getPendingDues(clinicId: string, branchId?: string) {
    const filter: Record<string, unknown> = {
      clinicId,
      status: { $in: ['partially_paid', 'unpaid'] },
      isLocked: true,
      outstandingAmountPaise: { $gt: 0 },
      archivedAt: null
    };
    if (branchId && branchId !== 'all') {
      filter.branchId = branchId;
    }

    const invoices = await InvoiceModel.find(filter)
      .populate('patientId', 'name mobile uhid gender age')
      .sort({ createdAt: -1 })
      .lean();

    const now = dayjs();
    let totalOutstandingPaise = 0;
    const patientMap = new Map<string, any>();

    const ageing = {
      current0to30Paise: 0,
      days31to60Paise: 0,
      days61to90Paise: 0,
      days90PlusPaise: 0
    };

    for (const inv of invoices as any[]) {
      if(needsInvoiceReview(inv))continue;
      const due = inv.outstandingAmountPaise || 0;
      totalOutstandingPaise += due;
      const days = now.diff(dayjs(inv.createdAt), 'day');

      if (days <= 30) ageing.current0to30Paise += due;
      else if (days <= 60) ageing.days31to60Paise += due;
      else if (days <= 90) ageing.days61to90Paise += due;
      else ageing.days90PlusPaise += due;

      const pKey = String(inv.patientId?._id || inv.patientId || inv.patientNameSnapshot);
      if (!patientMap.has(pKey)) {
        patientMap.set(pKey, {
          patientId: inv.patientId?._id || inv.patientId,
          patientName: inv.patientNameSnapshot || inv.patientId?.name || 'Unknown Patient',
          uhid: inv.patientId?.uhid || '',
          mobile: inv.patientId?.mobile || '',
          totalDuePaise: 0,
          invoicesCount: 0,
          invoices: []
        });
      }

      const p = patientMap.get(pKey);
      p.totalDuePaise += due;
      p.invoicesCount += 1;
      p.invoices.push({
        invoiceId: inv._id,
        invoiceNumber: inv.invoiceNumber,
        createdAt: inv.createdAt,
        daysOverdue: days,
        grandTotalPaise: inv.grandTotalPaise,
        paidAmountPaise: inv.paidAmountPaise,
        outstandingAmountPaise: inv.outstandingAmountPaise,
        invoiceType: inv.invoiceType
      });
    }

    return {
      totalOutstandingPaise,
      totalPatientsCount: patientMap.size,
      totalInvoicesCount: invoices.length,
      ageing,
      patients: Array.from(patientMap.values()).sort((a, b) => b.totalDuePaise - a.totalDuePaise)
    };
  }

  // ============================================================================
  // Private: Post journal entry for invoice
  // ============================================================================
  private async postInvoiceJournalEntry(clinicId: string, branchId: string, invoice: any, actorId: string | undefined, session: any) {
    // Debit: Patient Receivables / Cash, Credit: Consultation Revenue
    const entry = await JournalEntryModel.create([{
      clinicId, branchId,
      entryNumber: `JINV-${invoice.invoiceNumber}`,
      entryDate: new Date(),
      referenceType: 'invoice',
      referenceId: invoice._id,
      referenceNumber: invoice.invoiceNumber,
      description: `Invoice ${invoice.invoiceNumber} - ${invoice.patientNameSnapshot}`,
      status: 'posted',
      totalDebitPaise: invoice.grandTotalPaise,
      totalCreditPaise: invoice.grandTotalPaise,
      isBalanced: true,
      postedBy: actorId ? new Types.ObjectId(actorId) : undefined,
      postedAt: new Date()
    }], { session });

    await JournalLineModel.create([{
      clinicId, branchId,
      journalEntryId: entry[0]!._id,
      accountId: new Types.ObjectId(),
      accountCode: '1200',
      accountName: 'Patient Receivables',
      accountType: 'asset',
      debitPaise: invoice.outstandingAmountPaise,
      creditPaise: 0,
      description: `Amount due from ${invoice.patientNameSnapshot}`,
      lineNumber: 1
    }, {
      clinicId, branchId,
      journalEntryId: entry[0]!._id,
      accountId: new Types.ObjectId(),
      accountCode: '4000',
      accountName: 'Consultation Revenue',
      accountType: 'income',
      debitPaise: 0,
      creditPaise: invoice.grandTotalPaise,
      description: `Revenue from ${invoice.invoiceType} invoice`,
      lineNumber: 2
    }], { session });
  }

  // ============================================================================
  // Private: Update doctor revenue tracking
  // ============================================================================
  private async updateDoctorRevenue(clinicId: string, branchId: string, invoice: any, actorId: string | undefined, session: any) {
    if (!invoice.doctorId) return;
    const periodStart = dayjs(invoice.createdAt).startOf('month').toDate();
    const periodEnd = dayjs(invoice.createdAt).endOf('month').toDate();

    await DoctorRevenueModel.create([{
      clinicId, branchId,
      doctorId: invoice.doctorId,
      doctorNameSnapshot: invoice.doctorNameSnapshot || 'Doctor',
      invoiceId: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      consultationBilledPaise: invoice.invoiceType === 'consultation' ? invoice.grandTotalPaise : 0,
      consultationCollectedPaise: invoice.paidAmountPaise,
      procedureRevenuePaise: invoice.invoiceType === 'procedure' ? invoice.grandTotalPaise : 0,
      discountsPaise: invoice.totalItemDiscountsPaise + invoice.invoiceLevelDiscountAmountPaise,
      refundsPaise: invoice.refundedAmountPaise,
      outstandingPaise: invoice.outstandingAmountPaise,
      commissionBasisPaise: invoice.paidAmountPaise,
      periodStart, periodEnd
    }], { session });
  }

  // ============================================================================
  // Dashboard statistics
  // ============================================================================
  async getDashboardStats(clinicId: string, branchId: string, dateFrom: Date, dateTo: Date) {
    const match: any = { clinicId, branchId, createdAt: { $gte: dateFrom, $lte: dateTo }, archivedAt: null };

    const [totalInvoices, paidInvoices, partialInvoices, unpaidInvoices, cancelledInvoices] = await Promise.all([
      InvoiceModel.countDocuments({ ...match, status: { $nin: ['cancelled', 'draft'] } }),
      InvoiceModel.countDocuments({ ...match, status: 'paid' }),
      InvoiceModel.countDocuments({ ...match, status: 'partially_paid' }),
      InvoiceModel.countDocuments({ ...match, status: 'unpaid' }),
      InvoiceModel.countDocuments({ ...match, status: 'cancelled' })
    ]);

    const aggregation = await InvoiceModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalBilled: { $sum: '$grandTotalPaise' },
          totalCollected: { $sum: '$paidAmountPaise' },
          totalDiscount: { $sum: '$totalItemDiscountsPaise' },
          totalTax: { $sum: '$taxTotalPaise' },
          totalRefunded: { $sum: '$refundedAmountPaise' },
          totalOutstanding: { $sum: '$outstandingAmountPaise' }
        }
      }
    ]);

    const stats = aggregation[0] || { totalBilled: 0, totalCollected: 0, totalDiscount: 0, totalTax: 0, totalRefunded: 0, totalOutstanding: 0 };

    // Payment mode breakdown
    const paymentModes = await PaymentModel.aggregate([
      { $match: { clinicId, branchId, paymentDate: { $gte: dateFrom, $lte: dateTo }, status: 'successful' } },
      { $group: { _id: '$paymentMethod', total: { $sum: '$amountPaise' } } }
    ]);

    return {
      totalInvoices,
      paidInvoices,
      partiallyPaidInvoices: partialInvoices,
      unpaidInvoices,
      cancelledInvoices,
      totalBilledPaise: stats.totalBilled,
      totalCollectedPaise: stats.totalCollected,
      totalDiscountPaise: stats.totalDiscount,
      totalTaxPaise: stats.totalTax,
      totalRefundedPaise: stats.totalRefunded,
      totalOutstandingPaise: stats.totalOutstanding,
      paymentModes
    };
  }
}

function tenantRefs(clinicId: string, branchId: string) {
  return {
    clinicId: new Types.ObjectId(clinicId),
    branchId: new Types.ObjectId(branchId)
  };
}

export const billingService = new BillingService();

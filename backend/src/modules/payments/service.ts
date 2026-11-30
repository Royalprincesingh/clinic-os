import {requirePaymentMethods} from '../settings/billingConfig.js';
import { NotFoundError, BadRequestError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { generatePaymentNumber, generateInvoiceNumber } from '../../shared/numbering.js';
import { PaymentModel } from './model.js';
import {PatientModel} from '../patients/model.js';
import {
  InvoiceModel,
  RefundRequestModel as RefundModel,
  CreditNoteModel,
  PatientAdvanceModel,
  CashSessionModel,
  CashClosingModel,
  PaymentAllocationModel,
  PaymentReceiptModel,
  AdvanceAllocationModel,
  CashMovementModel
} from '../billing/model.js';
import { createAuditLog } from '../../shared/audit.js';
import mongoose, { Types } from 'mongoose';
import dayjs from 'dayjs';

export class PaymentsService {
  async list(tenantId: string, branchId: string, pagination: PaginationParams, method?:string) {
    const filter:Record<string,unknown> = { clinicId: tenantId, branchId, archivedAt: null };
    if(method){if(!['cash','upi','card','bank_transfer','cheque','wallet','advance_adjustment','insurance'].includes(method))throw new BadRequestError('Invalid payment method');filter.paymentMethod=method;}
    if(pagination.search){
      const term=pagination.search.slice(0,120).replace(/[.*+?^${}()|[\]\\]/g,ch=>'\\'+ch);
      const regex={$regex:term,$options:'i'};
      const ids=await PatientModel.find({clinicId:{$in:[tenantId,new Types.ObjectId(tenantId)]},$or:[{name:regex},{uhid:regex},{mobile:regex}]}).distinct('_id');
      filter.$or=[{paymentNumber:regex},{referenceNumber:regex},{transactionId:regex},{patientId:{$in:ids}}];
    }
    const [items, total] = await Promise.all([
      PaymentModel.find(filter).populate('patientId','name uhid').sort({ paymentDate: -1,_id:-1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      PaymentModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async recordSplitPayment(clinicId: string, branchId: string, input: {
    invoiceId: string;
    patientId: string;
    payments: Array<{ amount: number; method: string; transactionReference?: string; notes?: string }>;
    cashSessionId?: string;
  }, actorId?: string) {
    if (!Array.isArray(input.payments) || !input.payments.length || input.payments.some(p => !Number.isFinite(p.amount) || p.amount <= 0 || Math.abs(p.amount*100-Math.round(p.amount*100)) > 0.000001)) throw new BadRequestError('Invalid payment amount');
    if(input.payments.length>8)throw new BadRequestError('Maximum 8 payment parts');
    if(!actorId||!Types.ObjectId.isValid(actorId))throw new BadRequestError('Authenticated cashier required');
    await requirePaymentMethods(clinicId,input.payments.map(p=>p.method));
    const totalAmount = input.payments.reduce((sum, p) => sum + Math.round(p.amount*100), 0)/100;

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const invoice=await InvoiceModel.findOne({_id:input.invoiceId,clinicId,branchId,patientId:input.patientId,isLocked:true,status:{$in:['unpaid','partially_paid']}}).session(session);
      if(!invoice)throw new BadRequestError('Select a finalized outstanding invoice for this patient');
      const totalPaise=Math.round(totalAmount*100);
      if(totalPaise>invoice.outstandingAmountPaise)throw new BadRequestError('Payment exceeds the outstanding balance');
      const recorded:any[]=[];
      let outstanding=invoice.outstandingAmountPaise;
      for(const part of input.payments){
        const method=part.method,reference=part.transactionReference?.trim();
        if(!['cash','upi','card','bank_transfer'].includes(method))throw new BadRequestError('Invalid payment method');
        if(method!=='cash'&&!reference)throw new BadRequestError('Enter confirmed transaction reference');
        if(reference&&await PaymentModel.exists({clinicId,referenceNumber:reference,status:{$in:['captured','settled']}}).session(session))throw new BadRequestError('Payment reference already recorded');
        const paymentNumber=await generatePaymentNumber(clinicId,branchId);
        const amountPaise=Math.round(part.amount*100);
        const [payment]=await PaymentModel.create([{clinicId,branchId,paymentNumber,invoiceId:invoice._id,patientId:input.patientId,amountPaise,unallocatedPaise:0,currency:'INR',paymentMethod:method,referenceNumber:reference,status:'captured',notes:part.notes,receivedBy:actorId,createdBy:actorId,...(method==='cash'&&input.cashSessionId?{cashSessionId:input.cashSessionId}:{})}],{session});
        if(!payment)throw new BadRequestError('Payment could not be recorded');
        await PaymentAllocationModel.create([{clinicId,branchId,paymentId:payment._id,invoiceId:invoice._id,amountAllocatedPaise:amountPaise,allocatedBy:actorId}],{session});
        outstanding-=amountPaise;
        await PaymentReceiptModel.create([{clinicId,branchId,receiptNumber:paymentNumber,paymentId:payment._id,invoiceId:invoice._id,patientId:invoice.patientId,patientNameSnapshot:invoice.patientNameSnapshot,patientUhidSnapshot:invoice.patientUhidSnapshot,amountPaise,paymentMethod:method,transactionReference:reference,receivedBy:actorId,receivedByNameSnapshot:'Cashier',balanceDueAfterPaise:outstanding}],{session});
        if(method==='cash'&&input.cashSessionId){
          const cash=await CashSessionModel.findOne({_id:input.cashSessionId,clinicId,branchId,cashierId:actorId,status:'open'}).session(session);
          if(!cash)throw new BadRequestError('Invalid open cash session');
          cash.cashReceivedPaise+=amountPaise;cash.expectedClosingCashPaise+=amountPaise;
          await CashMovementModel.create([{clinicId,branchId,cashSessionId:cash._id,movementNumber:'CMV-'+new Types.ObjectId().toHexString(),movementType:'receipt',amountPaise,paymentMethod:'cash',referenceType:'invoice',referenceId:payment._id,referenceNumber:paymentNumber,recordedBy:actorId,recordedByNameSnapshot:'Cashier',runningBalancePaise:cash.expectedClosingCashPaise}],{session});
          await cash.save({session});
        }
        recorded.push(payment);
      }
      invoice.paidAmountPaise = invoice.paidAmountPaise + Math.round(totalAmount * 100);
      invoice.outstandingAmountPaise -= Math.round(totalAmount * 100);
      invoice.paymentStatus = invoice.outstandingAmountPaise === 0 ? 'successful' : 'pending';
      invoice.status = invoice.outstandingAmountPaise === 0 ? 'paid' : 'partially_paid';
      await invoice.save({ session });

      await session.commitTransaction();

      await createAuditLog({
        clinicId, branchId, actorId,
        module: 'billing',
        resourceType: 'payment',
        resourceId: recorded[0]._id,
        resourceIdentifier: recorded[0].paymentNumber,
        action: 'create',
        summary: `Split payment of ₹${totalAmount} recorded for invoice ${invoice.invoiceNumber}`,
        newSnapshot: { totalAmount, methods: input.payments.map(p => p.method) },
        severity: 'info'
      });

      return recorded[0];
    } catch (error) {
      if(session.inTransaction()) await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async recordPayment(clinicId: string, branchId: string, input: {
    invoiceId: string;
    patientId: string;
    amount: number;
    method: string;
    transactionReference?: string;
    notes?: string;
    cashSessionId?: string;
  }, actorId?: string) {
    return this.recordSplitPayment(clinicId, branchId, {
      invoiceId: input.invoiceId,
      patientId: input.patientId,
      payments: [{ amount: input.amount, method: input.method, transactionReference: input.transactionReference, notes: input.notes }],
      cashSessionId: input.cashSessionId
    }, actorId);
  }

  async collectPendingDue(clinicId: string, branchId: string, input: {
    patientId: string;
    amount: number;
    method: string;
    invoiceIds: string[];
    transactionReference?: string;
    notes?: string;
    cashSessionId?: string;
  }, actorId?: string) {
    if(!Number.isFinite(input.amount)||input.amount<=0||Math.abs(input.amount*100-Math.round(input.amount*100))>0.000001)throw new BadRequestError('Invalid payment amount');
    if(!Array.isArray(input.invoiceIds)||!input.invoiceIds.length||new Set(input.invoiceIds).size!==input.invoiceIds.length)throw new BadRequestError('Select unique outstanding invoices');
    await requirePaymentMethods(clinicId,[input.method]);
    if(input.invoiceIds.length===1)return this.recordPayment(clinicId,branchId,{invoiceId:input.invoiceIds[0]!,patientId:input.patientId,amount:input.amount,method:input.method,transactionReference:input.transactionReference,notes:input.notes,cashSessionId:input.cashSessionId},actorId);
    if(!['cash','upi','card','bank_transfer'].includes(input.method)|| (input.method!=='cash'&&!input.transactionReference?.trim()))throw new BadRequestError('Invalid payment method or missing reference');
    const totalAmount = Math.round(input.amount * 100);
    let remaining = totalAmount;

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const paymentNumber = await generatePaymentNumber(clinicId, branchId);

      const payment = await PaymentModel.create([{
        clinicId, branchId,
        paymentNumber,
        patientId: input.patientId,
        cashSessionId: input.cashSessionId ? new Types.ObjectId(input.cashSessionId) : undefined,
        amountPaise: totalAmount,
        unallocatedPaise: 0,
        currency: 'INR',
        paymentMethod: input.method as any,
        referenceNumber: input.transactionReference,
        status: 'captured',
        notes: `Pending due collection: ${input.notes || ''}`,
        receivedBy: new Types.ObjectId(actorId || 'system'),
        createdBy: actorId ? new Types.ObjectId(actorId) : undefined
      }], { session });

      for (const invoiceId of input.invoiceIds) {
        if (remaining <= 0) break;
        const invoice = await InvoiceModel.findOne({ _id: invoiceId, clinicId, branchId, archivedAt: null }).session(session);
        if (!invoice || String(invoice.patientId)!==input.patientId || !invoice.isLocked || !['unpaid','partially_paid'].includes(invoice.status)) throw new BadRequestError('Invalid outstanding invoice');

        const allocate = Math.min(remaining, invoice.outstandingAmountPaise);
        await PaymentAllocationModel.create([{
          clinicId: new Types.ObjectId(clinicId),
          branchId: new Types.ObjectId(branchId),
          paymentId: payment[0]!._id,
          invoiceId: new Types.ObjectId(invoiceId),
          amountAllocatedPaise: allocate,
          allocatedBy: actorId ? new Types.ObjectId(actorId) : undefined
        }], { session });

        invoice.paidAmountPaise += allocate;
        invoice.outstandingAmountPaise -= allocate;
        invoice.paymentStatus = invoice.outstandingAmountPaise === 0 ? 'successful' : 'pending';
        invoice.status = invoice.outstandingAmountPaise === 0 ? 'paid' : 'partially_paid';
        await invoice.save({ session });

        remaining -= allocate;
      }

      if(remaining!==0)throw new BadRequestError('Amount exceeds selected outstanding invoices');
      await session.commitTransaction();

      await createAuditLog({
        clinicId, branchId, actorId,
        module: 'billing',
        resourceType: 'payment',
        resourceId: payment[0]!._id,
        resourceIdentifier: paymentNumber,
        action: 'create',
        summary: `Pending due collection of ₹${input.amount} for patient ${input.patientId}`,
        newSnapshot: { totalAmount: input.amount, invoiceCount: input.invoiceIds.length },
        severity: 'info'
      });

      return payment[0];
    } catch (error) {
      if(session.inTransaction()) await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async receiveAdvance(clinicId: string, branchId: string, input: {
    patientId: string;
    amountReceivedPaise: number;
    paymentMethod: string;
    transactionReference?: string;
    notes?: string;
    cashSessionId?: string;
    expiresAt?: Date;
  }, actorId?: string) {
    if(!actorId||!Types.ObjectId.isValid(actorId)||!Types.ObjectId.isValid(input.patientId)||!Number.isSafeInteger(input.amountReceivedPaise)||input.amountReceivedPaise<=0||!['cash','upi','card','bank_transfer'].includes(input.paymentMethod)|| (input.paymentMethod!=='cash'&&!input.transactionReference?.trim()))throw new BadRequestError('Invalid advance receipt details');
    if(input.transactionReference&&await PaymentModel.exists({clinicId,referenceNumber:input.transactionReference,status:{$in:['captured','settled']}}))throw new BadRequestError('Payment reference already recorded');
    await requirePaymentMethods(clinicId,[input.paymentMethod]);
    const Patient = mongoose.models.Patient as any;
    const patient = await Patient.findOne({ _id: input.patientId, clinicId:{$in:[clinicId,new Types.ObjectId(clinicId)]}, archivedAt: null }).lean();
    if (!patient) throw new NotFoundError('Patient');

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const advanceNumber = 'ADV-'+new Types.ObjectId().toHexString().toUpperCase();

      const advance = await PatientAdvanceModel.create([{
        clinicId: new Types.ObjectId(clinicId),
        branchId: new Types.ObjectId(branchId),
        advanceNumber,
        patientId: new Types.ObjectId(input.patientId),
        patientNameSnapshot: patient.name,
        patientUhidSnapshot: patient.uhid || '',
        amountReceivedPaise: input.amountReceivedPaise,
        amountAppliedPaise: 0,
        amountRefundedPaise: 0,
        balancePaise: input.amountReceivedPaise,
        paymentMethod: input.paymentMethod as any,
        transactionReference: input.transactionReference,
        receivedBy: new Types.ObjectId(actorId || 'system'),
        receivedByNameSnapshot: 'Staff',
        receivedAt: new Date(),
        expiresAt: input.expiresAt,
        status: 'active',
        notes: input.notes,
        createdBy: actorId ? new Types.ObjectId(actorId) : undefined,
        updatedBy: actorId ? new Types.ObjectId(actorId) : undefined
      }], { session });

      await PaymentModel.create([{
        clinicId, branchId,
        paymentNumber: advanceNumber,
        invoiceId: undefined,
        patientId: new Types.ObjectId(input.patientId),
        cashSessionId: input.cashSessionId ? new Types.ObjectId(input.cashSessionId) : undefined,
        amountPaise: input.amountReceivedPaise,
        unallocatedPaise: input.amountReceivedPaise,
        currency: 'INR',
        paymentMethod: input.paymentMethod as any,
        referenceNumber: input.transactionReference,
        status: 'captured',
        notes: `Patient advance received: ${input.notes || ''}`,
        receivedBy: new Types.ObjectId(actorId || 'system'),
        createdBy: actorId ? new Types.ObjectId(actorId) : undefined
      }], { session });

      await session.commitTransaction();

      await createAuditLog({
        clinicId, branchId, actorId,
        module: 'billing',
        resourceType: 'advance',
        resourceId: advance[0]!._id,
        resourceIdentifier: advanceNumber,
        action: 'create',
        summary: `Patient advance of ₹${input.amountReceivedPaise / 100} received`,
        newSnapshot: { amountReceivedPaise: input.amountReceivedPaise, balancePaise: input.amountReceivedPaise },
        severity: 'info'
      });

      return advance[0];
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async applyAdvance(clinicId: string, branchId: string, input: {
    advanceId: string;
    invoiceId: string;
    amountAllocatedPaise: number;
  }, actorId?: string) {
    if(!Number.isSafeInteger(input.amountAllocatedPaise)||input.amountAllocatedPaise<=0)throw new BadRequestError('Enter a positive amount in paise');
    const session=await mongoose.startSession();session.startTransaction();
    try{
      const advance=await PatientAdvanceModel.findOne({_id:input.advanceId,clinicId,branchId,status:{$in:['active','partially_applied']},$or:[{expiresAt:null},{expiresAt:{$gt:new Date()}}]}).session(session);
      const invoice=await InvoiceModel.findOne({_id:input.invoiceId,clinicId,branchId,isLocked:true,status:{$in:['unpaid','partially_paid']}}).session(session);
      if(!advance||!invoice||String(advance.patientId)!==String(invoice.patientId))throw new BadRequestError('Advance and outstanding invoice must belong to the same patient');
      if(input.amountAllocatedPaise>advance.balancePaise||input.amountAllocatedPaise>invoice.outstandingAmountPaise)throw new BadRequestError('Amount exceeds advance balance or invoice due');
      await AdvanceAllocationModel.create([{
        clinicId: new Types.ObjectId(clinicId),
        branchId: new Types.ObjectId(branchId),
        advanceId: new Types.ObjectId(input.advanceId),
        invoiceId: new Types.ObjectId(input.invoiceId),
        amountAllocatedPaise: input.amountAllocatedPaise,
        allocatedBy: actorId ? new Types.ObjectId(actorId) : undefined
      }], { session });

      advance.amountAppliedPaise += input.amountAllocatedPaise;
      advance.balancePaise = Math.max(0, advance.balancePaise - input.amountAllocatedPaise);
      advance.status = advance.balancePaise === 0 ? 'fully_applied' : advance.amountAppliedPaise > 0 ? 'partially_applied' : 'active';
      await advance.save({ session });

      invoice.advanceAppliedPaise += input.amountAllocatedPaise;
      invoice.outstandingAmountPaise -= input.amountAllocatedPaise;
      invoice.paymentStatus = invoice.outstandingAmountPaise === 0 ? 'successful' : 'pending';
      invoice.status = invoice.outstandingAmountPaise === 0 ? 'paid' : 'partially_paid';
      await invoice.save({ session });

      await session.commitTransaction();

      await createAuditLog({
        clinicId, branchId, actorId,
        module: 'billing',
        resourceType: 'advance_allocation',
        resourceId: new Types.ObjectId(),
        resourceIdentifier: advance.advanceNumber,
        action: 'create',
        summary: `Advance ₹${input.amountAllocatedPaise / 100} applied to invoice ${invoice.invoiceNumber}`,
        newSnapshot: { amountAllocatedPaise: input.amountAllocatedPaise, remainingBalance: advance.balancePaise },
        severity: 'info'
      });

      return { advance, invoice };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async getAdvanceBalance(clinicId: string, patientId: string, branchId?:string) {
    const advances = await PatientAdvanceModel.find({
      clinicId, patientId, ...(branchId?{branchId}:{}), archivedAt: null, status:{$in:['active','partially_applied']}, balancePaise:{$gt:0},
      $or: [{expiresAt:null},{expiresAt:{$gt:new Date()}}]
    }).lean();
    const totalBalance = advances.reduce((sum: number, a: any) => sum + a.balancePaise, 0);
    return { totalBalancePaise: totalBalance, advances };
  }

  async requestRefund(clinicId: string, branchId: string, input: {
    originalInvoiceId: string;
    originalPaymentId?: string;
    patientId: string;
    refundAmountPaise: number;
    refundReason: string;
    refundMethod: string;
  }, actorId?: string) {
    const invoice = await InvoiceModel.findOne({ _id: input.originalInvoiceId, clinicId, branchId, archivedAt: null });
    if (!invoice) throw new NotFoundError('Invoice');

    if(!invoice.isLocked||invoice.status==='cancelled'||String(invoice.patientId)!==input.patientId)throw new BadRequestError('Select a finalized invoice for the correct patient');
    if(!Number.isSafeInteger(input.refundAmountPaise)||input.refundAmountPaise<=0||typeof input.refundReason!=='string'||input.refundReason.trim().length<3||!['cash','upi','card','bank_transfer'].includes(input.refundMethod))throw new BadRequestError('Invalid refund amount, reason or method');
    const eligibleRefund = invoice.paidAmountPaise - invoice.refundedAmountPaise;
    if (input.refundAmountPaise > eligibleRefund) {
      throw new BadRequestError('Refund amount exceeds the eligible amount');
    }

    const refund = await RefundModel.create({
      clinicId: new Types.ObjectId(clinicId),
      branchId: new Types.ObjectId(branchId),
      refundNumber: 'RF-'+new Types.ObjectId().toHexString().toUpperCase(),
      originalInvoiceId: new Types.ObjectId(input.originalInvoiceId),
      originalPaymentId: input.originalPaymentId ? new Types.ObjectId(input.originalPaymentId) : undefined,
      patientId: new Types.ObjectId(input.patientId),
      patientNameSnapshot: invoice.patientNameSnapshot,
      patientUhidSnapshot: invoice.patientUhidSnapshot,
      refundAmountPaise: input.refundAmountPaise,
      refundReason: input.refundReason,
      refundMethod: input.refundMethod as any,
      requestedBy: new Types.ObjectId(actorId || 'system'),
      requestedByNameSnapshot: 'Staff',
      requestedAt: new Date(),
      status: 'requested',
      notes: input.refundReason,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined
    });

    await createAuditLog({
      clinicId, branchId, actorId,
      module: 'billing',
      resourceType: 'refund',
      resourceId: refund._id,
      resourceIdentifier: refund.refundNumber,
      action: 'create',
      summary: `Refund requested: ₹${input.refundAmountPaise / 100} for invoice ${invoice.invoiceNumber}`,
      newSnapshot: { refundAmountPaise: input.refundAmountPaise, status: 'requested' },
      severity: 'warning'
    });

    return refund;
  }

  async approveRefund(clinicId: string, refundId: string, approvedBy: string) {
    const refund = await RefundModel.findOne({ _id: refundId, clinicId, archivedAt: null });
    if (!refund) throw new NotFoundError('Refund');
    if (refund.status !== 'requested') throw new BadRequestError('Refund is not in requested status');

    refund.status = 'approved';
    refund.approvedBy = new Types.ObjectId(approvedBy);
    refund.approvedByNameSnapshot = 'Approver';
    refund.approvedAt = new Date();
    await refund.save();

    await createAuditLog({
      clinicId, branchId: refund.branchId, actorId: approvedBy,
      module: 'billing',
      resourceType: 'refund',
      resourceId: refund._id,
      resourceIdentifier: refund.refundNumber,
      action: 'approve',
      summary: `Refund ${refund.refundNumber} approved`,
      newSnapshot: { status: 'approved' },
      severity: 'info'
    });

    return refund;
  }

  async processRefund(clinicId: string, refundId: string, processedBy: string) {
    const session=await mongoose.startSession();
    session.startTransaction();
    try {
      const refund=await RefundModel.findOne({_id:refundId,clinicId,status:'approved'}).session(session);
      if(!refund)throw new BadRequestError('Approved refund required');
      const invoice=await InvoiceModel.findOne({_id:refund.originalInvoiceId,clinicId,branchId:refund.branchId,isLocked:true,status:{$ne:'cancelled'}}).session(session);
      if(!invoice||!Number.isSafeInteger(refund.refundAmountPaise)||refund.refundAmountPaise<=0||refund.refundAmountPaise>invoice.paidAmountPaise-invoice.refundedAmountPaise)throw new BadRequestError('Refund exceeds remaining eligible payment');
      refund.status = 'completed';
      refund.processedBy = new Types.ObjectId(processedBy);
      refund.processedAt = new Date();
      await refund.save({ session });

      invoice.refundedAmountPaise += refund.refundAmountPaise;
      invoice.outstandingAmountPaise = Math.max(0, invoice.grandTotalPaise - invoice.creditNoteAmountPaise - invoice.paidAmountPaise - invoice.advanceAppliedPaise + invoice.refundedAmountPaise);
      invoice.status=invoice.outstandingAmountPaise>0?'partially_paid':'paid';
      invoice.paymentStatus=invoice.outstandingAmountPaise>0?'pending':'successful';
      await invoice.save({ session });

      await session.commitTransaction();

      await createAuditLog({
        clinicId, branchId: refund.branchId, actorId: processedBy,
        module: 'billing',
        resourceType: 'refund',
        resourceId: refund._id,
        resourceIdentifier: refund.refundNumber,
        action: 'status_change',
        summary: `Refund ${refund.refundNumber} completed: ₹${refund.refundAmountPaise / 100}`,
        newSnapshot: { status: 'completed' },
        severity: 'info'
      });

      return refund;
    } catch (error) {
      if(session.inTransaction())await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async listRefunds(clinicId: string, branchId: string, pagination: PaginationParams) {
    const filter = { clinicId, branchId, archivedAt: null };
    const [items, total] = await Promise.all([
      RefundModel.find(filter).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      RefundModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async createCreditNote(clinicId: string, branchId: string, input: {
    originalInvoiceId: string;
    patientId: string;
    creditAmountPaise: number;
    taxAdjustmentPaise?: number;
    reason: string;
  }, actorId?: string) {
    if(!actorId||!Types.ObjectId.isValid(actorId)||!Number.isSafeInteger(input.creditAmountPaise)||input.creditAmountPaise<=0||typeof input.reason!=='string'||input.reason.trim().length<3||input.reason.length>500||(input.taxAdjustmentPaise??0)!==0)throw new BadRequestError('Invalid credit note details');
    const session=await mongoose.startSession();
    try{
      let result;
      await session.withTransaction(async()=>{
        const invoice=await InvoiceModel.findOne({_id:input.originalInvoiceId,clinicId,branchId,patientId:input.patientId,isLocked:true,status:{$in:['unpaid','partially_paid']}}).session(session);
        if(!invoice||invoice.taxTotalPaise!==0||input.creditAmountPaise>invoice.outstandingAmountPaise)throw new BadRequestError('Only outstanding non-taxable balances can be adjusted here; taxable and paid invoices require verified credit/refund handling');
        const [note]=await CreditNoteModel.create([{clinicId,branchId,creditNoteNumber:'CN-'+new Types.ObjectId().toHexString().toUpperCase(),originalInvoiceId:invoice._id,patientId:invoice.patientId,patientNameSnapshot:invoice.patientNameSnapshot,patientUhidSnapshot:invoice.patientUhidSnapshot,creditAmountPaise:input.creditAmountPaise,taxAdjustmentPaise:0,reason:input.reason.trim(),requestedBy:actorId,status:'issued'}],{session});
        invoice.creditNoteAmountPaise+=input.creditAmountPaise;
        invoice.outstandingAmountPaise-=input.creditAmountPaise;
        invoice.status=invoice.outstandingAmountPaise===0?'adjusted':invoice.status;
        invoice.paymentStatus=invoice.outstandingAmountPaise===0?'successful':'pending';
        await invoice.save({session});result=note;
      });
      return result;
    }finally{await session.endSession();}
  }

  async listCreditNotes(clinicId: string, branchId: string, pagination: PaginationParams) {
    const filter = { clinicId, branchId, archivedAt: null };
    const [items, total] = await Promise.all([
      CreditNoteModel.find(filter).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      CreditNoteModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async openCashSession(clinicId: string, branchId: string, input: {
    counterName: string;
    openingCashBalancePaise: number;
    notes?: string;
  }, actorId?: string) {
    const existing = await CashSessionModel.findOne({
      clinicId, branchId, cashierId: new Types.ObjectId(actorId || 'system'),
      status: 'open', archivedAt: null
    });
    if (existing) throw new BadRequestError('You already have an open cash session');

    const sessionNumber = await generatePaymentNumber(clinicId, branchId);

    const cashSession = await CashSessionModel.create({
      clinicId: new Types.ObjectId(clinicId),
      branchId: new Types.ObjectId(branchId),
      sessionNumber,
      cashierId: new Types.ObjectId(actorId || 'system'),
      cashierNameSnapshot: 'Cashier',
      counterName: input.counterName,
      openedAt: new Date(),
      openedBy: new Types.ObjectId(actorId || 'system'),
      openingCashBalancePaise: input.openingCashBalancePaise,
      expectedClosingCashPaise: input.openingCashBalancePaise,
      status: 'open',
      notes: input.notes,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined,
      updatedBy: actorId ? new Types.ObjectId(actorId) : undefined
    });

    await createAuditLog({
      clinicId, branchId, actorId,
      module: 'cash_management',
      resourceType: 'cash_session',
      resourceId: cashSession._id,
      resourceIdentifier: sessionNumber,
      action: 'create',
      summary: `Cash counter opened: ${input.counterName}, opening balance ₹${input.openingCashBalancePaise / 100}`,
      newSnapshot: { openingCashBalancePaise: input.openingCashBalancePaise },
      severity: 'info'
    });

    return cashSession;
  }

  async recordCashMovement(clinicId: string, branchId: string, input: {
    cashSessionId: string;
    movementType: 'receipt' | 'refund' | 'expense' | 'deposit' | 'withdrawal' | 'transfer_in' | 'transfer_out';
    amountPaise: number;
    paymentMethod: string;
    referenceType: 'invoice' | 'advance' | 'refund' | 'expense' | 'adjustment';
    referenceId: string;
    referenceNumber?: string;
    transactionReference?: string;
    notes?: string;
  }, actorId?: string) {
    if(!Number.isSafeInteger(input.amountPaise)||input.amountPaise<=0||input.paymentMethod!=='cash')throw new BadRequestError('Cash movements require a positive cash amount in paise');
    const fields={receipt:'cashReceivedPaise',refund:'cashRefundedPaise',expense:'cashExpensesPaise',deposit:'cashDepositsPaise',withdrawal:'cashWithdrawalsPaise',transfer_in:'cashTransfersInPaise',transfer_out:'cashTransfersOutPaise'} as const;
    const field=fields[input.movementType];
    if(!field)throw new BadRequestError('Invalid cash movement');
    if(!actorId||!Types.ObjectId.isValid(actorId)||!Types.ObjectId.isValid(input.referenceId))throw new BadRequestError('Invalid cash movement reference');
    const direction=['receipt','deposit','transfer_in'].includes(input.movementType)?1:-1;
    const session=await mongoose.startSession();
    try{
      let result:any;
      await session.withTransaction(async()=>{
        const cash=await CashSessionModel.findOne({_id:input.cashSessionId,clinicId,branchId,status:'open',cashierId:actorId}).session(session);
        if(!cash)throw new BadRequestError('Open cash session required');
        if(await CashMovementModel.exists({clinicId,cashSessionId:cash._id,referenceId:input.referenceId,movementType:input.movementType}).session(session))throw new BadRequestError('Cash movement already recorded');
        const balance=cash.expectedClosingCashPaise+direction*input.amountPaise;
        if(balance<0)throw new BadRequestError('Cash movement exceeds drawer balance');
        const rows=await CashMovementModel.create([{clinicId,branchId,cashSessionId:cash._id,movementNumber:'CMV-'+new Types.ObjectId().toHexString(),movementType:input.movementType,amountPaise:input.amountPaise,paymentMethod:'cash',referenceType:input.referenceType,referenceId:input.referenceId,referenceNumber:input.referenceNumber,transactionReference:input.transactionReference,recordedBy:actorId,recordedByNameSnapshot:'Cashier',recordedAt:new Date(),runningBalancePaise:balance,notes:input.notes}],{session});
        (cash as any)[field]+=input.amountPaise;
        cash.expectedClosingCashPaise=balance;
        await cash.save({session});
        result=rows[0];
      });
      return result;
    }finally{await session.endSession();}
  }

  async closeCashSession(clinicId: string, branchId: string, cashSessionId: string, actualClosingCashPaise: number, actorId?: string) {
    const cashSession = await CashSessionModel.findOne({ _id: cashSessionId, clinicId, branchId, archivedAt: null });
    if (!cashSession) throw new NotFoundError('Cash session');
    if (cashSession.status !== 'open') throw new BadRequestError('The cash counter is already closed');

    if(!Number.isSafeInteger(actualClosingCashPaise)||actualClosingCashPaise<0)throw new BadRequestError('Invalid counted cash amount');
    const discrepancy = actualClosingCashPaise - cashSession.expectedClosingCashPaise;

    cashSession.actualClosingCashPaise = actualClosingCashPaise;
    cashSession.discrepancyPaise = discrepancy;
    cashSession.closedAt = new Date();
    cashSession.closedBy = new Types.ObjectId(actorId || 'system');
    cashSession.status = 'closed';
    await cashSession.save();

    await createAuditLog({
      clinicId, branchId, actorId,
      module: 'cash_management',
      resourceType: 'cash_session',
      resourceId: cashSession._id,
      resourceIdentifier: cashSession.sessionNumber,
      action: 'status_change',
      summary: `Cash counter closed: expected ₹${cashSession.expectedClosingCashPaise / 100}, actual ₹${actualClosingCashPaise / 100}, discrepancy ₹${discrepancy / 100}`,
      newSnapshot: { actualClosingCashPaise, discrepancyPaise: discrepancy },
      severity: discrepancy !== 0 ? 'warning' : 'info'
    });

    return cashSession;
  }

  async getCashSessionSummary(clinicId: string, branchId: string, cashSessionId?: string) {
    const filter: any = { clinicId, branchId, archivedAt: null };
    if (cashSessionId) filter._id = cashSessionId;

    const sessions = await CashSessionModel.find(filter).sort({ openedAt: -1 }).lean();
    return sessions;
  }

  async createCashClosing(clinicId: string, branchId: string, input: {
    cashSessionId: string;
    actualDrawerPaise: number;
    denominations: Array<{ denominationPaise: number; count: number }>;
    notes?: string;
  }, actorId?: string) {
    const cashSession = await CashSessionModel.findOne({ _id: input.cashSessionId, clinicId, branchId, archivedAt: null });
    if (!cashSession) throw new NotFoundError('Cash session');

    if(cashSession.status!=='closed')throw new BadRequestError('Close cash session before reconciliation');
    if(await CashClosingModel.exists({clinicId,branchId,cashSessionId:cashSession._id}))throw new BadRequestError('Cash closing already recorded');
    if(!Number.isSafeInteger(input.actualDrawerPaise)||input.actualDrawerPaise<0||!Array.isArray(input.denominations)||input.denominations.some(d=>!Number.isSafeInteger(d.count)||d.count<0||!Number.isSafeInteger(d.denominationPaise)||d.denominationPaise<=0))throw new BadRequestError('Invalid cash denomination count');
    const totalDenomination = input.denominations.reduce((sum, d) => sum + (d.denominationPaise * d.count), 0);
    if(input.denominations.length&&totalDenomination!==input.actualDrawerPaise)throw new BadRequestError('Denomination total must match counted cash');
    const discrepancy = input.actualDrawerPaise - cashSession.expectedClosingCashPaise;
    if(discrepancy!==0&&!input.notes?.trim())throw new BadRequestError('Cash discrepancy reason is required');

    const closing = await CashClosingModel.create({
      clinicId: new Types.ObjectId(clinicId),
      branchId: new Types.ObjectId(branchId),
      cashSessionId: new Types.ObjectId(input.cashSessionId),
      closingNumber: `CLS-${Date.now()}`,
      closingDate: new Date(),
      totalCashCollectedPaise: cashSession.cashReceivedPaise,
      totalCardPaise: 0,
      totalUpiPaise: 0,
      totalOtherPaise: 0,
      totalRefundsPaise: cashSession.cashRefundedPaise,
      expectedDrawerPaise: cashSession.expectedClosingCashPaise,
      actualDrawerPaise: input.actualDrawerPaise,
      discrepancyPaise: discrepancy,
      denominations: input.denominations.map(d => ({
        denominationPaise: d.denominationPaise,
        count: d.count,
        totalPaise: d.denominationPaise * d.count
      })),
      status: discrepancy !== 0 ? 'discrepancy_flagged' : 'submitted',
      notes: input.notes,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined,
      updatedBy: actorId ? new Types.ObjectId(actorId) : undefined
    });

    cashSession.status = 'reconciled';
    await cashSession.save();

    await createAuditLog({
      clinicId, branchId, actorId,
      module: 'cash_management',
      resourceType: 'cash_closing',
      resourceId: closing._id,
      resourceIdentifier: closing.closingNumber,
      action: 'create',
      summary: `Cash closing created: expected ₹${cashSession.expectedClosingCashPaise / 100}, actual ₹${input.actualDrawerPaise / 100}`,
      newSnapshot: { discrepancyPaise: discrepancy },
      severity: discrepancy !== 0 ? 'warning' : 'info'
    });

    return closing;
  }

  async listCashClosings(clinicId: string, branchId: string, pagination: PaginationParams) {
    const filter = { clinicId, branchId, archivedAt: null };
    const [items, total] = await Promise.all([
      CashClosingModel.find(filter).sort({ closingDate: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      CashClosingModel.countDocuments(filter)
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async approveCashVariance(clinicId: string, branchId: string, closingId: string, actorId?: string) {
    const closing = await CashClosingModel.findOne({ _id: closingId, clinicId, branchId, archivedAt: null });
    if (!closing) throw new NotFoundError('Cash closing');
    if (closing.status !== 'discrepancy_flagged') throw new BadRequestError('Only discrepancy-flagged closings can be approved');

    closing.status = 'verified';
    closing.verifiedBy = new Types.ObjectId(actorId || 'system');
    closing.verifiedAt = new Date();
    await closing.save();

    await createAuditLog({
      clinicId, branchId, actorId,
      module: 'cash_management',
      resourceType: 'cash_closing',
      resourceId: closing._id,
      resourceIdentifier: closing.closingNumber,
      action: 'approve',
      summary: `Cash variance approved for closing ${closing.closingNumber}`,
      newSnapshot: { status: 'verified' },
      severity: 'info'
    });

    return closing;
  }
}

export const paymentsService = new PaymentsService();

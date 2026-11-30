import mongoose, { Schema, Document, Types } from 'mongoose';

// ============================================================================
// Enums & Constants
// ============================================================================

export const INVOICE_TYPES = ['consultation', 'follow_up', 'procedure', 'service', 'package', 'pharmacy', 'mixed', 'credit', 'advance'] as const;
export type InvoiceType = (typeof INVOICE_TYPES)[number];

export const INVOICE_STATUSES = [
  'draft', 'unpaid', 'partially_paid', 'paid', 'cancelled', 'partially_refunded', 'refunded', 'adjusted'
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_STATUSES = ['initiated', 'pending', 'successful', 'failed', 'cancelled', 'reversed', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const LINE_ITEM_TYPES = ['service', 'consultation', 'procedure', 'package', 'medicine', 'misc', 'advance', 'discount'] as const;
export type LineItemType = (typeof LINE_ITEM_TYPES)[number];

export const PAYMENT_METHODS = ['cash', 'upi', 'card', 'bank_transfer', 'cheque', 'advance_adjustment', 'insurance', 'online_gateway'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const REFUND_STATUSES = ['requested', 'pending_approval', 'approved', 'processing', 'completed', 'failed', 'rejected'] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

export const CASH_SESSION_STATUSES = ['open', 'closed', 'reconciled'] as const;
export type CashSessionStatus = (typeof CASH_SESSION_STATUSES)[number];

export const CASH_CLOSING_STATUSES = ['submitted', 'verified', 'discrepancy_flagged', 'approved'] as const;
export type CashClosingStatus = (typeof CASH_CLOSING_STATUSES)[number];

const integerPaise = {
  validator: Number.isInteger,
  message: 'Money fields must be integers in paise (minor currency unit)',
};

const tenantRefs = {
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
};

const auditRefs = {
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
};

// ============================================================================
// 1. Invoice Line Item (embedded)
// ============================================================================

export interface IInvoiceLineItem extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  patientId: Types.ObjectId;
  lineNumber: number;
  itemType: LineItemType;
  serviceId?: Types.ObjectId;
  serviceCodeSnapshot?: string;
  medicineId?: Types.ObjectId;
  medicineBatchId?: Types.ObjectId;
  treatmentPackageId?: Types.ObjectId;
  procedureRecordId?: Types.ObjectId;
  doctorId?: Types.ObjectId;
  itemCode?: string;
  description: string;
  hsnSacCode?: string;
  quantity: number;
  unitName?: string;
  unitPricePaise: number;
  grossAmountPaise: number;
  discountType: 'none' | 'flat' | 'percent';
  discountValue: number;
  discountAmountPaise: number;
  taxableAmountPaise: number;
  taxRateBps: number;
  cgstRateBps: number;
  sgstRateBps: number;
  igstRateBps: number;
  cgstAmountPaise: number;
  sgstAmountPaise: number;
  igstAmountPaise: number;
  taxAmountPaise: number;
  netAmountPaise: number;
  isTaxInclusive: boolean;
  status: 'active' | 'voided' | 'credited';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceLineItemSchema = new Schema({
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  lineNumber: { type: Number, required: true, min: 1 },
  itemType: { type: String, enum: LINE_ITEM_TYPES, required: true },
  serviceId: { type: Schema.Types.ObjectId, ref: 'Service' },
  serviceCodeSnapshot: { type: String, trim: true, uppercase: true },
  medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine' },
  medicineBatchId: { type: Schema.Types.ObjectId, ref: 'MedicineBatch' },
  treatmentPackageId: { type: Schema.Types.ObjectId, ref: 'TreatmentPackage' },
  procedureRecordId: { type: Schema.Types.ObjectId, ref: 'ProcedureRecord' },
  doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor' },
  itemCode: { type: String, trim: true, uppercase: true },
  description: { type: String, required: true, trim: true, maxlength: 300 },
  hsnSacCode: { type: String, trim: true, maxlength: 20 },
  quantity: { type: Number, required: true, min: 1 },
  unitName: { type: String, trim: true, maxlength: 40 },
  unitPricePaise: { type: Number, required: true, min: 0, validate: integerPaise },
  grossAmountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  discountType: { type: String, enum: ['none', 'flat', 'percent'], default: 'none' },
  discountValue: { type: Number, default: 0, min: 0 },
  discountAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  taxableAmountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  taxRateBps: { type: Number, default: 0, min: 0, max: 10000 },
  cgstRateBps: { type: Number, default: 0, min: 0, max: 10000 },
  sgstRateBps: { type: Number, default: 0, min: 0, max: 10000 },
  igstRateBps: { type: Number, default: 0, min: 0, max: 10000 },
  cgstAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  sgstAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  igstAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  taxAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  netAmountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  isTaxInclusive: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'voided', 'credited'], default: 'active' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { _id: false, timestamps: true }) as any;

// ============================================================================
// 2. Invoice (header)
// ============================================================================

export interface IInvoice extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  invoiceNumber: string;
  financialYear: string;
  invoiceType: InvoiceType;
  gstRegisteredAtBilling?: boolean;
  patientId: Types.ObjectId;
  patientUhidSnapshot: string;
  patientNameSnapshot: string;
  patientAgeSnapshot?: number;
  patientGenderSnapshot?: string;
  patientMobileSnapshot: string;
  doctorId?: Types.ObjectId;
  doctorNameSnapshot?: string;
  visitId?: Types.ObjectId;
  appointmentId?: Types.ObjectId;
  opdTokenId?: Types.ObjectId;
  billingEmployeeId: Types.ObjectId;
  billingEmployeeNameSnapshot: string;
  currency: string;
  lineItems: IInvoiceLineItem[];
  subtotalPaise: number;
  totalItemDiscountsPaise: number;
  invoiceLevelDiscountType: 'none' | 'flat' | 'percent';
  invoiceLevelDiscountValue: number;
  invoiceLevelDiscountAmountPaise: number;
  discountReason?: string;
  discountApprovedBy?: Types.ObjectId;
  discountApprovedAt?: Date;
  discountReasonText?: string;
  taxableTotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  taxTotalPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  paidAmountPaise: number;
  advanceAppliedPaise: number;
  outstandingAmountPaise: number;
  refundedAmountPaise: number;
  creditNoteAmountPaise: number;
  status: InvoiceStatus;
  paymentStatus: PaymentStatus;
  isLocked: boolean;
  finalizedAt?: Date;
  cancelledAt?: Date;
  cancelReason?: string;
  cancelledBy?: Types.ObjectId;
  voidedAt?: Date;
  voidReason?: string;
  voidedBy?: Types.ObjectId;
  notes?: string;
  paymentTerms?: string;
  dueDate?: Date;
  pricingRuleUsed?: string;
  pdfFileId?: Types.ObjectId;
  printCount: number;
  lastPrintedAt?: Date;
}

const InvoiceSchema = new Schema<IInvoice>({
  ...tenantRefs,
  invoiceNumber: { type: String, required: true, trim: true, uppercase: true },
  financialYear: { type: String, required: true, trim: true },
  invoiceType: { type: String, enum: INVOICE_TYPES, default: 'consultation', index: true },
  gstRegisteredAtBilling: { type: Boolean },
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  patientUhidSnapshot: { type: String, required: true, trim: true },
  patientNameSnapshot: { type: String, required: true, trim: true },
  patientAgeSnapshot: { type: Number },
  patientGenderSnapshot: { type: String, trim: true },
  patientMobileSnapshot: { type: String, required: true, trim: true },
  doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', index: true },
  doctorNameSnapshot: { type: String, trim: true },
  visitId: { type: Schema.Types.ObjectId, ref: 'Consultation' },
  appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' },
  opdTokenId: { type: Schema.Types.ObjectId, ref: 'OpdToken' },
  billingEmployeeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  billingEmployeeNameSnapshot: { type: String, required: true, trim: true },
  currency: { type: String, default: 'INR', uppercase: true },
  lineItems: { type: [InvoiceLineItemSchema], default: [] },
  subtotalPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  totalItemDiscountsPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  invoiceLevelDiscountType: { type: String, enum: ['none', 'flat', 'percent'], default: 'none' },
  invoiceLevelDiscountValue: { type: Number, default: 0, min: 0 },
  invoiceLevelDiscountAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  discountReason: { type: String, trim: true, maxlength: 300 },
  discountApprovedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  discountApprovedAt: { type: Date },
  discountReasonText: { type: String, trim: true, maxlength: 500 },
  taxableTotalPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  cgstTotalPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  sgstTotalPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  igstTotalPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  taxTotalPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  roundOffPaise: { type: Number, default: 0, validate: integerPaise },
  grandTotalPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  paidAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  advanceAppliedPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  outstandingAmountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  refundedAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  creditNoteAmountPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  status: { type: String, enum: INVOICE_STATUSES, default: 'draft', index: true },
  paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'initiated', index: true },
  isLocked: { type: Boolean, default: false },
  finalizedAt: { type: Date },
  cancelledAt: { type: Date },
  cancelReason: { type: String, trim: true, maxlength: 400 },
  cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  voidedAt: { type: Date },
  voidReason: { type: String, trim: true, maxlength: 400 },
  voidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  notes: { type: String, trim: true, maxlength: 1000 },
  paymentTerms: { type: String, trim: true, maxlength: 200 },
  dueDate: { type: Date },
  pricingRuleUsed: { type: String, trim: true, maxlength: 200 },
  pdfFileId: { type: Schema.Types.ObjectId, ref: 'FileRecord' },
  printCount: { type: Number, default: 0, min: 0 },
  lastPrintedAt: { type: Date },
}, { timestamps: true });

InvoiceSchema.index({ clinicId: 1, invoiceNumber: 1 }, { unique: true });
InvoiceSchema.index({ clinicId: 1, branchId: 1, invoiceNumber: 1 }, { unique: true });
InvoiceSchema.index({ clinicId: 1, branchId: 1, financialYear: 1, invoiceNumber: 1 }, { unique: true });
InvoiceSchema.index({ clinicId: 1, patientId: 1, createdAt: -1 });
InvoiceSchema.index({ clinicId: 1, status: 1, paymentStatus: 1, dueDate: 1 });
InvoiceSchema.index({ clinicId: 1, doctorId: 1, createdAt: -1 });
InvoiceSchema.index({ clinicId: 1, invoiceType: 1, status: 1 });
InvoiceSchema.index({ invoiceNumber: 'text', patientNameSnapshot: 'text', patientUhidSnapshot: 'text', patientMobileSnapshot: 'text' });

export const Invoice =
  (mongoose.models.Invoice as mongoose.Model<IInvoice>) ||
  mongoose.model<IInvoice>('Invoice', InvoiceSchema);

// ============================================================================
// 3. Invoice Snapshot (immutable historical copy)
// ============================================================================

export interface IInvoiceSnapshot extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  invoiceNumber: string;
  snapshotType: 'finalized' | 'cancelled' | 'refunded' | 'adjusted';
  snapshotData: Record<string, unknown>;
  createdBy?: Types.ObjectId;
  createdAt: Date;
}

const InvoiceSnapshotSchema = new Schema<IInvoiceSnapshot>({
  ...tenantRefs,
  invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
  invoiceNumber: { type: String, required: true, trim: true },
  snapshotType: { type: String, enum: ['finalized', 'cancelled', 'refunded', 'adjusted'], required: true },
  snapshotData: { type: Schema.Types.Mixed, required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

InvoiceSnapshotSchema.index({ clinicId: 1, invoiceId: 1, snapshotType: 1 });
InvoiceSnapshotSchema.index({ clinicId: 1, createdAt: -1 });

export const InvoiceSnapshot =
  (mongoose.models.InvoiceSnapshot as mongoose.Model<IInvoiceSnapshot>) ||
  mongoose.model<IInvoiceSnapshot>('InvoiceSnapshot', InvoiceSnapshotSchema);

// ============================================================================
// 4. Invoice Sequence (configurable numbering)
// ============================================================================

export interface IInvoiceSequence extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  entityType: 'invoice' | 'payment' | 'refund' | 'credit_note' | 'advance_receipt';
  prefix: string;
  suffix?: string;
  separator: string;
  paddingLength: number;
  resetPolicy: 'never' | 'daily' | 'monthly' | 'financial_year' | 'calendar_year';
  currentValue: number;
  lastResetKey: string;
  lastResetAt?: Date;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceSequenceSchema = new Schema<IInvoiceSequence>({
  ...tenantRefs,
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
  entityType: { type: String, required: true, index: true },
  prefix: { type: String, required: true, trim: true, uppercase: true },
  suffix: { type: String, trim: true, uppercase: true },
  separator: { type: String, default: '-', trim: true },
  paddingLength: { type: Number, required: true, default: 5, min: 2, max: 12 },
  resetPolicy: { type: String, enum: ['never', 'daily', 'monthly', 'financial_year', 'calendar_year'], default: 'financial_year' },
  currentValue: { type: Number, required: true, default: 0, min: 0 },
  lastResetKey: { type: String, trim: true },
  lastResetAt: { type: Date },
  isActive: { type: Boolean, default: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

InvoiceSequenceSchema.index({ clinicId: 1, branchId: 1, entityType: 1 }, { unique: true });

export const InvoiceSequence =
  (mongoose.models.InvoiceSequence as mongoose.Model<IInvoiceSequence>) ||
  mongoose.model<IInvoiceSequence>('InvoiceSequence', InvoiceSequenceSchema);

// ============================================================================
// 5. Payment Allocation (payment -> invoice mapping)
// ============================================================================

export interface IPaymentAllocation extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  paymentId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  amountAllocatedPaise: number;
  allocatedAt: Date;
  allocatedBy?: Types.ObjectId;
  createdAt: Date;
}

const PaymentAllocationSchema = new Schema<IPaymentAllocation>({
  ...tenantRefs,
  paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
  amountAllocatedPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  allocatedAt: { type: Date, required: true, default: Date.now },
  allocatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

PaymentAllocationSchema.index({ clinicId: 1, paymentId: 1, invoiceId: 1 }, { unique: true });
PaymentAllocationSchema.index({ clinicId: 1, invoiceId: 1 });

export const PaymentAllocation =
  (mongoose.models.PaymentAllocation as mongoose.Model<IPaymentAllocation>) ||
  mongoose.model<IPaymentAllocation>('PaymentAllocation', PaymentAllocationSchema);

// ============================================================================
// 6. Payment Receipt (separate receipt document)
// ============================================================================

export interface IPaymentReceipt extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  receiptNumber: string;
  paymentId: Types.ObjectId;
  invoiceId?: Types.ObjectId;
  patientId: Types.ObjectId;
  patientNameSnapshot: string;
  patientUhidSnapshot: string;
  amountPaise: number;
  paymentMethod: PaymentMethod;
  transactionReference?: string;
  receivedBy: Types.ObjectId;
  receivedByNameSnapshot: string;
  receivedAt: Date;
  balanceDueAfterPaise: number;
  notes?: string;
  pdfFileId?: Types.ObjectId;
  printedCount: number;
  lastPrintedAt?: Date;
}

const PaymentReceiptSchema = new Schema<IPaymentReceipt>({
  ...tenantRefs,
  receiptNumber: { type: String, required: true, trim: true },
  paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  patientNameSnapshot: { type: String, required: true, trim: true },
  patientUhidSnapshot: { type: String, required: true, trim: true },
  amountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
  transactionReference: { type: String, trim: true },
  receivedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  receivedByNameSnapshot: { type: String, required: true, trim: true },
  receivedAt: { type: Date, required: true, default: Date.now },
  balanceDueAfterPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  notes: { type: String, trim: true, maxlength: 1000 },
  pdfFileId: { type: Schema.Types.ObjectId, ref: 'FileRecord' },
  printedCount: { type: Number, default: 0, min: 0 },
  lastPrintedAt: { type: Date },
}, { timestamps: true });

PaymentReceiptSchema.index({ clinicId: 1, receiptNumber: 1 }, { unique: true });
PaymentReceiptSchema.index({ clinicId: 1, patientId: 1, receivedAt: -1 });
PaymentReceiptSchema.index({ clinicId: 1, paymentMethod: 1, receivedAt: -1 });

export const PaymentReceipt =
  (mongoose.models.PaymentReceipt as mongoose.Model<IPaymentReceipt>) ||
  mongoose.model<IPaymentReceipt>('PaymentReceipt', PaymentReceiptSchema);

// ============================================================================
// 7. Refund Request
// ============================================================================

export interface IRefundRequest extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  refundNumber: string;
  originalInvoiceId: Types.ObjectId;
  originalPaymentId?: Types.ObjectId;
  patientId: Types.ObjectId;
  patientNameSnapshot: string;
  patientUhidSnapshot: string;
  refundAmountPaise: number;
  refundReason: string;
  refundMethod: PaymentMethod;
  requestedBy: Types.ObjectId;
  requestedByNameSnapshot: string;
  requestedAt: Date;
  approvedBy?: Types.ObjectId;
  approvedByNameSnapshot?: string;
  approvedAt?: Date;
  rejectionReason?: string;
  status: RefundStatus;
  processedBy?: Types.ObjectId;
  processedAt?: Date;
  transactionReference?: string;
  notes?: string;
}

const RefundRequestSchema = new Schema<IRefundRequest>({
  ...tenantRefs,
  refundNumber: { type: String, required: true, trim: true },
  originalInvoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
  originalPaymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  patientNameSnapshot: { type: String, required: true, trim: true },
  patientUhidSnapshot: { type: String, required: true, trim: true },
  refundAmountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  refundReason: { type: String, required: true, trim: true, maxlength: 500 },
  refundMethod: { type: String, enum: PAYMENT_METHODS, required: true },
  requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  requestedByNameSnapshot: { type: String, required: true, trim: true },
  requestedAt: { type: Date, required: true, default: Date.now },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  approvedByNameSnapshot: { type: String, trim: true },
  approvedAt: { type: Date },
  rejectionReason: { type: String, trim: true, maxlength: 500 },
  status: { type: String, enum: REFUND_STATUSES, default: 'requested', index: true },
  processedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  processedAt: { type: Date },
  transactionReference: { type: String, trim: true },
  notes: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

RefundRequestSchema.index({ clinicId: 1, refundNumber: 1 }, { unique: true });
RefundRequestSchema.index({ clinicId: 1, patientId: 1, createdAt: -1 });
RefundRequestSchema.index({ clinicId: 1, status: 1 });

export const RefundRequest =
  (mongoose.models.RefundRequest as mongoose.Model<IRefundRequest>) ||
  mongoose.model<IRefundRequest>('RefundRequest', RefundRequestSchema);

// ============================================================================
// 8. Credit Note
// ============================================================================

export interface ICreditNote extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  creditNoteNumber: string;
  originalInvoiceId: Types.ObjectId;
  patientId: Types.ObjectId;
  patientNameSnapshot: string;
  patientUhidSnapshot: string;
  creditAmountPaise: number;
  taxAdjustmentPaise: number;
  reason: string;
  requestedBy: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  status: 'draft' | 'issued' | 'applied' | 'voided';
  pdfFileId?: Types.ObjectId;
  notes?: string;
}

const CreditNoteSchema = new Schema<ICreditNote>({
  ...tenantRefs,
  creditNoteNumber: { type: String, required: true, trim: true },
  originalInvoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  patientNameSnapshot: { type: String, required: true, trim: true },
  patientUhidSnapshot: { type: String, required: true, trim: true },
  creditAmountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  taxAdjustmentPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  reason: { type: String, required: true, trim: true, maxlength: 500 },
  requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  approvedAt: { type: Date },
  status: { type: String, enum: ['draft', 'issued', 'applied', 'voided'], default: 'draft', index: true },
  pdfFileId: { type: Schema.Types.ObjectId, ref: 'FileRecord' },
  notes: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

CreditNoteSchema.index({ clinicId: 1, creditNoteNumber: 1 }, { unique: true });
CreditNoteSchema.index({ clinicId: 1, originalInvoiceId: 1 });
CreditNoteSchema.index({ clinicId: 1, patientId: 1, createdAt: -1 });

export const CreditNote =
  (mongoose.models.CreditNote as mongoose.Model<ICreditNote>) ||
  mongoose.model<ICreditNote>('CreditNote', CreditNoteSchema);

// ============================================================================
// 9. Patient Advance (unapplied prepayment liability)
// ============================================================================

export interface IPatientAdvance extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  advanceNumber: string;
  patientId: Types.ObjectId;
  patientNameSnapshot: string;
  patientUhidSnapshot: string;
  amountReceivedPaise: number;
  amountAppliedPaise: number;
  amountRefundedPaise: number;
  balancePaise: number;
  paymentMethod: PaymentMethod;
  transactionReference?: string;
  receivedBy: Types.ObjectId;
  receivedByNameSnapshot: string;
  receivedAt: Date;
  expiresAt?: Date;
  status: 'active' | 'partially_applied' | 'fully_applied' | 'refunded' | 'expired';
  notes?: string;
}

const PatientAdvanceSchema = new Schema<IPatientAdvance>({
  ...tenantRefs,
  advanceNumber: { type: String, required: true, trim: true },
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  patientNameSnapshot: { type: String, required: true, trim: true },
  patientUhidSnapshot: { type: String, required: true, trim: true },
  amountReceivedPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  amountAppliedPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  amountRefundedPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  balancePaise: { type: Number, required: true, min: 0, validate: integerPaise },
  paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
  transactionReference: { type: String, trim: true },
  receivedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  receivedByNameSnapshot: { type: String, required: true, trim: true },
  receivedAt: { type: Date, required: true, default: Date.now },
  expiresAt: { type: Date },
  status: { type: String, enum: ['active', 'partially_applied', 'fully_applied', 'refunded', 'expired'], default: 'active', index: true },
  notes: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

PatientAdvanceSchema.index({ clinicId: 1, advanceNumber: 1 }, { unique: true });
PatientAdvanceSchema.index({ clinicId: 1, patientId: 1, status: 1 });
PatientAdvanceSchema.index({ clinicId: 1, balancePaise: 1 });

export const PatientAdvance =
  (mongoose.models.PatientAdvance as mongoose.Model<IPatientAdvance>) ||
  mongoose.model<IPatientAdvance>('PatientAdvance', PatientAdvanceSchema);

// ============================================================================
// 10. Advance Allocation (advance -> invoice mapping)
// ============================================================================

export interface IAdvanceAllocation extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  advanceId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  amountAllocatedPaise: number;
  allocatedAt: Date;
  allocatedBy?: Types.ObjectId;
  createdAt: Date;
}

const AdvanceAllocationSchema = new Schema<IAdvanceAllocation>({
  ...tenantRefs,
  advanceId: { type: Schema.Types.ObjectId, ref: 'PatientAdvance', required: true, index: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
  amountAllocatedPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  allocatedAt: { type: Date, required: true, default: Date.now },
  allocatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

AdvanceAllocationSchema.index({ clinicId: 1, advanceId: 1, invoiceId: 1 }, { unique: true });
AdvanceAllocationSchema.index({ clinicId: 1, invoiceId: 1 });

export const AdvanceAllocation =
  (mongoose.models.AdvanceAllocation as mongoose.Model<IAdvanceAllocation>) ||
  mongoose.model<IAdvanceAllocation>('AdvanceAllocation', AdvanceAllocationSchema);

// ============================================================================
// 11. Cash Session (cash counter opening)
// ============================================================================

export interface ICashSession extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  sessionNumber: string;
  cashierId: Types.ObjectId;
  cashierNameSnapshot: string;
  counterName: string;
  openedAt: Date;
  openedBy: Types.ObjectId;
  openingCashBalancePaise: number;
  cashReceivedPaise: number;
  cashRefundedPaise: number;
  cashExpensesPaise: number;
  cashDepositsPaise: number;
  cashWithdrawalsPaise: number;
  cashTransfersInPaise: number;
  cashTransfersOutPaise: number;
  expectedClosingCashPaise: number;
  actualClosingCashPaise?: number;
  discrepancyPaise?: number;
  closedAt?: Date;
  closedBy?: Types.ObjectId;
  status: CashSessionStatus;
  notes?: string;
}

const CashSessionSchema = new Schema<ICashSession>({
  ...tenantRefs,
  sessionNumber: { type: String, required: true, trim: true },
  cashierId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  cashierNameSnapshot: { type: String, required: true, trim: true },
  counterName: { type: String, required: true, trim: true },
  openedAt: { type: Date, required: true, default: Date.now },
  openedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  openingCashBalancePaise: { type: Number, required: true, min: 0, validate: integerPaise },
  cashReceivedPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  cashRefundedPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  cashExpensesPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  cashDepositsPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  cashWithdrawalsPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  cashTransfersInPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  cashTransfersOutPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  expectedClosingCashPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  actualClosingCashPaise: { type: Number, min: 0, validate: integerPaise },
  discrepancyPaise: { type: Number, validate: integerPaise },
  closedAt: { type: Date },
  closedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  status: { type: String, enum: CASH_SESSION_STATUSES, default: 'open', index: true },
  notes: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

CashSessionSchema.index({ clinicId: 1, sessionNumber: 1 }, { unique: true });
CashSessionSchema.index({ clinicId: 1, branchId: 1, status: 1, openedAt: -1 });
CashSessionSchema.index({ clinicId: 1, cashierId: 1, openedAt: -1 });

export const CashSession =
  (mongoose.models.CashSession as mongoose.Model<ICashSession>) ||
  mongoose.model<ICashSession>('CashSession', CashSessionSchema);

// ============================================================================
// 12. Cash Movement (individual cash transaction)
// ============================================================================

export interface ICashMovement extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  cashSessionId: Types.ObjectId;
  movementNumber: string;
  movementType: 'receipt' | 'refund' | 'expense' | 'deposit' | 'withdrawal' | 'transfer_in' | 'transfer_out';
  amountPaise: number;
  paymentMethod: PaymentMethod;
  referenceType: 'invoice' | 'advance' | 'refund' | 'expense' | 'adjustment';
  referenceId: Types.ObjectId;
  referenceNumber?: string;
  transactionReference?: string;
  recordedBy: Types.ObjectId;
  recordedByNameSnapshot: string;
  recordedAt: Date;
  runningBalancePaise: number;
  notes?: string;
}

const CashMovementSchema = new Schema<ICashMovement>({
  ...tenantRefs,
  cashSessionId: { type: Schema.Types.ObjectId, ref: 'CashSession', required: true, index: true },
  movementNumber: { type: String, required: true, trim: true },
  movementType: { type: String, required: true, index: true },
  amountPaise: { type: Number, required: true, validate: integerPaise },
  paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
  referenceType: { type: String, enum: ['invoice', 'advance', 'refund', 'expense', 'adjustment'], required: true },
  referenceId: { type: Schema.Types.ObjectId, required: true, index: true },
  referenceNumber: { type: String, trim: true },
  transactionReference: { type: String, trim: true },
  recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  recordedByNameSnapshot: { type: String, required: true, trim: true },
  recordedAt: { type: Date, required: true, default: Date.now },
  runningBalancePaise: { type: Number, required: true, validate: integerPaise },
  notes: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

CashMovementSchema.index({ clinicId: 1, cashSessionId: 1, recordedAt: -1 });
CashMovementSchema.index({ clinicId: 1, movementType: 1, recordedAt: -1 });

export const CashMovement =
  (mongoose.models.CashMovement as mongoose.Model<ICashMovement>) ||
  mongoose.model<ICashMovement>('CashMovement', CashMovementSchema);

// ============================================================================
// 13. Cash Closing (day closing reconciliation)
// ============================================================================

export interface ICashClosing extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  cashSessionId: Types.ObjectId;
  closingNumber: string;
  closingDate: Date;
  totalCashCollectedPaise: number;
  totalCardPaise: number;
  totalUpiPaise: number;
  totalOtherPaise: number;
  totalRefundsPaise: number;
  expectedDrawerPaise: number;
  actualDrawerPaise: number;
  discrepancyPaise: number;
  denominations: { denominationPaise: number; count: number; totalPaise: number }[];
  verifiedBy?: Types.ObjectId;
  verifiedAt?: Date;
  status: CashClosingStatus;
  notes?: string;
}

const CashClosingSchema = new Schema<ICashClosing>({
  ...tenantRefs,
  cashSessionId: { type: Schema.Types.ObjectId, ref: 'CashSession', required: true },
  closingNumber: { type: String, required: true, trim: true },
  closingDate: { type: Date, required: true, default: Date.now },
  totalCashCollectedPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  totalCardPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  totalUpiPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  totalOtherPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  totalRefundsPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  expectedDrawerPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  actualDrawerPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  discrepancyPaise: { type: Number, required: true, validate: integerPaise },
  denominations: [{
    denominationPaise: { type: Number, required: true, min: 0, validate: integerPaise },
    count: { type: Number, required: true, min: 0 },
    totalPaise: { type: Number, required: true, min: 0, validate: integerPaise }
  }],
  verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  verifiedAt: { type: Date },
  status: { type: String, enum: CASH_CLOSING_STATUSES, default: 'submitted', index: true },
  notes: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

CashClosingSchema.index({ clinicId: 1, closingNumber: 1 }, { unique: true });
CashClosingSchema.index({ clinicId: 1, cashSessionId: 1 }, { unique: true });
CashClosingSchema.index({ clinicId: 1, branchId: 1, closingDate: -1 });

export const CashClosing =
  (mongoose.models.CashClosing as mongoose.Model<ICashClosing>) ||
  mongoose.model<ICashClosing>('CashClosing', CashClosingSchema);

// ============================================================================
// 14. Print Setting (A5 print configuration)
// ============================================================================

export interface IPrintSetting extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  paperSize: 'A5' | 'A4' | 'custom';
  orientation: 'portrait' | 'landscape';
  marginTopMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  marginRightMm: number;
  fontFamily: string;
  fontSizePx: number;
  clinicLogoVisibility: boolean;
  logoSizeMm: number;
  logoAlignment: 'left' | 'center' | 'right';
  headerVisibility: boolean;
  footerVisibility: boolean;
  doctorNameVisibility: boolean;
  patientAgeVisibility: boolean;
  tokenVisibility: boolean;
  taxColumnVisibility: boolean;
  amountInWordsVisibility: boolean;
  signatureSectionVisibility: boolean;
  qrCodeVisibility: boolean;
  duplicateCopyLabel: boolean;
  blackAndWhiteMode: boolean;
  oxfordBlueBranding: boolean;
  preprintedLetterheadMode: boolean;
  headerSpacingForPreprintedMm: number;
  isDefault: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PrintSettingSchema = new Schema<IPrintSetting>({
  ...tenantRefs,
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
  paperSize: { type: String, enum: ['A5', 'A4', 'custom'], default: 'A5' },
  orientation: { type: String, enum: ['portrait', 'landscape'], default: 'portrait' },
  marginTopMm: { type: Number, default: 8, min: 0 },
  marginBottomMm: { type: Number, default: 8, min: 0 },
  marginLeftMm: { type: Number, default: 8, min: 0 },
  marginRightMm: { type: Number, default: 8, min: 0 },
  fontFamily: { type: String, default: 'Inter', trim: true },
  fontSizePx: { type: Number, default: 9, min: 6, max: 16 },
  clinicLogoVisibility: { type: Boolean, default: true },
  logoSizeMm: { type: Number, default: 25, min: 10, max: 100 },
  logoAlignment: { type: String, enum: ['left', 'center', 'right'], default: 'left' },
  headerVisibility: { type: Boolean, default: true },
  footerVisibility: { type: Boolean, default: true },
  doctorNameVisibility: { type: Boolean, default: true },
  patientAgeVisibility: { type: Boolean, default: true },
  tokenVisibility: { type: Boolean, default: true },
  taxColumnVisibility: { type: Boolean, default: true },
  amountInWordsVisibility: { type: Boolean, default: true },
  signatureSectionVisibility: { type: Boolean, default: true },
  qrCodeVisibility: { type: Boolean, default: true },
  duplicateCopyLabel: { type: Boolean, default: false },
  blackAndWhiteMode: { type: Boolean, default: false },
  oxfordBlueBranding: { type: Boolean, default: true },
  preprintedLetterheadMode: { type: Boolean, default: false },
  headerSpacingForPreprintedMm: { type: Number, default: 0, min: 0 },
  isDefault: { type: Boolean, default: false },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

PrintSettingSchema.index({ clinicId: 1, branchId: 1, isDefault: 1 });
PrintSettingSchema.index({ clinicId: 1, isDefault: 1 });

export const PrintSetting =
  (mongoose.models.PrintSetting as mongoose.Model<IPrintSetting>) ||
  mongoose.model<IPrintSetting>('PrintSetting', PrintSettingSchema);

// ============================================================================
// 15. Print Template
// ============================================================================

export interface IPrintTemplate extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  templateCode: string;
  name: string;
  documentType: 'invoice' | 'payment_receipt' | 'advance_receipt' | 'credit_note';
  htmlTemplate: string;
  cssTemplate: string;
  isDefault: boolean;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PrintTemplateSchema = new Schema<IPrintTemplate>({
  ...tenantRefs,
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
  templateCode: { type: String, required: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  documentType: { type: String, enum: ['invoice', 'payment_receipt', 'advance_receipt', 'credit_note'], required: true },
  htmlTemplate: { type: String, required: true },
  cssTemplate: { type: String, required: true },
  isDefault: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

PrintTemplateSchema.index({ clinicId: 1, templateCode: 1 }, { unique: true });
PrintTemplateSchema.index({ clinicId: 1, documentType: 1, isActive: 1 });

export const PrintTemplate =
  (mongoose.models.PrintTemplate as mongoose.Model<IPrintTemplate>) ||
  mongoose.model<IPrintTemplate>('PrintTemplate', PrintTemplateSchema);

// ============================================================================
// 16. Payment Gateway Order (Razorpay order tracking)
// ============================================================================

export interface IPaymentGatewayOrder extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  orderId: string;
  gateway: 'razorpay' | 'stripe' | 'other';
  invoiceId?: Types.ObjectId;
  patientId?: Types.ObjectId;
  amountPaise: number;
  currency: string;
  status: 'created' | 'paid' | 'failed' | 'cancelled' | 'expired';
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  gatewaySignature?: string;
  webhookProcessed: boolean;
  webhookProcessedAt?: Date;
  idempotencyKey: string;
  customerName?: string;
  customerEmail?: string;
  customerContact?: string;
  notes?: string;
  expiresAt?: Date;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentGatewayOrderSchema = new Schema<IPaymentGatewayOrder>({
  ...tenantRefs,
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
  orderId: { type: String, required: true, trim: true },
  gateway: { type: String, enum: ['razorpay', 'stripe', 'other'], required: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient' },
  amountPaise: { type: Number, required: true, min: 0, validate: integerPaise },
  currency: { type: String, default: 'INR', uppercase: true },
  status: { type: String, enum: ['created', 'paid', 'failed', 'cancelled', 'expired'], default: 'created', index: true },
  gatewayOrderId: { type: String, trim: true },
  gatewayPaymentId: { type: String, trim: true },
  gatewaySignature: { type: String, trim: true },
  webhookProcessed: { type: Boolean, default: false },
  webhookProcessedAt: { type: Date },
  idempotencyKey: { type: String, required: true, trim: true },
  customerName: { type: String, trim: true },
  customerEmail: { type: String, trim: true, lowercase: true },
  customerContact: { type: String, trim: true },
  notes: { type: String, trim: true, maxlength: 1000 },
  expiresAt: { type: Date },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

PaymentGatewayOrderSchema.index({ clinicId: 1, orderId: 1 }, { unique: true });
PaymentGatewayOrderSchema.index({ clinicId: 1, gatewayOrderId: 1 }, { sparse: true });
PaymentGatewayOrderSchema.index({ clinicId: 1, idempotencyKey: 1 }, { unique: true });
PaymentGatewayOrderSchema.index({ clinicId: 1, status: 1, createdAt: -1 });

export const PaymentGatewayOrder =
  (mongoose.models.PaymentGatewayOrder as mongoose.Model<IPaymentGatewayOrder>) ||
  mongoose.model<IPaymentGatewayOrder>('PaymentGatewayOrder', PaymentGatewayOrderSchema);

// ============================================================================
// 17. Webhook Event (duplicate prevention)
// ============================================================================

export interface IWebhookEvent extends Document {
  clinicId: Types.ObjectId;
  provider: string;
  eventId: string;
  eventType: string;
  payload: Record<string, unknown>;
  signatureValid: boolean;
  processed: boolean;
  processedAt?: Date;
  errorMessage?: string;
  createdAt: Date;
}

const WebhookEventSchema = new Schema<IWebhookEvent>({
  ...tenantRefs,
  provider: { type: String, required: true, trim: true, lowercase: true },
  eventId: { type: String, required: true, trim: true },
  eventType: { type: String, required: true, trim: true },
  payload: { type: Schema.Types.Mixed, required: true },
  signatureValid: { type: Boolean, default: false },
  processed: { type: Boolean, default: false },
  processedAt: { type: Date },
  errorMessage: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

WebhookEventSchema.index({ clinicId: 1, provider: 1, eventId: 1 }, { unique: true });
WebhookEventSchema.index({ clinicId: 1, processed: 1, createdAt: 1 });

export const WebhookEvent =
  (mongoose.models.WebhookEvent as mongoose.Model<IWebhookEvent>) ||
  mongoose.model<IWebhookEvent>('WebhookEvent', WebhookEventSchema);

// ============================================================================
// 18. Idempotency Record (duplicate submission protection)
// ============================================================================

export interface IIdempotencyRecord extends Document {
  clinicId: Types.ObjectId;
  idempotencyKey: string;
  endpoint: string;
  requestHash: string;
  responseStatus: number;
  responseBody: Record<string, unknown>;
  createdAt: Date;
  expiresAt: Date;
}

const IdempotencyRecordSchema = new Schema<IIdempotencyRecord>({
  ...tenantRefs,
  idempotencyKey: { type: String, required: true, trim: true },
  endpoint: { type: String, required: true, trim: true },
  requestHash: { type: String, required: true, trim: true },
  responseStatus: { type: Number, required: true },
  responseBody: { type: Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true }
}, { timestamps: true });

IdempotencyRecordSchema.index({ clinicId: 1, idempotencyKey: 1 }, { unique: true });
IdempotencyRecordSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const IdempotencyRecord =
  (mongoose.models.IdempotencyRecord as mongoose.Model<IIdempotencyRecord>) ||
  mongoose.model<IIdempotencyRecord>('IdempotencyRecord', IdempotencyRecordSchema);

// ============================================================================
// 19. Journal Entry (double-entry accounting foundation)
// ============================================================================

export interface IJournalEntry extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  entryNumber: string;
  entryDate: Date;
  referenceType: 'invoice' | 'payment' | 'advance' | 'refund' | 'credit_note' | 'cash_movement' | 'adjustment';
  referenceId: Types.ObjectId;
  referenceNumber?: string;
  description: string;
  status: 'draft' | 'posted' | 'reversed';
  totalDebitPaise: number;
  totalCreditPaise: number;
  isBalanced: boolean;
  postedBy?: Types.ObjectId;
  postedAt?: Date;
  reversalEntryId?: Types.ObjectId;
  notes?: string;
}

const JournalEntrySchema = new Schema<IJournalEntry>({
  ...tenantRefs,
  entryNumber: { type: String, required: true, trim: true },
  entryDate: { type: Date, required: true, default: Date.now },
  referenceType: { type: String, enum: ['invoice', 'payment', 'advance', 'refund', 'credit_note', 'cash_movement', 'adjustment'], required: true },
  referenceId: { type: Schema.Types.ObjectId, required: true, index: true },
  referenceNumber: { type: String, trim: true },
  description: { type: String, required: true, trim: true },
  status: { type: String, enum: ['draft', 'posted', 'reversed'], default: 'draft', index: true },
  totalDebitPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  totalCreditPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  isBalanced: { type: Boolean, default: false },
  postedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  postedAt: { type: Date },
  reversalEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry' },
  notes: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

JournalEntrySchema.index({ clinicId: 1, entryNumber: 1 }, { unique: true });
JournalEntrySchema.index({ clinicId: 1, referenceType: 1, referenceId: 1 }, { unique: true });
JournalEntrySchema.index({ clinicId: 1, entryDate: -1 });
JournalEntrySchema.index({ clinicId: 1, status: 1 });

export const JournalEntry =
  (mongoose.models.JournalEntry as mongoose.Model<IJournalEntry>) ||
  mongoose.model<IJournalEntry>('JournalEntry', JournalEntrySchema);

// ============================================================================
// 20. Journal Line (double-entry line items)
// ============================================================================

export interface IJournalLine extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  journalEntryId: Types.ObjectId;
  accountId: Types.ObjectId;
  accountCode: string;
  accountName: string;
  accountType: string;
  debitPaise: number;
  creditPaise: number;
  description: string;
  lineNumber: number;
  createdAt: Date;
}

const JournalLineSchema = new Schema<IJournalLine>({
  ...tenantRefs,
  journalEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry', required: true, index: true },
  accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
  accountCode: { type: String, required: true, trim: true, uppercase: true },
  accountName: { type: String, required: true, trim: true },
  accountType: { type: String, enum: ['asset', 'liability', 'equity', 'income', 'expense'], required: true },
  debitPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  creditPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  description: { type: String, trim: true, maxlength: 500 },
  lineNumber: { type: Number, required: true, min: 1 },
}, { timestamps: true });

JournalLineSchema.index({ clinicId: 1, journalEntryId: 1, lineNumber: 1 });
JournalLineSchema.index({ clinicId: 1, accountId: 1, createdAt: -1 });

export const JournalLine =
  (mongoose.models.JournalLine as mongoose.Model<IJournalLine>) ||
  mongoose.model<IJournalLine>('JournalLine', JournalLineSchema);

// ============================================================================
// 21. Doctor Revenue Tracking
// ============================================================================

export interface IDoctorRevenue extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  doctorId: Types.ObjectId;
  doctorNameSnapshot: string;
  invoiceId: Types.ObjectId;
  invoiceNumber: string;
  consultationBilledPaise: number;
  consultationCollectedPaise: number;
  procedureRevenuePaise: number;
  discountsPaise: number;
  refundsPaise: number;
  outstandingPaise: number;
  commissionBasisPaise: number;
  periodStart: Date;
  periodEnd: Date;
  createdAt: Date;
  updatedAt: Date;
}

const DoctorRevenueSchema = new Schema<IDoctorRevenue>({
  ...tenantRefs,
  doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
  doctorNameSnapshot: { type: String, required: true, trim: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
  invoiceNumber: { type: String, required: true, trim: true },
  consultationBilledPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  consultationCollectedPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  procedureRevenuePaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  discountsPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  refundsPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  outstandingPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  commissionBasisPaise: { type: Number, default: 0, min: 0, validate: integerPaise },
  periodStart: { type: Date, required: true },
  periodEnd: { type: Date, required: true },
}, { timestamps: true });

DoctorRevenueSchema.index({ clinicId: 1, doctorId: 1, periodStart: 1, periodEnd: 1 });
DoctorRevenueSchema.index({ clinicId: 1, invoiceId: 1 }, { unique: true });

export const DoctorRevenue =
  (mongoose.models.DoctorRevenue as mongoose.Model<IDoctorRevenue>) ||
  mongoose.model<IDoctorRevenue>('DoctorRevenue', DoctorRevenueSchema);

export const InvoiceModel = Invoice;
export const InvoiceSnapshotModel = InvoiceSnapshot;
export const InvoiceSequenceModel = InvoiceSequence;
export const PaymentAllocationModel = PaymentAllocation;
export const PaymentReceiptModel = PaymentReceipt;
export const RefundRequestModel = RefundRequest;
export const CreditNoteModel = CreditNote;
export const PatientAdvanceModel = PatientAdvance;
export const AdvanceAllocationModel = AdvanceAllocation;
export const CashSessionModel = CashSession;
export const CashMovementModel = CashMovement;
export const CashClosingModel = CashClosing;
export const PrintSettingModel = PrintSetting;
export const PrintTemplateModel = PrintTemplate;
export const PaymentGatewayOrderModel = PaymentGatewayOrder;
export const WebhookEventModel = WebhookEvent;
export const IdempotencyRecordModel = IdempotencyRecord;
export const JournalEntryModel = JournalEntry;
export const JournalLineModel = JournalLine;
export const DoctorRevenueModel = DoctorRevenue;

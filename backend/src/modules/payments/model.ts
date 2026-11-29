import mongoose, { Schema, Document, Types } from 'mongoose';

const paiseField = (required = true, min = 0) => ({
  type: Number,
  required,
  min,
  default: required ? 0 : undefined,
  validate: {
    validator: (v: number) => v === undefined || v === null || Number.isInteger(v),
    message: 'Monetary amount must be an integer in paise (minor currency unit)',
  },
});
const tenantRefs = {
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
};
const auditRefs = {
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
};

export type PaymentMethod = 'cash' | 'card' | 'upi' | 'bank_transfer' | 'cheque' | 'wallet' | 'advance_adjustment' | 'insurance';
export type PaymentStatus = 'pending' | 'authorized' | 'captured' | 'settled' | 'failed' | 'reversed' | 'cancelled';

export interface IPayment extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  paymentNumber: string;
  invoiceId?: Types.ObjectId;
  pharmacySaleId?: Types.ObjectId;
  patientId: Types.ObjectId;
  cashSessionId?: Types.ObjectId;
  amountPaise: number; // Stored in paise (1 INR = 100 paise)
  unallocatedPaise: number; // Stored in paise
  currency: string;
  paymentMethod: PaymentMethod;
  paymentDate: Date;
  referenceNumber?: string;
  transactionId?: string;
  gatewayName?: string;
  cardLast4?: string;
  upiId?: string;
  chequeNumber?: string;
  chequeDate?: Date;
  bankName?: string;
  status: PaymentStatus;
  notes?: string;
  receivedBy: Types.ObjectId;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    ...tenantRefs,
    paymentNumber: { type: String, required: true, trim: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    pharmacySaleId: { type: Schema.Types.ObjectId, ref: 'PharmacySale' },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    cashSessionId: { type: Schema.Types.ObjectId, ref: 'CashSession' },
    amountPaise: paiseField(true, 1),
    unallocatedPaise: paiseField(true, 0),
    currency: { type: String, required: true, default: 'INR', uppercase: true, trim: true },
    paymentMethod: {
      type: String,
      required: true,
      enum: ['cash', 'card', 'upi', 'bank_transfer', 'cheque', 'wallet', 'advance_adjustment', 'insurance'],
    },
    paymentDate: { type: Date, required: true, default: Date.now },
    referenceNumber: { type: String, trim: true },
    transactionId: { type: String, trim: true },
    gatewayName: { type: String, trim: true },
    cardLast4: { type: String, trim: true, maxlength: 4 },
    upiId: { type: String, trim: true },
    chequeNumber: { type: String, trim: true },
    chequeDate: { type: Date },
    bankName: { type: String, trim: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'authorized', 'captured', 'settled', 'failed', 'reversed', 'cancelled'],
      default: 'captured',
    },
    notes: { type: String, trim: true },
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    ...auditRefs,
  },
  { timestamps: true }
);

PaymentSchema.index({ clinicId: 1, paymentNumber: 1 }, { unique: true });
PaymentSchema.index({ clinicId: 1, branchId: 1, paymentDate: -1 });
PaymentSchema.index({ clinicId: 1, patientId: 1, paymentDate: -1 });
PaymentSchema.index({ clinicId: 1, invoiceId: 1, status: 1 });
PaymentSchema.index({ clinicId: 1, cashSessionId: 1, paymentMethod: 1 });
PaymentSchema.index({ paymentNumber: 'text', referenceNumber: 'text', transactionId: 'text' });

export interface IRefund extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  refundNumber: string;
  paymentId?: Types.ObjectId;
  invoiceId?: Types.ObjectId;
  creditNoteId?: Types.ObjectId;
  patientId: Types.ObjectId;
  cashSessionId?: Types.ObjectId;
  amountPaise: number; // Stored in paise
  refundMethod: 'cash' | 'card' | 'upi' | 'bank_transfer' | 'advance_credit';
  refundDate: Date;
  reason: string;
  referenceNumber?: string;
  status: 'requested' | 'approved' | 'processed' | 'rejected' | 'failed';
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  processedBy?: Types.ObjectId;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const RefundSchema = new Schema<IRefund>(
  {
    ...tenantRefs,
    refundNumber: { type: String, required: true, trim: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    creditNoteId: { type: Schema.Types.ObjectId, ref: 'CreditNote' },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    cashSessionId: { type: Schema.Types.ObjectId, ref: 'CashSession' },
    amountPaise: paiseField(true, 1),
    refundMethod: { type: String, required: true, enum: ['cash', 'card', 'upi', 'bank_transfer', 'advance_credit'] },
    refundDate: { type: Date, required: true, default: Date.now },
    reason: { type: String, required: true, trim: true },
    referenceNumber: { type: String, trim: true },
    status: { type: String, required: true, enum: ['requested', 'approved', 'processed', 'rejected', 'failed'], default: 'requested' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    ...auditRefs,
  },
  { timestamps: true }
);

RefundSchema.index({ clinicId: 1, refundNumber: 1 }, { unique: true });
RefundSchema.index({ clinicId: 1, branchId: 1, status: 1, refundDate: -1 });
RefundSchema.index({ clinicId: 1, patientId: 1, refundDate: -1 });

export interface ICreditNote extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  creditNoteNumber: string;
  invoiceId?: Types.ObjectId;
  pharmacyReturnId?: Types.ObjectId;
  patientId: Types.ObjectId;
  issueDate: Date;
  subtotalPaise: number; // Stored in paise
  taxPaise: number; // Stored in paise
  totalPaise: number; // Stored in paise
  appliedPaise: number; // Stored in paise
  balancePaise: number; // Stored in paise
  reason: string;
  status: 'draft' | 'issued' | 'partially_applied' | 'applied' | 'void';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CreditNoteSchema = new Schema<ICreditNote>(
  {
    ...tenantRefs,
    creditNoteNumber: { type: String, required: true, trim: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    pharmacyReturnId: { type: Schema.Types.ObjectId, ref: 'PharmacyReturn' },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    issueDate: { type: Date, required: true, default: Date.now },
    subtotalPaise: paiseField(true, 0),
    taxPaise: paiseField(true, 0),
    totalPaise: paiseField(true, 1),
    appliedPaise: paiseField(true, 0),
    balancePaise: paiseField(true, 0),
    reason: { type: String, required: true, trim: true },
    status: { type: String, required: true, enum: ['draft', 'issued', 'partially_applied', 'applied', 'void'], default: 'issued' },
    ...auditRefs,
  },
  { timestamps: true }
);

CreditNoteSchema.index({ clinicId: 1, creditNoteNumber: 1 }, { unique: true });
CreditNoteSchema.index({ clinicId: 1, patientId: 1, status: 1 });

export interface IDebitNote extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  debitNoteNumber: string;
  invoiceId?: Types.ObjectId;
  supplierId?: Types.ObjectId;
  patientId?: Types.ObjectId;
  issueDate: Date;
  subtotalPaise: number; // Stored in paise
  taxPaise: number; // Stored in paise
  totalPaise: number; // Stored in paise
  settledPaise: number; // Stored in paise
  reason: string;
  status: 'draft' | 'issued' | 'settled' | 'void';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DebitNoteSchema = new Schema<IDebitNote>(
  {
    ...tenantRefs,
    debitNoteNumber: { type: String, required: true, trim: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier' },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient' },
    issueDate: { type: Date, required: true, default: Date.now },
    subtotalPaise: paiseField(true, 0),
    taxPaise: paiseField(true, 0),
    totalPaise: paiseField(true, 1),
    settledPaise: paiseField(true, 0),
    reason: { type: String, required: true, trim: true },
    status: { type: String, required: true, enum: ['draft', 'issued', 'settled', 'void'], default: 'issued' },
    ...auditRefs,
  },
  { timestamps: true }
);

DebitNoteSchema.index({ clinicId: 1, debitNoteNumber: 1 }, { unique: true });
DebitNoteSchema.index({ clinicId: 1, branchId: 1, issueDate: -1 });

export interface IPatientAdvance extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  advanceNumber: string;
  patientId: Types.ObjectId;
  paymentId?: Types.ObjectId;
  receivedAmountPaise: number; // Stored in paise
  utilizedAmountPaise: number; // Stored in paise
  refundedAmountPaise: number; // Stored in paise
  balancePaise: number; // Stored in paise
  paymentMethod: PaymentMethod;
  receivedDate: Date;
  notes?: string;
  status: 'active' | 'exhausted' | 'refunded' | 'cancelled';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PatientAdvanceSchema = new Schema<IPatientAdvance>(
  {
    ...tenantRefs,
    advanceNumber: { type: String, required: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
    receivedAmountPaise: paiseField(true, 1),
    utilizedAmountPaise: paiseField(true, 0),
    refundedAmountPaise: paiseField(true, 0),
    balancePaise: paiseField(true, 0),
    paymentMethod: {
      type: String,
      required: true,
      enum: ['cash', 'card', 'upi', 'bank_transfer', 'cheque', 'wallet', 'advance_adjustment', 'insurance'],
    },
    receivedDate: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true },
    status: { type: String, required: true, enum: ['active', 'exhausted', 'refunded', 'cancelled'], default: 'active' },
    ...auditRefs,
  },
  { timestamps: true }
);

PatientAdvanceSchema.index({ clinicId: 1, advanceNumber: 1 }, { unique: true });
PatientAdvanceSchema.index({ clinicId: 1, patientId: 1, status: 1 });

export interface ICashSession extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  sessionCode: string;
  cashierId: Types.ObjectId;
  counterName?: string;
  openedAt: Date;
  closedAt?: Date;
  openingFloatPaise: number; // Stored in paise
  expectedCashPaise: number; // Stored in paise
  countedCashPaise?: number; // Stored in paise
  variancePaise?: number; // Stored in paise
  status: 'open' | 'pending_close' | 'closed' | 'reconciled';
  notes?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CashSessionSchema = new Schema<ICashSession>(
  {
    ...tenantRefs,
    sessionCode: { type: String, required: true, trim: true },
    cashierId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    counterName: { type: String, trim: true },
    openedAt: { type: Date, required: true, default: Date.now },
    closedAt: { type: Date },
    openingFloatPaise: paiseField(true, 0),
    expectedCashPaise: paiseField(true, 0),
    countedCashPaise: paiseField(false, 0),
    variancePaise: {
      type: Number,
      validate: { validator: (v: number) => v === undefined || Number.isInteger(v), message: 'Must be integer paise' },
    },
    status: { type: String, required: true, enum: ['open', 'pending_close', 'closed', 'reconciled'], default: 'open' },
    notes: { type: String, trim: true },
    ...auditRefs,
  },
  { timestamps: true }
);

CashSessionSchema.index({ clinicId: 1, sessionCode: 1 }, { unique: true });
CashSessionSchema.index({ clinicId: 1, branchId: 1, cashierId: 1, status: 1 });

export interface IDenominationCount {
  denominationPaise: number; // Stored in paise
  count: number;
  totalPaise: number; // Stored in paise
}

export interface ICashClosing extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  cashSessionId: Types.ObjectId;
  closingNumber: string;
  closingDate: Date;
  totalCashCollectedPaise: number; // Stored in paise
  totalCardPaise: number; // Stored in paise
  totalUpiPaise: number; // Stored in paise
  totalOtherPaise: number; // Stored in paise
  totalRefundsPaise: number; // Stored in paise
  expectedDrawerPaise: number; // Stored in paise
  actualDrawerPaise: number; // Stored in paise
  discrepancyPaise: number; // Stored in paise
  denominations: IDenominationCount[];
  verifiedBy?: Types.ObjectId;
  verifiedAt?: Date;
  status: 'submitted' | 'verified' | 'discrepancy_flagged' | 'approved';
  notes?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CashClosingSchema = new Schema<ICashClosing>(
  {
    ...tenantRefs,
    cashSessionId: { type: Schema.Types.ObjectId, ref: 'CashSession', required: true },
    closingNumber: { type: String, required: true, trim: true },
    closingDate: { type: Date, required: true, default: Date.now },
    totalCashCollectedPaise: paiseField(true, 0),
    totalCardPaise: paiseField(true, 0),
    totalUpiPaise: paiseField(true, 0),
    totalOtherPaise: paiseField(true, 0),
    totalRefundsPaise: paiseField(true, 0),
    expectedDrawerPaise: paiseField(true, 0),
    actualDrawerPaise: paiseField(true, 0),
    discrepancyPaise: {
      type: Number,
      required: true,
      default: 0,
      validate: { validator: Number.isInteger, message: 'Discrepancy must be integer paise' },
    },
    denominations: [
      {
        denominationPaise: paiseField(true, 1),
        count: { type: Number, required: true, min: 0 },
        totalPaise: paiseField(true, 0),
      },
    ],
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    status: { type: String, required: true, enum: ['submitted', 'verified', 'discrepancy_flagged', 'approved'], default: 'submitted' },
    notes: { type: String, trim: true },
    ...auditRefs,
  },
  { timestamps: true }
);

CashClosingSchema.index({ clinicId: 1, closingNumber: 1 }, { unique: true });
CashClosingSchema.index({ clinicId: 1, cashSessionId: 1 }, { unique: true });
CashClosingSchema.index({ clinicId: 1, branchId: 1, closingDate: -1 });

export const Payment = (mongoose.models.Payment as mongoose.Model<IPayment>) || mongoose.model<IPayment>('Payment', PaymentSchema);
export const Refund = (mongoose.models.Refund as mongoose.Model<IRefund>) || mongoose.model<IRefund>('Refund', RefundSchema);
export const CreditNote = (mongoose.models.CreditNote as mongoose.Model<ICreditNote>) || mongoose.model<ICreditNote>('CreditNote', CreditNoteSchema);
export const DebitNote = (mongoose.models.DebitNote as mongoose.Model<IDebitNote>) || mongoose.model<IDebitNote>('DebitNote', DebitNoteSchema);
export const PatientAdvance =
  (mongoose.models.PatientAdvance as mongoose.Model<IPatientAdvance>) || mongoose.model<IPatientAdvance>('PatientAdvance', PatientAdvanceSchema);
export const CashSession =
  (mongoose.models.CashSession as mongoose.Model<ICashSession>) || mongoose.model<ICashSession>('CashSession', CashSessionSchema);
export const CashClosing =
  (mongoose.models.CashClosing as mongoose.Model<ICashClosing>) || mongoose.model<ICashClosing>('CashClosing', CashClosingSchema);
export const PaymentModel = Payment;

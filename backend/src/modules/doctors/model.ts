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

export interface IDoctor extends Document {
  clinicId: Types.ObjectId;
  tenantId?: string;
  branchIds: Types.ObjectId[];
  primaryBranchId: Types.ObjectId;
  userId?: Types.ObjectId;
  employeeId?: Types.ObjectId;
  doctorCode: string;
  name: string;
  gender?: 'male' | 'female' | 'other';
  mobile: string;
  email?: string;
  qualifications: string[];
  specializations: string[];
  departmentId?: Types.ObjectId;
  registrationNumber: string;
  registrationCouncil?: string;
  registrationValidUntil?: Date;
  yearsOfExperience?: number;
  defaultConsultationDurationMinutes: number;
  consultationFeePaise: number; // Stored in paise
  followUpFeePaise: number; // Stored in paise
  followUpFreeDays: number;
  signatureUrl?: string;
  bio?: string;
  languagesSpoken: string[];
  isAcceptingPatients: boolean;
  status: 'active' | 'on_leave' | 'inactive' | 'suspended';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DoctorSchema = new Schema<IDoctor>(
  {
    clinicId: { type: Schema.Types.Mixed, required: true, index: true },
    tenantId: { type: String, index: true },
    branchIds: [{ type: Schema.Types.Mixed }],
    primaryBranchId: { type: Schema.Types.Mixed },
    userId: { type: Schema.Types.Mixed },
    employeeId: { type: Schema.Types.Mixed },
    doctorCode: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    gender: { type: String, enum: ['male', 'female', 'other'] },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    qualifications: [{ type: String, trim: true }],
    specializations: [{ type: String, trim: true }],
    departmentId: { type: Schema.Types.Mixed },
    registrationNumber: { type: String, required: true, trim: true },
    registrationCouncil: { type: String, trim: true },
    registrationValidUntil: { type: Date },
    yearsOfExperience: { type: Number, min: 0 },
    defaultConsultationDurationMinutes: { type: Number, required: true, default: 15, min: 5, max: 240 },
    consultationFeePaise: paiseField(true, 0),
    followUpFeePaise: paiseField(true, 0),
    followUpFreeDays: { type: Number, required: true, default: 7, min: 0 },
    signatureUrl: { type: String, trim: true },
    bio: { type: String, trim: true },
    languagesSpoken: [{ type: String, trim: true }],
    isAcceptingPatients: { type: Boolean, default: true },
    status: { type: String, required: true, enum: ['active', 'on_leave', 'inactive', 'suspended'], default: 'active' },
    createdBy: { type: Schema.Types.Mixed },
    updatedBy: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

DoctorSchema.index({ clinicId: 1, doctorCode: 1 }, { unique: true });
DoctorSchema.index({ clinicId: 1, registrationNumber: 1 }, { unique: true });
DoctorSchema.index({ clinicId: 1, primaryBranchId: 1, status: 1 });
DoctorSchema.index({ name: 'text', specializations: 'text', doctorCode: 'text', registrationNumber: 'text' });

export interface IDoctorCompensationRule extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  doctorId: Types.ObjectId;
  ruleName: string;
  category: 'consultation' | 'procedure' | 'package' | 'pharmacy_referral' | 'fixed_retainer';
  serviceId?: Types.ObjectId;
  compensationType: 'percentage' | 'flat_amount' | 'tiered_percentage' | 'fixed_monthly';
  sharePercent?: number;
  flatAmountPaise?: number; // Stored in paise
  monthlyRetainerPaise?: number; // Stored in paise
  minimumGuaranteePaise?: number; // Stored in paise
  tiers?: { minRevenuePaise: number; maxRevenuePaise?: number; sharePercent: number }[];
  tdsPercent: number;
  effectiveFrom: Date;
  effectiveTo?: Date;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DoctorCompensationRuleSchema = new Schema<IDoctorCompensationRule>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    ruleName: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ['consultation', 'procedure', 'package', 'pharmacy_referral', 'fixed_retainer'],
    },
    serviceId: { type: Schema.Types.ObjectId, ref: 'Service' },
    compensationType: {
      type: String,
      required: true,
      enum: ['percentage', 'flat_amount', 'tiered_percentage', 'fixed_monthly'],
    },
    sharePercent: { type: Number, min: 0, max: 100 },
    flatAmountPaise: paiseField(false, 0),
    monthlyRetainerPaise: paiseField(false, 0),
    minimumGuaranteePaise: paiseField(false, 0),
    tiers: [
      {
        minRevenuePaise: paiseField(true, 0),
        maxRevenuePaise: paiseField(false, 0),
        sharePercent: { type: Number, required: true, min: 0, max: 100 },
      },
    ],
    tdsPercent: { type: Number, required: true, default: 10, min: 0, max: 100 },
    effectiveFrom: { type: Date, required: true },
    effectiveTo: { type: Date },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

DoctorCompensationRuleSchema.index({ clinicId: 1, doctorId: 1, isActive: 1, effectiveFrom: -1 });
DoctorCompensationRuleSchema.index({ clinicId: 1, category: 1, serviceId: 1 });

export interface ISettlementLine {
  invoiceId: Types.ObjectId;
  serviceId?: Types.ObjectId;
  description: string;
  grossBilledPaise: number; // Stored in paise
  doctorSharePaise: number; // Stored in paise
  ruleId?: Types.ObjectId;
}

export interface IDoctorSettlement extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  settlementNumber: string;
  doctorId: Types.ObjectId;
  periodStart: Date;
  periodEnd: Date;
  lineItems: ISettlementLine[];
  grossEarnedPaise: number; // Stored in paise
  adjustmentsPaise: number; // Stored in paise
  tdsDeductedPaise: number; // Stored in paise
  netPayablePaise: number; // Stored in paise
  paidPaise: number; // Stored in paise
  paymentMethod?: 'bank_transfer' | 'cheque' | 'cash' | 'upi';
  paymentReference?: string;
  paidAt?: Date;
  status: 'draft' | 'pending_approval' | 'approved' | 'paid' | 'cancelled';
  approvedBy?: Types.ObjectId;
  notes?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DoctorSettlementSchema = new Schema<IDoctorSettlement>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    settlementNumber: { type: String, required: true, trim: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    lineItems: [
      {
        invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true },
        serviceId: { type: Schema.Types.ObjectId, ref: 'Service' },
        description: { type: String, required: true, trim: true },
        grossBilledPaise: paiseField(true, 0),
        doctorSharePaise: paiseField(true, 0),
        ruleId: { type: Schema.Types.ObjectId, ref: 'DoctorCompensationRule' },
      },
    ],
    grossEarnedPaise: paiseField(true, 0),
    adjustmentsPaise: {
      type: Number,
      required: true,
      default: 0,
      validate: { validator: Number.isInteger, message: 'Adjustments must be integer paise' },
    },
    tdsDeductedPaise: paiseField(true, 0),
    netPayablePaise: paiseField(true, 0),
    paidPaise: paiseField(true, 0),
    paymentMethod: { type: String, enum: ['bank_transfer', 'cheque', 'cash', 'upi'] },
    paymentReference: { type: String, trim: true },
    paidAt: { type: Date },
    status: { type: String, required: true, enum: ['draft', 'pending_approval', 'approved', 'paid', 'cancelled'], default: 'draft' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

DoctorSettlementSchema.index({ clinicId: 1, settlementNumber: 1 }, { unique: true });
DoctorSettlementSchema.index({ clinicId: 1, doctorId: 1, periodStart: -1 });
DoctorSettlementSchema.index({ clinicId: 1, branchId: 1, status: 1 });

export const Doctor = (mongoose.models.Doctor as mongoose.Model<IDoctor>) || mongoose.model<IDoctor>('Doctor', DoctorSchema);
export const DoctorCompensationRule =
  (mongoose.models.DoctorCompensationRule as mongoose.Model<IDoctorCompensationRule>) ||
  mongoose.model<IDoctorCompensationRule>('DoctorCompensationRule', DoctorCompensationRuleSchema);
export const DoctorSettlement =
  (mongoose.models.DoctorSettlement as mongoose.Model<IDoctorSettlement>) ||
  mongoose.model<IDoctorSettlement>('DoctorSettlement', DoctorSettlementSchema);
export const DoctorModel = Doctor;

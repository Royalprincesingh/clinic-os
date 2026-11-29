import mongoose, { Schema, Document, Types } from 'mongoose';

// ============================================================================
// Enums & Constants
// ============================================================================

export const CLINIC_STATUSES = ['onboarding', 'trial', 'active', 'suspended', 'cancelled', 'archived'] as const;
export type ClinicStatus = (typeof CLINIC_STATUSES)[number];

export const BRANCH_STATUSES = ['active', 'inactive', 'maintenance', 'closed'] as const;
export type BranchStatus = (typeof BRANCH_STATUSES)[number];

// ============================================================================
// 1. Clinic (Tenant Root)
// ============================================================================

export interface IClinic extends Document {
  tenantId: string;
  clinicCode: string;
  slug: string;
  name: string;
  legalEntityName?: string;
  ownerUserId?: Types.ObjectId;
  primaryEmail: string;
  primaryMobile: string;
  website?: string;
  logoUrl?: string;
  specialties: string[];
  registrationNumber?: string; // Clinical Establishment Act / Clinic Reg No
  gstin?: string;
  pan?: string;
  address?: string;
  city?: string;
  state?: string;
  country: string;
  postalCode?: string;
  timezone: string;
  currency: string;
  dateFormat: string;
  status: ClinicStatus;
  isActive: boolean;
  onboardedAt?: Date;
  suspendedAt?: Date;
  suspensionReason?: string;
  archivedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ClinicSchema = new Schema<IClinic>(
  {
    tenantId: { type: String, required: true, unique: true, index: true },
    clinicCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    legalEntityName: { type: String, trim: true, maxlength: 200 },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    primaryEmail: { type: String, required: true, trim: true, lowercase: true },
    primaryMobile: { type: String, required: true, trim: true },
    website: { type: String, trim: true },
    logoUrl: { type: String, trim: true },
    specialties: { type: [String], default: [] },
    registrationNumber: { type: String, trim: true, uppercase: true },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 20 },
    pan: { type: String, trim: true, uppercase: true, maxlength: 15 },
    address: { type: String, trim: true, maxlength: 400 },
    city: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    country: { type: String, default: 'IN', uppercase: true, maxlength: 4 },
    postalCode: { type: String, trim: true, maxlength: 20 },
    timezone: { type: String, default: 'Asia/Kolkata' },
    currency: { type: String, default: 'INR', uppercase: true },
    dateFormat: { type: String, default: 'DD/MM/YYYY' },
    status: { type: String, enum: CLINIC_STATUSES, default: 'active', index: true },
    isActive: { type: Boolean, default: true, index: true },
    onboardedAt: { type: Date },
    suspendedAt: { type: Date },
    suspensionReason: { type: String, trim: true, maxlength: 400 },
    archivedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ClinicSchema.index({ name: 'text', clinicCode: 'text', city: 'text', primaryEmail: 'text' });

export const Clinic =
  (mongoose.models.Clinic as mongoose.Model<IClinic>) ||
  mongoose.model<IClinic>('Clinic', ClinicSchema);
export const ClinicModel = Clinic;

// ============================================================================
// 2. Branch
// ============================================================================

export interface IBranchOperatingHours {
  dayOfWeek: number; // 0-6
  isOpen: boolean;
  openTime?: string; // HH:mm
  closeTime?: string; // HH:mm
}

const BranchOperatingHoursSchema = new Schema<IBranchOperatingHours>(
  {
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    isOpen: { type: Boolean, default: true },
    openTime: { type: String, trim: true },
    closeTime: { type: String, trim: true },
  },
  { _id: false }
);

export interface IBranch extends Document {
  clinicId: Types.ObjectId;
  tenantId: string;
  branchId: string;
  branchCode: string;
  name: string;
  isHeadquarters: boolean;
  phone: string;
  alternatePhone?: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  gstin?: string;
  drugLicenseNumber?: string;
  clinicRegistrationNumber?: string;
  timezone: string;
  operatingHours: IBranchOperatingHours[];
  hasPharmacy: boolean;
  managerEmployeeId?: Types.ObjectId;
  status: BranchStatus;
  isActive: boolean;
  archivedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const BranchSchema = new Schema<IBranch>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    tenantId: { type: String, required: true, index: true },
    branchId: { type: String, required: true },
    branchCode: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    isHeadquarters: { type: Boolean, default: false },
    phone: { type: String, required: true, trim: true },
    alternatePhone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, required: true, trim: true, maxlength: 400 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    country: { type: String, default: 'IN', uppercase: true, maxlength: 4 },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    coordinates: {
      latitude: { type: Number },
      longitude: { type: Number },
    },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 20 },
    drugLicenseNumber: { type: String, trim: true, uppercase: true, maxlength: 60 },
    clinicRegistrationNumber: { type: String, trim: true, uppercase: true, maxlength: 60 },
    timezone: { type: String, default: 'Asia/Kolkata' },
    operatingHours: { type: [BranchOperatingHoursSchema], default: [] },
    hasPharmacy: { type: Boolean, default: true },
    managerEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee' },
    status: { type: String, enum: BRANCH_STATUSES, default: 'active', index: true },
    isActive: { type: Boolean, default: true, index: true },
    archivedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

BranchSchema.index({ clinicId: 1, branchCode: 1 }, { unique: true });
BranchSchema.index({ tenantId: 1, branchId: 1 }, { unique: true });
BranchSchema.index({ clinicId: 1, isActive: 1, status: 1 });
BranchSchema.index({ name: 'text', branchCode: 'text', city: 'text' });

export const Branch =
  (mongoose.models.Branch as mongoose.Model<IBranch>) ||
  mongoose.model<IBranch>('Branch', BranchSchema);
export const BranchModel = Branch;

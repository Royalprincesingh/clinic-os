import mongoose, { Schema, Document, Types } from 'mongoose';

// ============================================================================
// Enums & Constants
// ============================================================================

export const SERVICE_CATEGORIES = [
  'consultation',
  'procedure',
  'therapy',
  'vaccination',
  'dressing',
  'physiotherapy',
  'dental',
  'dermatology',
  'package',
  'other',
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const PROCEDURE_STATUSES = [
  'planned',
  'in_progress',
  'completed',
  'cancelled',
  'deferred',
] as const;
export type ProcedureStatus = (typeof PROCEDURE_STATUSES)[number];

export const PACKAGE_STATUSES = ['active', 'inactive', 'archived'] as const;
export type PackageStatus = (typeof PACKAGE_STATUSES)[number];

const integerPaise = {
  validator: Number.isInteger,
  message: 'Money fields must be integers in paise (minor currency unit)',
};

// ============================================================================
// 1. Service
// ============================================================================

export interface IService extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId; // Optional: clinic-wide service if omitted, branch-specific override if set
  code: string;
  name: string;
  category: ServiceCategory;
  description?: string;
  sacHsnCode?: string;
  /** Base selling price in paise (minor currency unit, integer) */
  basePricePaise: number;
  taxRateBps: number; // Basis points (e.g. 1800 = 18.00%, 0 = tax-exempt)
  isTaxInclusive: boolean;
  defaultDurationMinutes: number;
  requiresDoctor: boolean;
  requiresConsent: boolean;
  allowDiscount: boolean;
  maxDiscountPercent: number;
  departmentId?: Types.ObjectId;
  incomeAccountId?: Types.ObjectId;
  isActive: boolean;
  status: 'active' | 'inactive' | 'archived';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ServiceSchema = new Schema<IService>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, enum: SERVICE_CATEGORIES, required: true, index: true },
    description: { type: String, trim: true, maxlength: 1000 },
    sacHsnCode: { type: String, trim: true, maxlength: 20 },
    basePricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: integerPaise,
    },
    taxRateBps: { type: Number, default: 0, min: 0, max: 10000 },
    isTaxInclusive: { type: Boolean, default: false },
    defaultDurationMinutes: { type: Number, default: 15, min: 5, max: 480 },
    requiresDoctor: { type: Boolean, default: true },
    requiresConsent: { type: Boolean, default: false },
    allowDiscount: { type: Boolean, default: true },
    maxDiscountPercent: { type: Number, default: 100, min: 0, max: 100 },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department' },
    incomeAccountId: { type: Schema.Types.ObjectId, ref: 'Account' },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['active', 'inactive', 'archived'], default: 'active', index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ServiceSchema.index({ clinicId: 1, code: 1, branchId: 1 }, { unique: true });
ServiceSchema.index({ clinicId: 1, category: 1, isActive: 1 });
ServiceSchema.index({ name: 'text', code: 'text', description: 'text' });

export const Service =
  (mongoose.models.Service as mongoose.Model<IService>) ||
  mongoose.model<IService>('Service', ServiceSchema);

// ============================================================================
// 2. ProcedureRecord
// ============================================================================

export interface IProcedureConsumable {
  medicineId?: Types.ObjectId;
  itemName: string;
  quantity: number;
  unitName?: string;
}

export interface IProcedureRecord extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  procedureNumber: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  assistingStaffIds: Types.ObjectId[];
  serviceId: Types.ObjectId;
  consultationId?: Types.ObjectId;
  appointmentId?: Types.ObjectId;
  treatmentPackageId?: Types.ObjectId;
  consentId?: Types.ObjectId;
  procedureName: string;
  performedAt: Date;
  durationMinutes?: number;
  anesthesiaType?: 'none' | 'local' | 'topical' | 'regional' | 'general';
  indication?: string;
  clinicalFindings?: string;
  procedureNotes: string;
  postProcedureCare?: string;
  complications?: string;
  consumables: IProcedureConsumable[];
  /** Procedure charge snapshot in paise (minor currency unit, integer) */
  chargePaise: number;
  invoiceId?: Types.ObjectId;
  status: ProcedureStatus;
  version: number;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ProcedureConsumableSchema = new Schema<IProcedureConsumable>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine' },
    itemName: { type: String, required: true, trim: true, maxlength: 160 },
    quantity: { type: Number, required: true, min: 0.01 },
    unitName: { type: String, trim: true, maxlength: 40 },
  },
  { _id: false }
);

const ProcedureRecordSchema = new Schema<IProcedureRecord>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    procedureNumber: { type: String, required: true, trim: true, uppercase: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    assistingStaffIds: [{ type: Schema.Types.ObjectId, ref: 'Employee' }],
    serviceId: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
    consultationId: { type: Schema.Types.ObjectId, ref: 'Consultation', index: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' },
    treatmentPackageId: { type: Schema.Types.ObjectId, ref: 'TreatmentPackage' },
    consentId: { type: Schema.Types.ObjectId, ref: 'PatientConsent' },
    procedureName: { type: String, required: true, trim: true, maxlength: 200 },
    performedAt: { type: Date, default: Date.now, index: true },
    durationMinutes: { type: Number, min: 1 },
    anesthesiaType: {
      type: String,
      enum: ['none', 'local', 'topical', 'regional', 'general'],
      default: 'none',
    },
    indication: { type: String, trim: true, maxlength: 500 },
    clinicalFindings: { type: String, trim: true, maxlength: 2000 },
    procedureNotes: { type: String, required: true, trim: true, maxlength: 5000 },
    postProcedureCare: { type: String, trim: true, maxlength: 2000 },
    complications: { type: String, trim: true, maxlength: 1000 },
    consumables: { type: [ProcedureConsumableSchema], default: [] },
    chargePaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: integerPaise,
    },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    status: { type: String, enum: PROCEDURE_STATUSES, default: 'completed', index: true },
    version: { type: Number, required: true, default: 1, min: 1 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ProcedureRecordSchema.index({ clinicId: 1, procedureNumber: 1 }, { unique: true });
ProcedureRecordSchema.index({ clinicId: 1, patientId: 1, performedAt: -1 });
ProcedureRecordSchema.index({ clinicId: 1, branchId: 1, doctorId: 1, performedAt: -1 });
ProcedureRecordSchema.index({ procedureNumber: 'text', procedureName: 'text', procedureNotes: 'text' });

export const ProcedureRecord =
  (mongoose.models.ProcedureRecord as mongoose.Model<IProcedureRecord>) ||
  mongoose.model<IProcedureRecord>('ProcedureRecord', ProcedureRecordSchema);

// ============================================================================
// 3. TreatmentPackage
// ============================================================================

export interface IPackageServiceComponent {
  serviceId: Types.ObjectId;
  serviceNameSnapshot: string;
  sessionCount: number;
  /** Unit price snapshot in paise (minor currency unit, integer) */
  unitPricePaise: number;
}

export interface ITreatmentPackage extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  code: string;
  name: string;
  description?: string;
  category?: string;
  services: IPackageServiceComponent[];
  totalSessions: number;
  validityDays: number;
  /** Standard sum price in paise (minor currency unit, integer) */
  regularPricePaise: number;
  /** Discounted package price in paise (minor currency unit, integer) */
  packagePricePaise: number;
  taxRateBps: number;
  isTaxInclusive: boolean;
  status: PackageStatus;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PackageServiceComponentSchema = new Schema<IPackageServiceComponent>(
  {
    serviceId: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
    serviceNameSnapshot: { type: String, required: true, trim: true, maxlength: 160 },
    sessionCount: { type: Number, required: true, min: 1 },
    unitPricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: integerPaise,
    },
  },
  { _id: false }
);

const TreatmentPackageSchema = new Schema<ITreatmentPackage>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 1000 },
    category: { type: String, trim: true, maxlength: 80 },
    services: { type: [PackageServiceComponentSchema], default: [] },
    totalSessions: { type: Number, required: true, min: 1 },
    validityDays: { type: Number, default: 180, min: 1, max: 3650 },
    regularPricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: integerPaise,
    },
    packagePricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: integerPaise,
    },
    taxRateBps: { type: Number, default: 0, min: 0, max: 10000 },
    isTaxInclusive: { type: Boolean, default: false },
    status: { type: String, enum: PACKAGE_STATUSES, default: 'active', index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

TreatmentPackageSchema.index({ clinicId: 1, code: 1 }, { unique: true });
TreatmentPackageSchema.index({ clinicId: 1, status: 1 });
TreatmentPackageSchema.index({ name: 'text', code: 'text', description: 'text' });

export const TreatmentPackage =
  (mongoose.models.TreatmentPackage as mongoose.Model<ITreatmentPackage>) ||
  mongoose.model<ITreatmentPackage>('TreatmentPackage', TreatmentPackageSchema);
// ============================================================================
// 2. Service Category
// ============================================================================

export interface IServiceCategory extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  code: string;
  name: string;
  description?: string;
  displayOrder: number;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ServiceCategorySchema = new Schema<IServiceCategory>({
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 1000 },
  displayOrder: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

ServiceCategorySchema.index({ clinicId: 1, code: 1 }, { unique: true });
ServiceCategorySchema.index({ clinicId: 1, branchId: 1, isActive: 1 });
ServiceCategorySchema.index({ name: 'text', code: 'text', description: 'text' });

export const ServiceCategory =
  (mongoose.models.ServiceCategory as mongoose.Model<IServiceCategory>) ||
  mongoose.model<IServiceCategory>('ServiceCategory', ServiceCategorySchema);

// ============================================================================
// 3. Service Pricing Rule (Doctor-specific, Branch-specific, Effective-dated)
// ============================================================================

export interface IServicePricingRule extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  doctorId?: Types.ObjectId;
  serviceId: Types.ObjectId;
  pricePaise: number;
  taxRateBps?: number;
  isTaxInclusive?: boolean;
  effectiveFrom: Date;
  effectiveTo?: Date;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ServicePricingRuleSchema = new Schema<IServicePricingRule>({
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
  doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', index: true },
  serviceId: { type: Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
  pricePaise: { type: Number, required: true, min: 0, validate: integerPaise },
  taxRateBps: { type: Number, default: 0, min: 0, max: 10000 },
  isTaxInclusive: { type: Boolean, default: false },
  effectiveFrom: { type: Date, required: true },
  effectiveTo: { type: Date },
  isActive: { type: Boolean, default: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

ServicePricingRuleSchema.index({ clinicId: 1, serviceId: 1, branchId: 1, doctorId: 1, effectiveFrom: 1 });
ServicePricingRuleSchema.index({ clinicId: 1, isActive: 1 });

export const ServicePricingRule =
  (mongoose.models.ServicePricingRule as mongoose.Model<IServicePricingRule>) ||
  mongoose.model<IServicePricingRule>('ServicePricingRule', ServicePricingRuleSchema);

// ============================================================================
// 4. Price Revision History
// ============================================================================

export interface IServicePriceRevision extends Document {
  clinicId: Types.ObjectId;
  serviceId: Types.ObjectId;
  previousPricePaise: number;
  newPricePaise: number;
  reason?: string;
  effectiveFrom: Date;
  changedBy?: Types.ObjectId;
  createdAt: Date;
}

const ServicePriceRevisionSchema = new Schema<IServicePriceRevision>({
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  serviceId: { type: Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
  previousPricePaise: { type: Number, required: true, min: 0, validate: integerPaise },
  newPricePaise: { type: Number, required: true, min: 0, validate: integerPaise },
  reason: { type: String, trim: true, maxlength: 500 },
  effectiveFrom: { type: Date, required: true },
  changedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

ServicePriceRevisionSchema.index({ clinicId: 1, serviceId: 1, createdAt: -1 });

export const ServicePriceRevision =
  (mongoose.models.ServicePriceRevision as mongoose.Model<IServicePriceRevision>) ||
  mongoose.model<IServicePriceRevision>('ServicePriceRevision', ServicePriceRevisionSchema);

export const ClinicServiceModel = Service;

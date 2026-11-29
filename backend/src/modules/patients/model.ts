import mongoose, { Schema, Document, Types } from 'mongoose';

// ============================================================================
// Enums & Constants
// ============================================================================

export const PATIENT_GENDERS = ['Female', 'Male', 'Other'] as const;
export type PatientGender = (typeof PATIENT_GENDERS)[number];

export const AGE_UNITS = ['years', 'months', 'days'] as const;
export type AgeUnit = (typeof AGE_UNITS)[number];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const PATIENT_STATUSES = ['active', 'inactive', 'deceased', 'merged', 'archived'] as const;
export type PatientStatus = (typeof PATIENT_STATUSES)[number];

export const CONSENT_TYPES = [
  'general_treatment',
  'teleconsultation',
  'procedure',
  'data_processing',
  'marketing_communication',
  'minor_guardian',
] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

export const CONSENT_STATUSES = ['granted', 'revoked', 'expired', 'pending'] as const;
export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

export const PATIENT_DOCUMENT_TYPES = [
  'id_proof',
  'insurance_card',
  'referral_letter',
  'discharge_summary',
  'clinical_photo',
  'external_prescription',
  'consent_scan',
  'other',
] as const;
export type PatientDocumentType = (typeof PATIENT_DOCUMENT_TYPES)[number];

// ============================================================================
// 1. Patient
// ============================================================================

export interface IEmergencyContact {
  name: string;
  relation: string;
  mobile: string;
  alternateMobile?: string;
}

export interface IPatientConsentSummary {
  treatmentConsent: boolean;
  dataPrivacyConsent: boolean;
  smsConsent: boolean;
  whatsappConsent: boolean;
  emailConsent: boolean;
  consentedAt?: Date;
}

export interface IPatient extends Document {
  clinicId: Types.ObjectId;
  tenantId?: string;
  branchId: Types.ObjectId;
  registeredBranch: Types.ObjectId;
  uhid: string;
  name: string;
  dateOfBirth?: Date;
  age?: number;
  ageUnit: AgeUnit;
  gender: PatientGender;
  mobile: string;
  alternateMobile?: string;
  email?: string;
  bloodGroup: BloodGroup;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  occupation?: string;
  emergencyContact?: IEmergencyContact;
  guardianName?: string;
  guardianRelation?: string;
  allergies: string[];
  medicalConditions: string[];
  referralSource?: string;
  referredByDoctorId?: Types.ObjectId;
  photoUrl?: string;
  consent: IPatientConsentSummary;
  status: PatientStatus;
  tags: string[];
  notes?: string;
  lastVisitAt?: Date;
  totalVisits: number;
  archivedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const EmergencyContactSchema = new Schema<IEmergencyContact>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    relation: { type: String, required: true, trim: true, maxlength: 60 },
    mobile: { type: String, required: true, trim: true },
    alternateMobile: { type: String, trim: true },
  },
  { _id: false }
);

const PatientConsentSummarySchema = new Schema<IPatientConsentSummary>(
  {
    treatmentConsent: { type: Boolean, default: false },
    dataPrivacyConsent: { type: Boolean, default: false },
    smsConsent: { type: Boolean, default: true },
    whatsappConsent: { type: Boolean, default: true },
    emailConsent: { type: Boolean, default: true },
    consentedAt: { type: Date },
  },
  { _id: false }
);

const PatientSchema = new Schema<IPatient>(
  {
    clinicId: { type: Schema.Types.Mixed, required: true, index: true },
    tenantId: { type: String, index: true },
    branchId: { type: Schema.Types.Mixed, required: true, index: true },
    registeredBranch: { type: Schema.Types.Mixed, index: true },
    uhid: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 140 },
    dateOfBirth: { type: Date },
    age: { type: Number, min: 0, max: 150 },
    ageUnit: { type: String, enum: AGE_UNITS, default: 'years' },
    gender: { type: String, enum: PATIENT_GENDERS, required: true },
    mobile: { type: String, required: true, trim: true },
    alternateMobile: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, default: 'Unknown' },
    address: { type: String, trim: true, maxlength: 500 },
    city: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    postalCode: { type: String, trim: true, maxlength: 20 },
    occupation: { type: String, trim: true, maxlength: 100 },
    emergencyContact: { type: EmergencyContactSchema },
    guardianName: { type: String, trim: true, maxlength: 140 },
    guardianRelation: { type: String, trim: true, maxlength: 60 },
    allergies: { type: [String], default: [] },
    medicalConditions: { type: [String], default: [] },
    referralSource: { type: String, trim: true, maxlength: 120 },
    referredByDoctorId: { type: Schema.Types.Mixed },
    photoUrl: { type: String, trim: true },
    consent: { type: PatientConsentSummarySchema, default: () => ({}) },
    status: { type: String, enum: PATIENT_STATUSES, default: 'active', index: true },
    tags: { type: [String], default: [] },
    notes: { type: String, trim: true, maxlength: 2000 },
    lastVisitAt: { type: Date },
    totalVisits: { type: Number, default: 0, min: 0 },
    archivedAt: { type: Date },
    createdBy: { type: Schema.Types.Mixed },
    updatedBy: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

PatientSchema.index({ clinicId: 1, uhid: 1 }, { unique: true });
PatientSchema.index({ clinicId: 1, branchId: 1, status: 1, createdAt: -1 });
PatientSchema.index({ clinicId: 1, mobile: 1 });
PatientSchema.index({ clinicId: 1, registeredBranch: 1, archivedAt: 1 });
PatientSchema.index({ name: 'text', uhid: 'text', mobile: 'text', email: 'text' });

export const Patient =
  (mongoose.models.Patient as mongoose.Model<IPatient>) ||
  mongoose.model<IPatient>('Patient', PatientSchema);

// ============================================================================
// 2. PatientContact
// ============================================================================

export interface IPatientContact extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  patientId: Types.ObjectId;
  name: string;
  relation: string;
  mobile: string;
  alternateMobile?: string;
  email?: string;
  address?: string;
  isPrimaryEmergency: boolean;
  isLegalGuardian: boolean;
  canReceiveReports: boolean;
  status: 'active' | 'inactive';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PatientContactSchema = new Schema<IPatientContact>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    relation: { type: String, required: true, trim: true, maxlength: 60 },
    mobile: { type: String, required: true, trim: true },
    alternateMobile: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, trim: true, maxlength: 400 },
    isPrimaryEmergency: { type: Boolean, default: false },
    isLegalGuardian: { type: Boolean, default: false },
    canReceiveReports: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

PatientContactSchema.index({ clinicId: 1, patientId: 1, status: 1 });
PatientContactSchema.index({ clinicId: 1, mobile: 1 });
PatientContactSchema.index({ name: 'text', mobile: 'text', relation: 'text' });

export const PatientContact =
  (mongoose.models.PatientContact as mongoose.Model<IPatientContact>) ||
  mongoose.model<IPatientContact>('PatientContact', PatientContactSchema);

// ============================================================================
// 3. PatientConsent
// ============================================================================

export interface IPatientConsent extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  patientId: Types.ObjectId;
  consentType: ConsentType;
  version: number;
  title: string;
  consentTextSnapshot: string;
  status: ConsentStatus;
  grantedAt?: Date;
  revokedAt?: Date;
  expiresAt?: Date;
  signedByName: string;
  signedByRelation: string;
  signatureFileId?: Types.ObjectId;
  witnessedByUserId?: Types.ObjectId;
  ipAddress?: string;
  notes?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PatientConsentSchema = new Schema<IPatientConsent>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    consentType: { type: String, enum: CONSENT_TYPES, required: true },
    version: { type: Number, required: true, default: 1, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    consentTextSnapshot: { type: String, required: true },
    status: { type: String, enum: CONSENT_STATUSES, default: 'granted', index: true },
    grantedAt: { type: Date },
    revokedAt: { type: Date },
    expiresAt: { type: Date },
    signedByName: { type: String, required: true, trim: true, maxlength: 120 },
    signedByRelation: { type: String, default: 'Self', trim: true, maxlength: 60 },
    signatureFileId: { type: Schema.Types.ObjectId, ref: 'FileRecord' },
    witnessedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    ipAddress: { type: String, trim: true },
    notes: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

PatientConsentSchema.index({ clinicId: 1, patientId: 1, consentType: 1, version: -1 });
PatientConsentSchema.index({ clinicId: 1, status: 1, expiresAt: 1 });

export const PatientConsent =
  (mongoose.models.PatientConsent as mongoose.Model<IPatientConsent>) ||
  mongoose.model<IPatientConsent>('PatientConsent', PatientConsentSchema);

// ============================================================================
// 4. PatientDocument
// ============================================================================

export interface IPatientDocument extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  patientId: Types.ObjectId;
  fileId: Types.ObjectId;
  consultationId?: Types.ObjectId;
  documentType: PatientDocumentType;
  title: string;
  description?: string;
  documentDate?: Date;
  tags: string[];
  isConfidential: boolean;
  status: 'active' | 'archived';
  archivedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PatientDocumentSchema = new Schema<IPatientDocument>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    fileId: { type: Schema.Types.ObjectId, ref: 'FileRecord', required: true },
    consultationId: { type: Schema.Types.ObjectId, ref: 'Consultation' },
    documentType: { type: String, enum: PATIENT_DOCUMENT_TYPES, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 1000 },
    documentDate: { type: Date },
    tags: { type: [String], default: [] },
    isConfidential: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
    archivedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

PatientDocumentSchema.index({ clinicId: 1, patientId: 1, documentType: 1, status: 1 });
PatientDocumentSchema.index({ clinicId: 1, consultationId: 1 }, { sparse: true });
PatientDocumentSchema.index({ title: 'text', description: 'text', tags: 'text' });

export const PatientDocument =
  (mongoose.models.PatientDocument as mongoose.Model<IPatientDocument>) ||
  mongoose.model<IPatientDocument>('PatientDocument', PatientDocumentSchema);
export const PatientModel = Patient;

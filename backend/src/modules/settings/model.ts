import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IClinicSettings extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  scope: 'clinic' | 'branch';
  general: {
    currency: string;
    timezone: string;
    dateFormat: string;
    timeFormat: '12h' | '24h';
    locale: string;
    financialYearStartMonth: number;
  };
  appointments: {
    defaultSlotMinutes: number;
    maxAdvanceBookingDays: number;
    allowWalkIns: boolean;
    allowDoubleBooking: boolean;
    autoCancelNoShowMinutes: number;
    sendReminderHoursBefore: number[];
  };
  clinical: {
    allowBackdatedConsultations: boolean;
    backdateLimitHours: number;
    requireDiagnosisBeforeComplete: boolean;
    defaultPrescriptionValidityDays: number;
    enableClinicalTemplates: boolean;
    showVitalsOnPrescription: boolean;
  };
  billing: {
    taxMode: 'exclusive' | 'inclusive';
    defaultGstPercent: number;
    enableRoundOff: boolean;
    allowCreditBilling: boolean;
    requireAdvanceForProcedures: boolean;
    invoiceFooterNote?: string;
    termsAndConditions?: string;
  };
  pharmacy: {
    fefoPickingEnabled: boolean;
    allowNegativeStock: boolean;
    expiryAlertDays: number;
    lowStockAlertEnabled: boolean;
    requirePrescriptionForScheduledDrugs: boolean;
  };
  notifications: {
    enableSms: boolean;
    enableWhatsapp: boolean;
    enableEmail: boolean;
    senderName?: string;
  };
  security: {
    sessionTimeoutMinutes: number;
    enforceTwoFactorForAdmins: boolean;
    passwordExpiryDays: number;
    auditRetentionDays: number;
  };
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ClinicSettingsSchema = new Schema<IClinicSettings>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    scope: { type: String, required: true, enum: ['clinic', 'branch'], default: 'clinic' },
    general: {
      currency: { type: String, default: 'INR', uppercase: true, trim: true },
      timezone: { type: String, default: 'Asia/Kolkata', trim: true },
      dateFormat: { type: String, default: 'DD/MM/YYYY', trim: true },
      timeFormat: { type: String, enum: ['12h', '24h'], default: '12h' },
      locale: { type: String, default: 'en-IN', trim: true },
      financialYearStartMonth: { type: Number, default: 4, min: 1, max: 12 },
    },
    appointments: {
      defaultSlotMinutes: { type: Number, default: 15, min: 5, max: 120 },
      maxAdvanceBookingDays: { type: Number, default: 60, min: 1 },
      allowWalkIns: { type: Boolean, default: true },
      allowDoubleBooking: { type: Boolean, default: false },
      autoCancelNoShowMinutes: { type: Number, default: 30, min: 0 },
      sendReminderHoursBefore: [{ type: Number, min: 1 }],
    },
    clinical: {
      allowBackdatedConsultations: { type: Boolean, default: false },
      backdateLimitHours: { type: Number, default: 24, min: 0 },
      requireDiagnosisBeforeComplete: { type: Boolean, default: false },
      defaultPrescriptionValidityDays: { type: Number, default: 30, min: 1 },
      enableClinicalTemplates: { type: Boolean, default: true },
      showVitalsOnPrescription: { type: Boolean, default: true },
    },
    billing: {
      taxMode: { type: String, enum: ['exclusive', 'inclusive'], default: 'exclusive' },
      defaultGstPercent: { type: Number, default: 0, min: 0, max: 100 },
      enableRoundOff: { type: Boolean, default: true },
      allowCreditBilling: { type: Boolean, default: true },
      requireAdvanceForProcedures: { type: Boolean, default: false },
      invoiceFooterNote: { type: String, trim: true },
      termsAndConditions: { type: String, trim: true },
    },
    pharmacy: {
      fefoPickingEnabled: { type: Boolean, default: true },
      allowNegativeStock: { type: Boolean, default: false },
      expiryAlertDays: { type: Number, default: 90, min: 1 },
      lowStockAlertEnabled: { type: Boolean, default: true },
      requirePrescriptionForScheduledDrugs: { type: Boolean, default: true },
    },
    notifications: {
      enableSms: { type: Boolean, default: true },
      enableWhatsapp: { type: Boolean, default: true },
      enableEmail: { type: Boolean, default: true },
      senderName: { type: String, trim: true },
    },
    security: {
      sessionTimeoutMinutes: { type: Number, default: 480, min: 5 },
      enforceTwoFactorForAdmins: { type: Boolean, default: false },
      passwordExpiryDays: { type: Number, default: 90, min: 0 },
      auditRetentionDays: { type: Number, default: 2555, min: 30 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ClinicSettingsSchema.index({ clinicId: 1, scope: 1, branchId: 1 }, { unique: true });

export interface INumberingSequence extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  entityType:
    | 'patient_uhid'
    | 'appointment'
    | 'opd_token'
    | 'consultation'
    | 'prescription'
    | 'invoice'
    | 'payment'
    | 'refund'
    | 'credit_note'
    | 'debit_note'
    | 'pharmacy_sale'
    | 'pharmacy_return'
    | 'purchase_order'
    | 'goods_receipt'
    | 'purchase'
    | 'expense'
    | 'journal_entry'
    | 'employee';
  prefix: string;
  suffix?: string;
  separator: string;
  paddingLength: number;
  currentValue: number;
  resetPolicy: 'never' | 'daily' | 'monthly' | 'financial_year' | 'calendar_year';
  lastResetKey?: string;
  lastResetAt?: Date;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const NumberingSequenceSchema = new Schema<INumberingSequence>(
  {
    clinicId: { type: Schema.Types.Mixed, required: true, index: true },
    branchId: { type: Schema.Types.Mixed },
    entityType: {
      type: String,
      required: true,
    },
    prefix: { type: String, required: true, trim: true, uppercase: true },
    suffix: { type: String, trim: true, uppercase: true },
    separator: { type: String, default: '-', trim: true },
    paddingLength: { type: Number, required: true, default: 5, min: 2, max: 12 },
    currentValue: { type: Number, required: true, default: 0, min: 0 },
    resetPolicy: {
      type: String,
      required: true,
      enum: ['never', 'daily', 'monthly', 'financial_year', 'calendar_year'],
      default: 'financial_year',
    },
    lastResetKey: { type: String, trim: true },
    lastResetAt: { type: Date },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

NumberingSequenceSchema.index({ clinicId: 1, branchId: 1, entityType: 1 }, { unique: true });

export interface IIntegrationSettings extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  category: 'payment_gateway' | 'sms' | 'whatsapp' | 'email' | 'storage' | 'biometric' | 'accounting_sync';
  provider: string;
  displayName: string;
  credentialsEncrypted: string;
  webhookSecretEncrypted?: string;
  config: Record<string, unknown>;
  environment: 'sandbox' | 'production';
  isEnabled: boolean;
  lastVerifiedAt?: Date;
  lastError?: string;
  status: 'active' | 'error' | 'disabled';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const IntegrationSettingsSchema = new Schema<IIntegrationSettings>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    category: {
      type: String,
      required: true,
      enum: ['payment_gateway', 'sms', 'whatsapp', 'email', 'storage', 'biometric', 'accounting_sync'],
    },
    provider: { type: String, required: true, trim: true, lowercase: true },
    displayName: { type: String, required: true, trim: true },
    credentialsEncrypted: { type: String, required: true, select: false },
    webhookSecretEncrypted: { type: String, select: false },
    config: { type: Schema.Types.Mixed, default: {} },
    environment: { type: String, required: true, enum: ['sandbox', 'production'], default: 'sandbox' },
    isEnabled: { type: Boolean, default: false },
    lastVerifiedAt: { type: Date },
    lastError: { type: String, trim: true },
    status: { type: String, required: true, enum: ['active', 'error', 'disabled'], default: 'disabled' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

IntegrationSettingsSchema.index({ clinicId: 1, branchId: 1, category: 1, provider: 1 }, { unique: true });
IntegrationSettingsSchema.index({ clinicId: 1, isEnabled: 1 });

export const ClinicSettings =
  (mongoose.models.ClinicSettings as mongoose.Model<IClinicSettings>) ||
  mongoose.model<IClinicSettings>('ClinicSettings', ClinicSettingsSchema);
export const ClinicSettingsModel = ClinicSettings;
export const NumberingSequence =
  (mongoose.models.NumberingSequence as mongoose.Model<INumberingSequence>) ||
  mongoose.model<INumberingSequence>('NumberingSequence', NumberingSequenceSchema);
export const IntegrationSettings =
  (mongoose.models.IntegrationSettings as mongoose.Model<IIntegrationSettings>) ||
  mongoose.model<IIntegrationSettings>('IntegrationSettings', IntegrationSettingsSchema);

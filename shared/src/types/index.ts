// ============================================================================
// Primitive & Base Types
// ============================================================================

export type ID = string;

export type ISODateString = string;

/**
 * Monetary value in minor currency units (paise, integer: 1 INR = 100 paise).
 */
export type Paise = number;

export interface TenantScopedEntity {
  _id: ID;
  tenantId: ID;
  branchId: ID;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  archivedAt?: ISODateString | null;
}

export interface ClinicScopedEntity {
  _id: ID;
  clinicId: ID;
  branchId?: ID;
  createdBy?: ID;
  updatedBy?: ID;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  archivedAt?: ISODateString | null;
}

// ============================================================================
// Enum Constants & Union Types
// ============================================================================

export const GENDERS = ['Female', 'Male', 'Other'] as const;
export type Gender = (typeof GENDERS)[number];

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
  'minor_guardian'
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
  'other'
] as const;
export type PatientDocumentType = (typeof PATIENT_DOCUMENT_TYPES)[number];

export const TENANT_STATUSES = ['active', 'trial', 'suspended', 'cancelled'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const CLINIC_STATUSES = ['onboarding', 'trial', 'active', 'suspended', 'cancelled', 'archived'] as const;
export type ClinicStatus = (typeof CLINIC_STATUSES)[number];

export const BRANCH_STATUSES = ['active', 'inactive', 'maintenance', 'closed'] as const;
export type BranchStatus = (typeof BRANCH_STATUSES)[number];

export const USER_STATUSES = ['active', 'inactive', 'suspended', 'pending_verification', 'locked'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const ROLE_SCOPES = ['platform', 'clinic', 'branch', 'portal'] as const;
export type RoleScope = (typeof ROLE_SCOPES)[number];

export const CLINIC_ROLES = [
  'clinic_owner',
  'branch_admin',
  'doctor',
  'nurse',
  'receptionist',
  'pharmacist',
  'accountant',
  'hr_manager',
  'staff'
] as const;
export type ClinicRole = (typeof CLINIC_ROLES)[number];

export const PLATFORM_ROLES = ['super_admin', 'platform_support', 'platform_finance'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const PORTAL_ROLES = ['patient'] as const;
export type PortalRole = (typeof PORTAL_ROLES)[number];

export const USER_ROLES = [...CLINIC_ROLES, ...PLATFORM_ROLES, ...PORTAL_ROLES] as const;
export type UserRole = ClinicRole | PlatformRole | PortalRole;

export const APPOINTMENT_TYPES = [
  'in_person',
  'consultation',
  'follow_up',
  'procedure',
  'teleconsultation',
  'walk_in',
  'package_session'
] as const;
export type AppointmentType = (typeof APPOINTMENT_TYPES)[number];

export const APPOINTMENT_STATUSES = [
  'scheduled',
  'confirmed',
  'checked_in',
  'in_consultation',
  'completed',
  'cancelled',
  'no_show',
  'rescheduled'
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_SOURCES = [
  'front_desk',
  'patient_portal',
  'whatsapp',
  'phone',
  'doctor_referral'
] as const;
export type AppointmentSource = (typeof APPOINTMENT_SOURCES)[number];

export const SCHEDULE_DAY_TYPES = ['regular', 'override', 'leave', 'holiday'] as const;
export type ScheduleDayType = (typeof SCHEDULE_DAY_TYPES)[number];

export const WAITING_LIST_STATUSES = ['waiting', 'notified', 'booked', 'expired', 'cancelled'] as const;
export type WaitingListStatus = (typeof WAITING_LIST_STATUSES)[number];

export const OPD_QUEUE_STATUSES = [
  'waiting',
  'vitals_done',
  'in_consultation',
  'completed',
  'skipped',
  'cancelled'
] as const;
export type OpdQueueStatus = (typeof OPD_QUEUE_STATUSES)[number];

export const OPD_BOARD_STATUSES = ['open', 'paused', 'closed'] as const;
export type OpdBoardStatus = (typeof OPD_BOARD_STATUSES)[number];

export const TOKEN_STATUSES = [
  'waiting',
  'vitals_pending',
  'vitals_done',
  'called',
  'in_consultation',
  'on_hold',
  'completed',
  'skipped',
  'cancelled',
  'no_show'
] as const;
export type TokenStatus = (typeof TOKEN_STATUSES)[number];
export type OpdTokenStatus = TokenStatus;

export const OPD_PRIORITY_LEVELS = ['normal', 'senior_citizen', 'vip', 'urgent', 'emergency'] as const;
export type OpdPriorityLevel = (typeof OPD_PRIORITY_LEVELS)[number];

export const VITALS_STATUSES = ['draft', 'recorded', 'amended', 'voided'] as const;
export type VitalsStatus = (typeof VITALS_STATUSES)[number];

export const TEMPERATURE_UNITS = ['C', 'F'] as const;
export type TemperatureUnit = (typeof TEMPERATURE_UNITS)[number];

export const WEIGHT_UNITS = ['kg', 'lb'] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export const HEIGHT_UNITS = ['cm', 'in'] as const;
export type HeightUnit = (typeof HEIGHT_UNITS)[number];

export const BP_POSITIONS = ['sitting', 'standing', 'supine'] as const;
export type BpPosition = (typeof BP_POSITIONS)[number];

export const CONSULTATION_STATUSES = ['draft', 'in_progress', 'signed', 'amended', 'completed', 'cancelled'] as const;
export type ConsultationStatus = (typeof CONSULTATION_STATUSES)[number];

export const CONSULTATION_TYPES = ['in_person', 'teleconsultation', 'follow_up', 'emergency'] as const;
export type ConsultationType = (typeof CONSULTATION_TYPES)[number];

export const DIAGNOSIS_CERTAINTIES = ['provisional', 'differential', 'confirmed', 'ruled_out'] as const;
export type DiagnosisCertainty = (typeof DIAGNOSIS_CERTAINTIES)[number];

export const PRESCRIPTION_STATUSES = [
  'draft',
  'issued',
  'partially_dispensed',
  'dispensed',
  'amended',
  'cancelled',
  'expired'
] as const;
export type PrescriptionStatus = (typeof PRESCRIPTION_STATUSES)[number];

export const MEAL_TIMINGS = [
  'before_food',
  'after_food',
  'with_food',
  'empty_stomach',
  'bedtime',
  'anytime'
] as const;
export type MealTiming = (typeof MEAL_TIMINGS)[number];

export const ADMINISTRATION_ROUTES = [
  'oral',
  'topical',
  'intravenous',
  'intramuscular',
  'subcutaneous',
  'inhalation',
  'ophthalmic',
  'otic',
  'nasal',
  'rectal',
  'sublingual',
  'other'
] as const;
export type AdministrationRoute = (typeof ADMINISTRATION_ROUTES)[number];

export const INVOICE_TYPES = ['opd', 'consultation', 'procedure', 'pharmacy', 'package', 'mixed'] as const;
export type InvoiceType = (typeof INVOICE_TYPES)[number];

export const INVOICE_STATUSES = [
  'draft',
  'issued',
  'partially_paid',
  'paid',
  'overdue',
  'void',
  'voided',
  'refunded'
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_STATES = ['unpaid', 'partial', 'paid', 'overpaid', 'refunded'] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];

export const LINE_ITEM_TYPES = ['service', 'consultation', 'procedure', 'package', 'medicine', 'misc'] as const;
export type LineItemType = (typeof LINE_ITEM_TYPES)[number];

export const PAYMENT_MODES = ['cash', 'upi', 'card', 'netbanking', 'insurance', 'wallet', 'cheque'] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];
export type PaymentMethod = PaymentMode;

export const PAYMENT_STATUSES = [
  'pending',
  'authorized',
  'captured',
  'completed',
  'partially_refunded',
  'refunded',
  'failed',
  'cancelled'
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const REFUND_STATUSES = ['requested', 'approved', 'processed', 'rejected', 'failed'] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

export const MEDICINE_FORMS = [
  'tablet',
  'capsule',
  'syrup',
  'injection',
  'ointment',
  'drops',
  'inhaler',
  'powder',
  'consumable',
  'other'
] as const;
export type MedicineForm = (typeof MEDICINE_FORMS)[number];

export const REGULATORY_SCHEDULES = [
  'OTC',
  'Schedule_H',
  'Schedule_H1',
  'Schedule_X',
  'Schedule_G',
  'Narcotic',
  'Consumable'
] as const;
export type RegulatorySchedule = (typeof REGULATORY_SCHEDULES)[number];

export const MEDICINE_STATUSES = ['active', 'discontinued', 'archived'] as const;
export type MedicineStatus = (typeof MEDICINE_STATUSES)[number];

export const MEDICINE_BATCH_STATUSES = ['active', 'quarantined', 'expired', 'exhausted', 'recalled'] as const;
export type MedicineBatchStatus = (typeof MEDICINE_BATCH_STATUSES)[number];

export const STOCK_MOVEMENT_TYPES = [
  'purchase_in',
  'sale_out',
  'sale_return_in',
  'purchase_return_out',
  'adjustment_in',
  'adjustment_out',
  'transfer_in',
  'transfer_out',
  'expired_writeoff'
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const DOCTOR_STATUSES = ['active', 'on_leave', 'inactive', 'suspended'] as const;
export type DoctorStatus = (typeof DOCTOR_STATUSES)[number];

export const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'consultant', 'intern'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EMPLOYEE_STATUSES = [
  'active',
  'probation',
  'on_notice',
  'on_leave',
  'terminated',
  'resigned',
  'inactive'
] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export const ATTENDANCE_STATUSES = [
  'present',
  'absent',
  'half_day',
  'on_leave',
  'holiday',
  'week_off',
  'late'
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled', 'withdrawn'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const PAYROLL_STATUSES = ['draft', 'processing', 'approved', 'paid', 'cancelled'] as const;
export type PayrollStatus = (typeof PAYROLL_STATUSES)[number];

export const PAYSLIP_STATUSES = ['draft', 'generated', 'paid', 'held', 'voided'] as const;
export type PayslipStatus = (typeof PAYSLIP_STATUSES)[number];

export const SUBSCRIPTION_STATUSES = [
  'trialing',
  'trial',
  'active',
  'past_due',
  'paused',
  'suspended',
  'cancelled',
  'expired'
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const BILLING_CYCLES = ['monthly', 'quarterly', 'annual'] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const EXPENSE_STATUSES = ['draft', 'submitted', 'approved', 'paid', 'rejected', 'cancelled'] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export const ACCOUNT_TYPES = ['asset', 'liability', 'equity', 'income', 'expense'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const JOURNAL_STATUSES = ['draft', 'posted', 'reversed'] as const;
export type JournalStatus = (typeof JOURNAL_STATUSES)[number];

export const FOLLOWUP_STATUSES = ['scheduled', 'reminded', 'booked', 'completed', 'missed', 'cancelled'] as const;
export type FollowUpStatus = (typeof FOLLOWUP_STATUSES)[number];

export const FOLLOWUP_PRIORITIES = ['routine', 'important', 'urgent'] as const;
export type FollowUpPriority = (typeof FOLLOWUP_PRIORITIES)[number];

export const NOTIFICATION_CHANNELS = ['in_app', 'email', 'sms', 'whatsapp'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const SERVICE_CATEGORIES = [
  'consultation',
  'procedure',
  'therapy',
  'vaccination',
  'dressing',
  'physiotherapy',
  'dental',
  'dermatology',
  'nursing',
  'package',
  'other'
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const SUPPORT_TICKET_PRIORITIES = ['low', 'medium', 'high', 'critical', 'urgent'] as const;
export type SupportTicketPriority = (typeof SUPPORT_TICKET_PRIORITIES)[number];

export const SUPPORT_TICKET_STATUSES = [
  'open',
  'in_progress',
  'waiting_on_customer',
  'escalated',
  'resolved',
  'closed'
] as const;
export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];

// ============================================================================
// API Response & Pagination Types
// ============================================================================

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: PaginationMeta;
}

export interface PaginatedResponse<T> {
  success: boolean;
  message?: string;
  data: T[];
  meta: PaginationMeta;
}

export interface ApiError {
  success: false;
  message: string;
  code: string;
  statusCode?: number;
  issues?: Record<string, string[]>;
  requestId?: string;
}

export type ApiErrorResponse = ApiError;

// ============================================================================
// Auth & Session Types
// ============================================================================

export interface AuthenticatedActor {
  userId: ID;
  tenantId?: ID;
  branchId?: ID;
  branchIds?: ID[];
  role: UserRole;
  permissions: string[];
  email: string;
  name: string;
}

export interface TokenPayload {
  sub: ID;
  userId?: ID;
  email: string;
  name: string;
  role: UserRole;
  tenantId?: ID;
  clinicId?: ID;
  branchId?: ID;
  branchIds?: ID[];
  permissions?: string[];
  iat?: number;
  exp?: number;
}

export interface LoginRequest {
  email: string;
  password: string;
  clinicCode?: string;
}

export interface AuthUser {
  id: ID;
  name: string;
  email: string;
  mobile?: string;
  role: UserRole;
  tenantId?: ID;
  clinicId?: ID;
  branchId?: ID;
  branchIds?: ID[];
  permissions: string[];
  avatarUrl?: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken?: string;
  expiresIn: string | number;
  user: AuthUser;
}

export interface RegisterClinicRequest {
  clinicName: string;
  branchName: string;
  ownerName: string;
  email: string;
  mobile: string;
  password: string;
}

// ============================================================================
// Organization: Clinic, Branch, User, Settings
// ============================================================================

export interface IUser {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId?: ID;
  branchIds: ID[];
  defaultBranchId?: ID;
  email: string;
  mobile?: string;
  name: string;
  role: UserRole;
  roleIds?: ID[];
  primaryRoleId?: ID;
  employeeId?: ID;
  doctorId?: ID;
  isActive: boolean;
  status: UserStatus;
  emailVerified: boolean;
  emailVerifiedAt?: ISODateString;
  lastLogin?: ISODateString;
  lastLoginAt?: ISODateString;
  mustChangePassword?: boolean;
  twoFactorEnabled?: boolean;
  avatarUrl?: string;
  preferences?: {
    locale?: string;
    timezone?: string;
    theme?: 'light' | 'dark' | 'system';
  };
  createdAt: ISODateString;
  updatedAt: ISODateString;
  archivedAt?: ISODateString | null;
}

export interface IRole {
  _id: ID;
  clinicId: ID;
  branchId?: ID;
  name: string;
  slug: string;
  description?: string;
  scope: RoleScope;
  permissionCodes: string[];
  isSystemDefault: boolean;
  isActive: boolean;
  priority: number;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IClinic {
  _id: ID;
  tenantId: string;
  clinicCode: string;
  slug: string;
  name: string;
  legalEntityName?: string;
  ownerUserId?: ID;
  primaryEmail: string;
  primaryMobile: string;
  website?: string;
  logoUrl?: string;
  specialties: string[];
  registrationNumber?: string;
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
  activeSubscriptionId?: ID;
  status: ClinicStatus;
  isActive: boolean;
  onboardedAt?: ISODateString;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  archivedAt?: ISODateString | null;
}

export interface IBranchOperatingHours {
  dayOfWeek: number;
  isOpen: boolean;
  openTime?: string;
  closeTime?: string;
}

export interface IBranch {
  _id: ID;
  clinicId: ID;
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
  gstin?: string;
  drugLicenseNumber?: string;
  clinicRegistrationNumber?: string;
  timezone: string;
  operatingHours: IBranchOperatingHours[];
  hasPharmacy: boolean;
  managerEmployeeId?: ID;
  status: BranchStatus;
  isActive: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  archivedAt?: ISODateString | null;
}

export interface IClinicSettings {
  _id?: ID;
  clinicId: ID;
  branchId?: ID;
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
}

// ============================================================================
// Patients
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
  consentedAt?: ISODateString;
}

export interface PatientSummary {
  _id: ID;
  uhid: string;
  name: string;
  mobile: string;
  gender: Gender;
  age?: number;
  bloodGroup?: string;
  allergies: string[];
  createdAt: ISODateString;
}

export interface IPatient {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId: ID;
  registeredBranch?: ID;
  uhid: string;
  name: string;
  dateOfBirth?: ISODateString;
  age?: number;
  ageUnit: AgeUnit;
  gender: Gender;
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
  referredByDoctorId?: ID;
  photoUrl?: string;
  consent?: IPatientConsentSummary;
  status: PatientStatus;
  tags: string[];
  notes?: string;
  lastVisitAt?: ISODateString;
  totalVisits: number;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  archivedAt?: ISODateString | null;
}

// ============================================================================
// Doctors & Scheduling
// ============================================================================

export interface IDoctor {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchIds: ID[];
  primaryBranchId: ID;
  userId?: ID;
  employeeId?: ID;
  doctorCode: string;
  name: string;
  gender?: 'male' | 'female' | 'other';
  mobile: string;
  email?: string;
  qualifications: string[];
  specializations: string[];
  departmentId?: ID;
  registrationNumber: string;
  registrationCouncil?: string;
  registrationValidUntil?: ISODateString;
  yearsOfExperience?: number;
  defaultConsultationDurationMinutes: number;
  /** Consultation fee in paise (integer) */
  consultationFeePaise: Paise;
  /** Follow-up fee in paise (integer) */
  followUpFeePaise: Paise;
  followUpFreeDays: number;
  signatureUrl?: string;
  bio?: string;
  languagesSpoken: string[];
  isAcceptingPatients: boolean;
  status: DoctorStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IScheduleBreak {
  startTime: string;
  endTime: string;
  label?: string;
}

export interface IDoctorSchedule {
  _id: ID;
  clinicId: ID;
  branchId: ID;
  doctorId: ID;
  scheduleType: ScheduleDayType;
  dayOfWeek?: number;
  specificDate?: string;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  bufferMinutes: number;
  maxAppointmentsPerSlot: number;
  maxDailyTokens?: number;
  breaks: IScheduleBreak[];
  allowWalkIns: boolean;
  allowTeleconsultation: boolean;
  isAvailable: boolean;
  status: 'active' | 'inactive';
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// ============================================================================
// Appointments & OPD Queue
// ============================================================================

export interface IAppointment {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId: ID;
  appointmentNumber: string;
  patientId: ID;
  doctorId: ID;
  serviceId?: ID;
  appointmentDate: string;
  slotStart: string;
  slotEnd: string;
  startAt: ISODateString;
  endAt: ISODateString;
  durationMinutes: number;
  appointmentType: AppointmentType;
  status: AppointmentStatus;
  source: AppointmentSource;
  chiefComplaint?: string;
  notes?: string;
  isWalkIn: boolean;
  /** Estimated consultation fee in paise (integer) */
  estimatedFeePaise: Paise;
  checkedInAt?: ISODateString;
  startedAt?: ISODateString;
  completedAt?: ISODateString;
  cancelledAt?: ISODateString;
  cancellationReason?: string;
  opdTokenId?: ID;
  invoiceId?: ID;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IOpdQueue {
  _id: ID;
  clinicId: ID;
  branchId: ID;
  doctorId: ID;
  queueDate: string;
  roomNumber?: string;
  status: OpdBoardStatus;
  lastIssuedTokenNumber: number;
  currentServingTokenNumber?: number;
  currentServingTokenId?: ID;
  waitingCount: number;
  completedCount: number;
  averageConsultationMinutes: number;
  openedAt?: ISODateString;
  pausedAt?: ISODateString;
  closedAt?: ISODateString;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IOpdToken {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId: ID;
  queueId?: ID;
  doctorId: ID;
  patientId: ID;
  appointmentId?: ID;
  consultationId?: ID;
  vitalsId?: ID;
  queueDate: string;
  tokenNumber: number;
  tokenCode: string;
  visitType: 'appointment' | 'walk_in' | 'follow_up' | 'emergency';
  priority: OpdPriorityLevel;
  priorityRank: number;
  status: TokenStatus;
  chiefComplaint?: string;
  roomNumber?: string;
  checkedInAt: ISODateString;
  calledAt?: ISODateString;
  consultationStartedAt?: ISODateString;
  completedAt?: ISODateString;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// ============================================================================
// Clinical: Vitals, Consultations, Prescriptions
// ============================================================================

export interface IVitals {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId: ID;
  patientId: ID;
  opdTokenId?: ID;
  appointmentId?: ID;
  consultationId?: ID;
  recordedById: ID;
  recordedAt: ISODateString;
  revision: number;
  status: VitalsStatus;
  temperature?: number;
  temperatureUnit: TemperatureUnit;
  pulseRate?: number;
  respiratoryRate?: number;
  systolicBp?: number;
  diastolicBp?: number;
  bpPosition: BpPosition;
  spo2?: number;
  onOxygen: boolean;
  oxygenFlowLpm?: number;
  weight?: number;
  weightUnit: WeightUnit;
  height?: number;
  heightUnit: HeightUnit;
  bmi?: number;
  headCircumferenceCm?: number;
  waistCircumferenceCm?: number;
  painScore?: number;
  randomBloodGlucoseMgDl?: number;
  flags: string[];
  notes?: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IConsultationDiagnosis {
  code?: string;
  codingSystem?: 'ICD-10' | 'ICD-11' | 'SNOMED' | 'custom';
  title: string;
  certainty: DiagnosisCertainty;
  isPrimary: boolean;
  notes?: string;
}

export interface IClinicalFinding {
  system?: string;
  finding: string;
  severity?: 'normal' | 'mild' | 'moderate' | 'severe';
  notes?: string;
}

export interface IConsultation {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId: ID;
  consultationNumber: string;
  patientId: ID;
  doctorId: ID;
  appointmentId?: ID;
  opdTokenId?: ID;
  vitalsId?: ID;
  templateId?: ID;
  consultationType: ConsultationType;
  visitDate: ISODateString;
  chiefComplaints: string[];
  historyOfPresentIllness?: string;
  pastMedicalHistory?: string;
  familyHistory?: string;
  socialHistory?: string;
  allergyNotes?: string;
  examinationFindings: IClinicalFinding[];
  generalExamination?: string;
  diagnoses: IConsultationDiagnosis[];
  clinicalAssessment?: string;
  treatmentPlan?: string;
  patientAdvice?: string;
  dietaryInstructions?: string;
  followUpRequired: boolean;
  recommendedFollowUpDate?: ISODateString;
  prescriptionIds: ID[];
  procedureRecordIds: ID[];
  attachmentFileIds: ID[];
  status: ConsultationStatus;
  version: number;
  isLocked: boolean;
  signedAt?: ISODateString;
  signedBy?: ID;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IPrescriptionItem {
  medicineId?: ID;
  medicineName: string;
  genericName?: string;
  strength?: string;
  dosageForm?: string;
  route: AdministrationRoute;
  dosage: string;
  frequency: string;
  timing: MealTiming;
  durationDays: number;
  prescribedQuantity: number;
  dispensedQuantity: number;
  unitName?: string;
  isSubstituteAllowed: boolean;
  instructions?: string;
  isSos: boolean;
}

export interface IPrescription {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId: ID;
  prescriptionNumber: string;
  patientId: ID;
  doctorId: ID;
  consultationId?: ID;
  appointmentId?: ID;
  issuedAt: ISODateString;
  validUntil?: ISODateString;
  diagnosisSummary?: string;
  items: IPrescriptionItem[];
  generalInstructions?: string;
  followUpNotes?: string;
  status: PrescriptionStatus;
  version: number;
  isLocked: boolean;
  signedAt?: ISODateString;
  signedBy?: ID;
  pharmacySaleIds: ID[];
  pdfFileId?: ID;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// ============================================================================
// Services, Billing & Payments (All monetary amounts in Paise)
// ============================================================================

export interface IService {
  _id: ID;
  clinicId: ID;
  branchId?: ID;
  code: string;
  name: string;
  category: ServiceCategory;
  description?: string;
  /** Service price in paise (integer) */
  pricePaise: Paise;
  taxRateBps: number;
  durationMinutes: number;
  isActive: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IInvoiceLineItem {
  _id?: ID;
  lineNumber: number;
  itemType: LineItemType;
  serviceId?: ID;
  medicineId?: ID;
  medicineBatchId?: ID;
  doctorId?: ID;
  itemCode?: string;
  description: string;
  hsnSacCode?: string;
  quantity: number;
  unitName?: string;
  /** Unit price in paise (integer) */
  unitPricePaise: Paise;
  /** Gross amount in paise (integer) */
  grossAmountPaise: Paise;
  discountType: 'none' | 'flat' | 'percent';
  discountValue: number;
  /** Discount amount in paise (integer) */
  discountAmountPaise: Paise;
  /** Taxable base in paise (integer) */
  taxableAmountPaise: Paise;
  taxRateBps: number;
  /** Tax amount in paise (integer) */
  taxAmountPaise: Paise;
  /** Net line total in paise (integer) */
  netAmountPaise: Paise;
  isTaxInclusive: boolean;
}

export interface IInvoice {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId: ID;
  invoiceNumber: string;
  invoiceType: InvoiceType;
  patientId: ID;
  patientNameSnapshot: string;
  patientUhidSnapshot: string;
  patientMobileSnapshot: string;
  doctorId?: ID;
  appointmentId?: ID;
  consultationId?: ID;
  opdTokenId?: ID;
  pharmacySaleId?: ID;
  invoiceDate: ISODateString;
  dueDate?: ISODateString;
  currency: string;
  lineItems: IInvoiceLineItem[];
  /** Subtotal in paise (integer) */
  subtotalPaise: Paise;
  /** Total discount in paise (integer) */
  discountTotalPaise: Paise;
  /** Total GST/tax in paise (integer) */
  taxTotalPaise: Paise;
  /** Signed round-off in paise (integer) */
  roundOffPaise: Paise;
  /** Final grand total in paise (integer) */
  grandTotalPaise: Paise;
  /** Paid amount in paise (integer) */
  paidAmountPaise: Paise;
  /** Refunded amount in paise (integer) */
  refundedAmountPaise: Paise;
  /** Remaining balance due in paise (integer) */
  balanceDuePaise: Paise;
  status: InvoiceStatus;
  paymentStatus: PaymentState;
  isLocked: boolean;
  finalizedAt?: ISODateString;
  voidedAt?: ISODateString;
  voidReason?: string;
  notes?: string;
  pdfFileId?: ID;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IPayment {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId: ID;
  paymentNumber: string;
  invoiceId?: ID;
  pharmacySaleId?: ID;
  patientId: ID;
  cashSessionId?: ID;
  /** Amount in paise (integer) */
  amountPaise: Paise;
  /** Unallocated amount in paise (integer) */
  unallocatedPaise: Paise;
  currency: string;
  paymentMethod: PaymentMode;
  paymentDate: ISODateString;
  referenceNumber?: string;
  transactionId?: string;
  gatewayName?: string;
  cardLast4?: string;
  upiId?: string;
  bankName?: string;
  status: PaymentStatus;
  notes?: string;
  receivedBy: ID;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IRefund {
  _id: ID;
  clinicId: ID;
  branchId: ID;
  refundNumber: string;
  paymentId?: ID;
  invoiceId?: ID;
  patientId: ID;
  /** Refund amount in paise (integer) */
  amountPaise: Paise;
  refundMethod: 'cash' | 'card' | 'upi' | 'bank_transfer' | 'advance_credit';
  refundDate: ISODateString;
  reason: string;
  referenceNumber?: string;
  status: RefundStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// ============================================================================
// Pharmacy & Inventory (All monetary amounts in Paise)
// ============================================================================

export interface IMedicine {
  _id: ID;
  clinicId: ID;
  sku: string;
  name: string;
  genericName: string;
  brandName?: string;
  manufacturer?: string;
  categoryId?: ID;
  dosageForm: MedicineForm;
  strength?: string;
  baseUnitId?: ID;
  purchaseUnitId?: ID;
  unitsPerPack: number;
  packConversionFactor: number;
  hsnCode: string;
  barcode?: string;
  gstRatePercent: number;
  /** Default MRP in paise (integer) */
  defaultMrpPaise: Paise;
  /** Default selling price in paise (integer) */
  defaultSellingPricePaise: Paise;
  regulatorySchedule: RegulatorySchedule;
  prescriptionRequired: boolean;
  trackBatches: boolean;
  trackExpiry: boolean;
  reorderLevel: number;
  reorderQuantity: number;
  storageCondition?: string;
  status: MedicineStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IMedicineBatch {
  _id: ID;
  clinicId: ID;
  branchId: ID;
  medicineId: ID;
  supplierId?: ID;
  goodsReceiptId?: ID;
  batchNumber: string;
  manufacturedDate?: ISODateString;
  expiryDate: ISODateString;
  /** Purchase price in paise (integer) */
  purchasePricePaise: Paise;
  /** MRP in paise (integer) */
  mrpPaise: Paise;
  /** Selling price in paise (integer) */
  sellingPricePaise: Paise;
  receivedBaseQuantity: number;
  availableBaseQuantity: number;
  reservedBaseQuantity: number;
  rackLocation?: string;
  status: MedicineBatchStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IStockMovement {
  _id: ID;
  clinicId: ID;
  branchId: ID;
  medicineId: ID;
  batchId?: ID;
  movementType: StockMovementType;
  quantityDelta: number;
  balanceAfter: number;
  /** Unit cost in paise (integer) */
  unitCostPaise: Paise;
  referenceType?: string;
  referenceId?: ID;
  reason?: string;
  movementDate: ISODateString;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface ISupplier {
  _id: ID;
  clinicId: ID;
  name: string;
  contactPerson?: string;
  mobile: string;
  email?: string;
  gstNumber?: string;
  drugLicenseNumber?: string;
  address?: string;
  isActive: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// ============================================================================
// HR, Attendance, Leaves, Shifts, Payroll
// ============================================================================

export interface IEmployee {
  _id: ID;
  clinicId: ID;
  tenantId?: ID;
  branchId: ID;
  userId?: ID;
  employeeCode: string;
  firstName: string;
  lastName?: string;
  fullName: string;
  gender?: 'male' | 'female' | 'other';
  dateOfBirth?: ISODateString;
  mobile: string;
  alternateMobile?: string;
  email?: string;
  departmentId?: ID;
  designationId?: ID;
  department?: string;
  designation?: string;
  reportingManagerId?: ID;
  employmentType: EmploymentType;
  joiningDate: ISODateString;
  confirmationDate?: ISODateString;
  exitDate?: ISODateString;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  /** Base monthly salary in paise (integer) */
  baseSalaryPaise?: Paise;
  status: EmployeeStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IAttendance {
  _id: ID;
  clinicId: ID;
  branchId: ID;
  employeeId: ID;
  shiftId?: ID;
  attendanceDate: string;
  checkInAt?: ISODateString;
  checkOutAt?: ISODateString;
  workedMinutes: number;
  breakMinutes: number;
  overtimeMinutes: number;
  lateByMinutes: number;
  earlyLeaveMinutes: number;
  status: AttendanceStatus;
  isRegularized: boolean;
  remarks?: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface ILeaveRequest {
  _id: ID;
  clinicId: ID;
  branchId: ID;
  requestNumber: string;
  employeeId: ID;
  leaveTypeId?: ID;
  leaveType?: string;
  startDate: ISODateString;
  endDate: ISODateString;
  dayFraction: 'full_day' | 'first_half' | 'second_half';
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  approvedBy?: ID;
  approvedAt?: ISODateString;
  rejectionReason?: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IPayroll {
  _id: ID;
  clinicId: ID;
  branchId?: ID;
  payrollNumber: string;
  payrollMonth: number;
  payrollYear: number;
  periodStart: ISODateString;
  periodEnd: ISODateString;
  employeeCount: number;
  /** Total gross in paise (integer) */
  totalGrossPaise: Paise;
  /** Total deductions in paise (integer) */
  totalDeductionsPaise: Paise;
  /** Total net pay in paise (integer) */
  totalNetPayPaise: Paise;
  status: PayrollStatus;
  approvedById?: ID;
  approvedAt?: ISODateString;
  paidAt?: ISODateString;
  notes?: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// ============================================================================
// Finance, Follow-ups, Subscriptions & Support
// ============================================================================

export interface IExpense {
  _id: ID;
  clinicId: ID;
  branchId: ID;
  expenseNumber: string;
  categoryId?: ID;
  title: string;
  /** Amount in paise (integer) */
  amountPaise: Paise;
  expenseDate: ISODateString;
  paymentMethod: 'cash' | 'bank_transfer' | 'upi' | 'card' | 'cheque' | 'petty_cash';
  vendorName?: string;
  status: ExpenseStatus;
  notes?: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface IFollowUp {
  _id: ID;
  clinicId: ID;
  branchId: ID;
  patientId: ID;
  doctorId: ID;
  consultationId?: ID;
  dueDate: ISODateString;
  priority: FollowUpPriority;
  status: FollowUpStatus;
  reason: string;
  notes?: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface ISubscription {
  _id: ID;
  clinicId: ID;
  planId: ID;
  planCode?: 'starter' | 'growth' | 'enterprise';
  billingCycle: BillingCycle;
  currentPeriodStart: ISODateString;
  currentPeriodEnd: ISODateString;
  trialEndsAt?: ISODateString;
  seatsPurchased: number;
  extraBranchesPurchased: number;
  /** Unit price in paise (integer) */
  unitPricePaise: Paise;
  /** Discount in paise (integer) */
  discountPaise: Paise;
  autoRenew: boolean;
  status: SubscriptionStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface ISupportTicket {
  _id: ID;
  clinicId: ID;
  branchId?: ID;
  ticketNumber: string;
  raisedByUserId: ID;
  assignedAgentId?: ID;
  category: string;
  priority: SupportTicketPriority;
  subject: string;
  description: string;
  status: SupportTicketStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// ============================================================================
// Dashboard Types
// ============================================================================

export interface DashboardSummary {
  registeredPatients: number;
  appointmentsToday: number;
  waitingNow: number;
  completedToday: number;
  /** Collections today in paise (integer) */
  collectionsToday: Paise;
  /** Outstanding dues in paise (integer) */
  outstandingDues: Paise;
}

export interface DashboardRevenuePoint {
  label: string;
  date: string;
  /** Billed amount in paise (integer) */
  billedPaise: Paise;
  /** Collected amount in paise (integer) */
  collectedPaise: Paise;
}

export interface DashboardQueueItem {
  tokenId: ID;
  tokenCode: string;
  patientId: ID;
  patientName: string;
  uhid: string;
  doctorName: string;
  status: TokenStatus;
  priority: OpdPriorityLevel;
  checkedInAt: ISODateString;
}

export interface DashboardAlertItem {
  id: ID;
  type: 'low_stock' | 'expiring_batch' | 'pending_followup' | 'overdue_invoice' | 'leave_request';
  severity: 'info' | 'warning' | 'danger';
  title: string;
  description: string;
  actionUrl?: string;
}

export interface DashboardOverview {
  summary: DashboardSummary;
  revenueTrend: DashboardRevenuePoint[];
  activeQueue: DashboardQueueItem[];
  alerts: DashboardAlertItem[];
}

export interface SuperAdminDashboardSummary {
  totalClinics: number;
  activeClinics: number;
  trialClinics: number;
  suspendedClinics: number;
  /** Monthly recurring revenue in paise (integer) */
  mrrPaise: Paise;
  openSupportTickets: number;
}

import { z } from 'zod';

// ============================================================================
// Shared Primitive Validators (Zod 4.x)
// ============================================================================

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');

export const mobileSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{10,15}$/, 'Mobile number must be 10 to 15 digits');

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Valid email address required'));

export const isoDateSchema = z.iso.date('Date must be in YYYY-MM-DD format');

export const isoDateTimeSchema = z.iso.datetime('Datetime must be a valid ISO 8601 timestamp');

export const timeHHmmSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm (24h) format');

export const monthSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format');

/**
 * Money amount in integer paise (1 INR = 100 paise).
 */
export const paiseAmountSchema = z
  .number()
  .int('Money amount must be an integer in paise')
  .min(0, 'Amount in paise cannot be negative');

/**
 * Positive money amount in integer paise (1 INR = 100 paise).
 */
export const positivePaiseAmountSchema = z
  .number()
  .int('Money amount must be an integer in paise')
  .positive('Amount in paise must be greater than zero');

/**
 * General non-negative money validator in paise (integer).
 */
export const moneyAmountSchema = paiseAmountSchema;

export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Invalid GSTIN format');

export const panSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN format');

export const ifscSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC code format');

export const postalCodeSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{4,10}$/, 'Invalid postal code');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  sortBy: z.string().trim().max(60).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

export const dateRangeQuerySchema = z.object({
  fromDate: isoDateSchema.optional(),
  toDate: isoDateSchema.optional()
});

// ============================================================================
// Roles & Auth Schemas
// ============================================================================

export const ALL_USER_ROLES = [
  'super_admin',
  'platform_support',
  'platform_finance',
  'clinic_owner',
  'branch_admin',
  'doctor',
  'nurse',
  'receptionist',
  'pharmacist',
  'accountant',
  'hr_manager',
  'staff',
  'patient'
] as const;

export const CLINIC_STAFF_ROLES = [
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

export const userRoleSchema = z.enum(ALL_USER_ROLES);
export const clinicStaffRoleSchema = z.enum(CLINIC_STAFF_ROLES);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(8).max(128),
  clinicCode: z.string().trim().min(2).max(30).optional()
});

export const registerClinicSchema = z.object({
  clinicName: z.string().trim().min(2).max(160),
  branchName: z.string().trim().min(2).max(120).default('Main Branch'),
  ownerName: z.string().trim().min(2).max(120),
  email: emailSchema,
  mobile: mobileSchema,
  password: z.string().min(8).max(128)
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8).max(128),
  newPassword: z.string().min(8).max(128)
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  mobile: mobileSchema,
  role: clinicStaffRoleSchema,
  branchIds: z.array(objectIdSchema).min(1).optional(),
  password: z.string().min(8).max(128)
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  mobile: mobileSchema.optional(),
  role: clinicStaffRoleSchema.optional(),
  branchIds: z.array(objectIdSchema).min(1).optional(),
  isActive: z.boolean().optional()
});

// ============================================================================
// Clinic, Branch & Settings Schemas
// ============================================================================

export const createBranchSchema = z.object({
  branchCode: z.string().trim().min(2).max(20).toUpperCase(),
  name: z.string().trim().min(2).max(120),
  phone: mobileSchema,
  alternatePhone: mobileSchema.optional(),
  email: emailSchema.optional(),
  address: z.string().trim().min(4).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80).default('India'),
  postalCode: postalCodeSchema,
  gstin: gstinSchema.optional(),
  drugLicenseNumber: z.string().trim().max(80).optional(),
  timezone: z.string().trim().min(2).max(60).default('Asia/Kolkata'),
  hasPharmacy: z.boolean().default(true),
  isHeadquarters: z.boolean().default(false)
});

export const updateBranchSchema = createBranchSchema.partial().extend({
  status: z.enum(['active', 'inactive', 'maintenance', 'closed']).optional(),
  isActive: z.boolean().optional()
});

export const updateSettingsSchema = z.object({
  clinicDisplayName: z.string().trim().min(2).max(160).optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  timezone: z.string().trim().min(2).max(60).optional(),
  uhidPrefix: z.string().trim().min(2).max(12).toUpperCase().optional(),
  invoicePrefix: z.string().trim().min(2).max(12).toUpperCase().optional(),
  prescriptionHeader: z.string().trim().max(500).optional(),
  prescriptionFooter: z.string().trim().max(500).optional(),
  enableSmsReminders: z.boolean().optional(),
  enableWhatsappReminders: z.boolean().optional()
});

// ============================================================================
// Patient Schemas
// ============================================================================

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  relation: z.string().trim().min(2).max(60),
  mobile: mobileSchema,
  alternateMobile: mobileSchema.optional()
});

export const createPatientSchema = z.object({
  name: z.string().trim().min(2).max(100),
  mobile: mobileSchema,
  alternateMobile: mobileSchema.optional(),
  gender: z.enum(['Female', 'Male', 'Other']),
  dateOfBirth: isoDateSchema.optional(),
  age: z.number().int().min(0).max(130).optional(),
  ageUnit: z.enum(['years', 'months', 'days']).default('years'),
  email: emailSchema.optional(),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']).optional(),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  postalCode: postalCodeSchema.optional(),
  occupation: z.string().trim().max(80).optional(),
  emergencyContact: emergencyContactSchema.optional(),
  allergies: z.array(z.string().trim().max(80)).max(20).default([]),
  medicalConditions: z.array(z.string().trim().max(120)).max(30).default([]),
  notes: z.string().trim().max(1000).optional()
});

export const updatePatientSchema = createPatientSchema.partial().extend({
  status: z.enum(['active', 'inactive', 'deceased', 'merged', 'archived']).optional()
});

export const searchPatientSchema = paginationQuerySchema.extend({
  uhid: z.string().trim().max(40).optional(),
  mobile: z.string().trim().max(20).optional(),
  gender: z.enum(['Female', 'Male', 'Other']).optional(),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']).optional(),
  status: z.enum(['active', 'inactive', 'deceased', 'merged', 'archived']).optional()
});

// ============================================================================
// Doctor & Appointment Schemas
// ============================================================================

export const createDoctorSchema = z.object({
  userId: z.string().trim().optional(),
  doctorCode: z.string().trim().min(2).max(30).toUpperCase().optional(),
  name: z.string().trim().min(2).max(120),
  gender: z.enum(['male', 'female', 'other']).optional(),
  mobile: mobileSchema,
  email: emailSchema.optional(),
  qualifications: z.array(z.string().trim().min(1).max(80)).min(1).default(['MBBS']),
  specializations: z.array(z.string().trim().min(1).max(100)).min(1),
  registrationNumber: z.string().trim().min(2).max(60),
  registrationCouncil: z.string().trim().max(120).optional(),
  defaultConsultationDurationMinutes: z.number().int().min(5).max(120).default(15),
  consultationFeePaise: paiseAmountSchema,
  followUpFeePaise: paiseAmountSchema.default(0),
  followUpFreeDays: z.number().int().min(0).max(90).default(7)
});

export const updateDoctorSchema = createDoctorSchema.partial().extend({
  isAcceptingPatients: z.boolean().optional(),
  status: z.enum(['active', 'on_leave', 'inactive', 'suspended']).optional()
});

export const createAppointmentSchema = z.object({
  patientId: z.string().trim().min(1),
  doctorId: z.string().trim().min(1),
  serviceId: z.string().trim().optional(),
  scheduledAt: isoDateTimeSchema,
  durationMinutes: z.number().int().min(5).max(240).default(15),
  visitType: z
    .enum(['in_person', 'consultation', 'follow_up', 'procedure', 'teleconsultation', 'walk_in', 'package_session'])
    .default('consultation'),
  source: z.enum(['front_desk', 'patient_portal', 'whatsapp', 'phone', 'doctor_referral']).default('front_desk'),
  chiefComplaint: z.string().trim().max(300).optional(),
  reason: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
  estimatedFeePaise: paiseAmountSchema.optional()
});

export const updateAppointmentSchema = createAppointmentSchema.partial();

export const updateAppointmentStatusSchema = z.object({
  status: z.enum([
    'scheduled',
    'confirmed',
    'checked_in',
    'in_consultation',
    'completed',
    'cancelled',
    'no_show',
    'rescheduled'
  ]),
  cancellationReason: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional()
});

export const searchAppointmentSchema = paginationQuerySchema.extend({
  doctorId: z.string().trim().optional(),
  patientId: z.string().trim().optional(),
  date: isoDateSchema.optional(),
  status: updateAppointmentStatusSchema.shape.status.optional()
});

// ============================================================================
// OPD Queue & Vitals Schemas
// ============================================================================

export const createOpdTokenSchema = z.object({
  patientId: z.string().trim().min(1),
  doctorId: z.string().trim().min(1),
  appointmentId: z.string().trim().optional(),
  visitType: z.enum(['appointment', 'walk_in', 'follow_up', 'emergency']).default('walk_in'),
  priority: z.enum(['normal', 'senior_citizen', 'vip', 'urgent', 'emergency']).default('normal'),
  chiefComplaint: z.string().trim().max(300).optional(),
  roomNumber: z.string().trim().max(30).optional()
});

export const updateOpdTokenStatusSchema = z.object({
  status: z.enum([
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
  ])
});

export const recordVitalsSchema = z.object({
  patientId: z.string().trim().min(1),
  opdTokenId: z.string().trim().optional(),
  appointmentId: z.string().trim().optional(),
  consultationId: z.string().trim().optional(),
  temperature: z.number().min(25).max(115).optional(),
  temperatureUnit: z.enum(['C', 'F']).default('F'),
  pulseRate: z.number().int().min(20).max(250).optional(),
  respiratoryRate: z.number().int().min(5).max(80).optional(),
  systolicBp: z.number().int().min(40).max(300).optional(),
  diastolicBp: z.number().int().min(20).max(200).optional(),
  bpPosition: z.enum(['sitting', 'standing', 'supine']).default('sitting'),
  spo2: z.number().min(50).max(100).optional(),
  onOxygen: z.boolean().default(false),
  oxygenFlowLpm: z.number().min(0).max(30).optional(),
  weight: z.number().min(0.5).max(500).optional(),
  weightUnit: z.enum(['kg', 'lb']).default('kg'),
  height: z.number().min(20).max(260).optional(),
  heightUnit: z.enum(['cm', 'in']).default('cm'),
  painScore: z.number().int().min(0).max(10).optional(),
  randomBloodGlucoseMgDl: z.number().min(20).max(1000).optional(),
  notes: z.string().trim().max(500).optional()
});

// ============================================================================
// Consultation & Prescription Schemas
// ============================================================================

export const consultationDiagnosisSchema = z.object({
  code: z.string().trim().max(30).optional(),
  codingSystem: z.enum(['ICD-10', 'ICD-11', 'SNOMED', 'custom']).default('ICD-10'),
  title: z.string().trim().min(1).max(200),
  certainty: z.enum(['provisional', 'differential', 'confirmed', 'ruled_out']).default('provisional'),
  isPrimary: z.boolean().default(false),
  notes: z.string().trim().max(500).optional()
});

export const clinicalFindingSchema = z.object({
  system: z.string().trim().max(80).optional(),
  finding: z.string().trim().min(1).max(300),
  severity: z.enum(['normal', 'mild', 'moderate', 'severe']).optional(),
  notes: z.string().trim().max(300).optional()
});

export const createConsultationSchema = z.object({
  patientId: z.string().trim().min(1),
  doctorId: z.string().trim().min(1),
  appointmentId: z.string().trim().optional(),
  opdTokenId: z.string().trim().optional(),
  vitalsId: z.string().trim().optional(),
  consultationType: z.enum(['in_person', 'teleconsultation', 'follow_up', 'emergency']).default('in_person'),
  chiefComplaints: z.array(z.string().trim().max(200)).default([]),
  historyOfPresentIllness: z.string().trim().max(4000).optional(),
  pastMedicalHistory: z.string().trim().max(2000).optional(),
  examinationFindings: z.array(clinicalFindingSchema).default([]),
  generalExamination: z.string().trim().max(2000).optional(),
  diagnoses: z.array(consultationDiagnosisSchema).default([]),
  clinicalAssessment: z.string().trim().max(4000).optional(),
  treatmentPlan: z.string().trim().max(4000).optional(),
  patientAdvice: z.string().trim().max(2000).optional(),
  dietaryInstructions: z.string().trim().max(1000).optional(),
  followUpRequired: z.boolean().default(false),
  recommendedFollowUpDate: isoDateSchema.optional()
});

export const updateConsultationSchema = createConsultationSchema.partial().extend({
  status: z.enum(['draft', 'in_progress', 'signed', 'amended', 'completed', 'cancelled']).optional(),
  amendmentReason: z.string().trim().max(500).optional()
});

export const prescriptionItemSchema = z.object({
  medicineId: z.string().trim().optional(),
  medicineName: z.string().trim().min(1).max(160),
  genericName: z.string().trim().max(160).optional(),
  strength: z.string().trim().max(60).optional(),
  dosageForm: z.string().trim().max(60).optional(),
  route: z
    .enum([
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
    ])
    .default('oral'),
  dosage: z.string().trim().min(1).max(60),
  frequency: z.string().trim().min(1).max(60),
  timing: z
    .enum(['before_food', 'after_food', 'with_food', 'empty_stomach', 'bedtime', 'anytime'])
    .default('after_food'),
  durationDays: z.number().int().min(1).max(365),
  prescribedQuantity: z.number().int().min(1).max(5000).default(1),
  isSubstituteAllowed: z.boolean().default(true),
  isSos: z.boolean().default(false),
  instructions: z.string().trim().max(240).optional()
});

export const createPrescriptionSchema = z.object({
  patientId: z.string().trim().min(1),
  doctorId: z.string().trim().min(1),
  consultationId: z.string().trim().optional(),
  appointmentId: z.string().trim().optional(),
  validUntil: isoDateSchema.optional(),
  diagnosisSummary: z.string().trim().max(500).optional(),
  items: z.array(prescriptionItemSchema).min(1).max(40),
  generalInstructions: z.string().trim().max(1000).optional(),
  followUpNotes: z.string().trim().max(500).optional()
});

export const updatePrescriptionSchema = createPrescriptionSchema.partial().extend({
  status: z
    .enum(['draft', 'issued', 'partially_dispensed', 'dispensed', 'amended', 'cancelled', 'expired'])
    .optional(),
  amendmentReason: z.string().trim().max(500).optional()
});

// ============================================================================
// Billing, Invoices & Payments (All monetary amounts in integer Paise)
// ============================================================================

export const invoiceLineItemSchema = z.object({
  itemType: z.enum(['service', 'consultation', 'procedure', 'package', 'medicine', 'misc']).default('service'),
  serviceId: z.string().trim().optional(),
  medicineId: z.string().trim().optional(),
  medicineBatchId: z.string().trim().optional(),
  doctorId: z.string().trim().optional(),
  description: z.string().trim().min(1).max(200),
  hsnSacCode: z.string().trim().max(20).optional(),
  quantity: z.number().int().min(1).max(1000),
  unitPricePaise: paiseAmountSchema,
  discountType: z.enum(['none', 'flat', 'percent']).default('none'),
  discountValue: z.number().int().min(0).default(0),
  discountAmountPaise: paiseAmountSchema.default(0),
  taxRateBps: z.number().int().min(0).max(10000).default(0),
  isTaxInclusive: z.boolean().default(false)
});

export const createInvoiceSchema = z.object({
  patientId: z.string().trim().min(1),
  doctorId: z.string().trim().optional(),
  appointmentId: z.string().trim().optional(),
  consultationId: z.string().trim().optional(),
  opdTokenId: z.string().trim().optional(),
  invoiceType: z.enum(['opd', 'consultation', 'procedure', 'pharmacy', 'package', 'mixed']).default('opd'),
  dueDate: isoDateSchema.optional(),
  items: z.array(invoiceLineItemSchema).min(1).max(100),
  headerDiscountType: z.enum(['none', 'flat', 'percent']).default('none'),
  headerDiscountValue: z.number().int().min(0).default(0),
  discountReason: z.string().trim().max(240).optional(),
  notes: z.string().trim().max(500).optional()
});

export const updateInvoiceSchema = z.object({
  dueDate: isoDateSchema.optional(),
  status: z.enum(['draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void', 'voided', 'refunded']).optional(),
  notes: z.string().trim().max(500).optional()
});

export const voidInvoiceSchema = z.object({
  voidReason: z.string().trim().min(3).max(300)
});

export const recordPaymentSchema = z.object({
  invoiceId: z.string().trim().min(1).optional(),
  pharmacySaleId: z.string().trim().optional(),
  patientId: z.string().trim().min(1),
  cashSessionId: z.string().trim().optional(),
  amountPaise: positivePaiseAmountSchema,
  paymentMethod: z.enum(['cash', 'upi', 'card', 'netbanking', 'insurance', 'wallet', 'cheque']),
  referenceNumber: z.string().trim().max(120).optional(),
  transactionId: z.string().trim().max(120).optional(),
  upiId: z.string().trim().max(120).optional(),
  cardLast4: z.string().trim().regex(/^\d{4}$/).optional(),
  bankName: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(300).optional()
});

export const createRefundSchema = z.object({
  paymentId: z.string().trim().optional(),
  invoiceId: z.string().trim().optional(),
  patientId: z.string().trim().min(1),
  amountPaise: positivePaiseAmountSchema,
  refundMethod: z.enum(['cash', 'card', 'upi', 'bank_transfer', 'advance_credit']),
  reason: z.string().trim().min(3).max(300),
  referenceNumber: z.string().trim().max(120).optional()
});

// ============================================================================
// Pharmacy & Medicine Inventory Schemas
// ============================================================================

export const createMedicineSchema = z.object({
  sku: z.string().trim().min(2).max(60).toUpperCase(),
  name: z.string().trim().min(2).max(160),
  genericName: z.string().trim().min(2).max(160),
  brandName: z.string().trim().max(120).optional(),
  manufacturer: z.string().trim().max(120).optional(),
  categoryId: z.string().trim().optional(),
  dosageForm: z
    .enum(['tablet', 'capsule', 'syrup', 'injection', 'ointment', 'drops', 'inhaler', 'powder', 'consumable', 'other'])
    .default('tablet'),
  strength: z.string().trim().max(60).optional(),
  unitsPerPack: z.number().int().min(1).default(1),
  hsnCode: z.string().trim().min(2).max(20),
  barcode: z.string().trim().max(60).optional(),
  gstRatePercent: z.number().min(0).max(28).default(12),
  defaultMrpPaise: paiseAmountSchema,
  defaultSellingPricePaise: paiseAmountSchema,
  regulatorySchedule: z
    .enum(['OTC', 'Schedule_H', 'Schedule_H1', 'Schedule_X', 'Schedule_G', 'Narcotic', 'Consumable'])
    .default('OTC'),
  prescriptionRequired: z.boolean().default(false),
  trackBatches: z.boolean().default(true),
  trackExpiry: z.boolean().default(true),
  reorderLevel: z.number().int().min(0).default(10),
  reorderQuantity: z.number().int().min(0).default(50),
  storageCondition: z.string().trim().max(120).optional()
});

export const updateMedicineSchema = createMedicineSchema.partial().extend({
  status: z.enum(['active', 'discontinued', 'archived']).optional()
});

export const createMedicineBatchSchema = z.object({
  medicineId: z.string().trim().min(1),
  supplierId: z.string().trim().optional(),
  batchNumber: z.string().trim().min(1).max(60).toUpperCase(),
  manufacturedDate: isoDateSchema.optional(),
  expiryDate: isoDateSchema,
  purchasePricePaise: paiseAmountSchema,
  mrpPaise: paiseAmountSchema,
  sellingPricePaise: paiseAmountSchema,
  receivedBaseQuantity: z.number().int().min(1),
  rackLocation: z.string().trim().max(40).optional()
});

export const stockAdjustmentSchema = z.object({
  medicineId: z.string().trim().min(1),
  batchId: z.string().trim().optional(),
  movementType: z.enum(['adjustment_in', 'adjustment_out', 'expired_writeoff']),
  quantity: z.number().int().min(1),
  reason: z.string().trim().min(3).max(300)
});

// ============================================================================
// HR, Attendance, Leaves, Shifts & Payroll Schemas
// ============================================================================

export const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(2).max(40).toUpperCase(),
  userId: z.string().trim().optional(),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().max(80).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  dateOfBirth: isoDateSchema.optional(),
  mobile: mobileSchema,
  alternateMobile: mobileSchema.optional(),
  email: emailSchema.optional(),
  departmentId: z.string().trim().optional(),
  designationId: z.string().trim().optional(),
  employmentType: z.enum(['full_time', 'part_time', 'contract', 'consultant', 'intern']).default('full_time'),
  joiningDate: isoDateSchema,
  baseSalaryPaise: paiseAmountSchema.default(0),
  panNumber: panSchema.optional(),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  postalCode: postalCodeSchema.optional()
});

export const updateEmployeeSchema = createEmployeeSchema.partial().extend({
  status: z.enum(['active', 'probation', 'on_notice', 'on_leave', 'terminated', 'resigned', 'inactive']).optional()
});

export const markAttendanceSchema = z.object({
  employeeId: z.string().trim().min(1),
  attendanceDate: isoDateSchema,
  checkInAt: isoDateTimeSchema.optional(),
  checkOutAt: isoDateTimeSchema.optional(),
  status: z.enum(['present', 'absent', 'half_day', 'on_leave', 'holiday', 'week_off', 'late']),
  remarks: z.string().trim().max(300).optional()
});

export const createLeaveRequestSchema = z.object({
  employeeId: z.string().trim().min(1),
  leaveTypeId: z.string().trim().min(1),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  dayFraction: z.enum(['full_day', 'first_half', 'second_half']).default('full_day'),
  reason: z.string().trim().min(3).max(400)
});

export const reviewLeaveRequestSchema = z.object({
  status: z.enum(['approved', 'rejected', 'cancelled']),
  rejectionReason: z.string().trim().max(300).optional()
});

export const createShiftSchema = z.object({
  name: z.string().trim().min(2).max(80),
  startTime: timeHHmmSchema,
  endTime: timeHHmmSchema,
  breakMinutes: z.number().int().min(0).max(180).default(30)
});

export const generatePayrollSchema = z.object({
  payrollMonth: z.number().int().min(1).max(12),
  payrollYear: z.number().int().min(2020).max(2100),
  branchId: z.string().trim().optional(),
  notes: z.string().trim().max(400).optional()
});

// ============================================================================
// Services, Expenses, Follow-ups, Subscriptions, Support
// ============================================================================

export const createServiceSchema = z.object({
  code: z.string().trim().min(2).max(40).toUpperCase(),
  name: z.string().trim().min(2).max(160),
  category: z
    .enum([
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
    ])
    .default('consultation'),
  description: z.string().trim().max(500).optional(),
  pricePaise: paiseAmountSchema,
  taxRateBps: z.number().int().min(0).max(10000).default(0),
  durationMinutes: z.number().int().min(5).max(480).default(15)
});

export const updateServiceSchema = createServiceSchema.partial().extend({
  isActive: z.boolean().optional()
});

export const createExpenseSchema = z.object({
  categoryId: z.string().trim().optional(),
  title: z.string().trim().min(2).max(160),
  amountPaise: positivePaiseAmountSchema,
  expenseDate: isoDateSchema,
  paymentMethod: z.enum(['cash', 'bank_transfer', 'upi', 'card', 'cheque', 'petty_cash']),
  vendorName: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(400).optional()
});

export const createFollowUpSchema = z.object({
  patientId: z.string().trim().min(1),
  doctorId: z.string().trim().min(1),
  consultationId: z.string().trim().optional(),
  dueDate: isoDateSchema,
  priority: z.enum(['routine', 'important', 'urgent']).default('routine'),
  reason: z.string().trim().min(2).max(240),
  notes: z.string().trim().max(500).optional()
});

export const createSupportTicketSchema = z.object({
  category: z
    .enum(['billing', 'clinical_workflow', 'pharmacy', 'permissions', 'integration', 'bug', 'feature_request', 'other'])
    .default('other'),
  priority: z.enum(['low', 'medium', 'high', 'critical', 'urgent']).default('medium'),
  subject: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(4000)
});

// ============================================================================
// Inferred Input Types
// ============================================================================

export type PaginationQueryInput = z.infer<typeof paginationQuerySchema>;
export type DateRangeQueryInput = z.infer<typeof dateRangeQuerySchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterClinicInput = z.infer<typeof registerClinicSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
export type SearchPatientInput = z.infer<typeof searchPatientSchema>;
export type CreateDoctorInput = z.infer<typeof createDoctorSchema>;
export type UpdateDoctorInput = z.infer<typeof updateDoctorSchema>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentInput = z.infer<typeof updateAppointmentSchema>;
export type UpdateAppointmentStatusInput = z.infer<typeof updateAppointmentStatusSchema>;
export type SearchAppointmentInput = z.infer<typeof searchAppointmentSchema>;
export type CreateOpdTokenInput = z.infer<typeof createOpdTokenSchema>;
export type UpdateOpdTokenStatusInput = z.infer<typeof updateOpdTokenStatusSchema>;
export type RecordVitalsInput = z.infer<typeof recordVitalsSchema>;
export type CreateConsultationInput = z.infer<typeof createConsultationSchema>;
export type UpdateConsultationInput = z.infer<typeof updateConsultationSchema>;
export type CreatePrescriptionInput = z.infer<typeof createPrescriptionSchema>;
export type UpdatePrescriptionInput = z.infer<typeof updatePrescriptionSchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;
export type VoidInvoiceInput = z.infer<typeof voidInvoiceSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type CreateRefundInput = z.infer<typeof createRefundSchema>;
export type CreateMedicineInput = z.infer<typeof createMedicineSchema>;
export type UpdateMedicineInput = z.infer<typeof updateMedicineSchema>;
export type CreateMedicineBatchInput = z.infer<typeof createMedicineBatchSchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;
export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;
export type ReviewLeaveRequestInput = z.infer<typeof reviewLeaveRequestSchema>;
export type CreateShiftInput = z.infer<typeof createShiftSchema>;
export type GeneratePayrollInput = z.infer<typeof generatePayrollSchema>;
export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type CreateFollowUpInput = z.infer<typeof createFollowUpSchema>;
export type CreateSupportTicketInput = z.infer<typeof createSupportTicketSchema>;

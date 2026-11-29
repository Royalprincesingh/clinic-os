// ============================================================================
// Design System Tokens (Oxford Blue + Ice Blue Theme)
// ============================================================================

export const CSS_VARIABLES = {
  '--primary': '#233876',
  '--primary-hover': '#1B2C60',
  '--secondary': '#5278DC',
  '--accent': '#E6EDFC',
  '--background': '#F5F7FC',
  '--surface': '#FFFFFF',
  '--text': '#172554',
  '--muted': '#64748B',
  '--border': '#DFE5F0',
  '--success': '#15803D',
  '--warning': '#B45309',
  '--danger': '#DC2626',
  '--info': '#5278DC',
  '--radius': '12px'
} as const;

export const DESIGN_TOKENS = {
  cssVars: CSS_VARIABLES,
  colors: {
    primary: '#233876',
    primaryHover: '#1B2C60',
    secondary: '#5278DC',
    accent: '#E6EDFC',
    background: '#F5F7FC',
    surface: '#FFFFFF',
    text: '#172554',
    muted: '#64748B',
    border: '#DFE5F0',
    oxfordBlue: {
      50: '#e6edfc',
      100: '#cfdbf9',
      200: '#a3bcf3',
      300: '#7498ec',
      400: '#5278dc',
      500: '#3559b8',
      600: '#233876',
      700: '#1b2c60',
      800: '#172554',
      900: '#0f1838'
    },
    iceBlue: {
      50: '#f8faff',
      100: '#f5f7fc',
      200: '#edf2ff',
      300: '#e6edfc',
      400: '#dfe5f0',
      500: '#cbd5e1'
    },
    semantic: {
      success: '#15803d',
      successBg: '#e4f5eb',
      warning: '#b45309',
      warningBg: '#fff3dd',
      danger: '#dc2626',
      dangerBg: '#fee2e2',
      info: '#5278dc',
      infoBg: '#e7efff'
    }
  },
  spacing: {
    0: '0px',
    1: '0.25rem',
    2: '0.5rem',
    3: '0.75rem',
    4: '1rem',
    5: '1.25rem',
    6: '1.5rem',
    8: '2rem',
    10: '2.5rem',
    12: '3rem',
    sidebarWidth: '248px',
    headerHeight: '70px',
    contentMaxWidth: '1660px'
  },
  typography: {
    sans: ['Inter', 'system-ui', 'sans-serif'],
    heading: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
    mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
    sizes: {
      xs: '0.75rem',
      sm: '0.875rem',
      base: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
      '2xl': '1.5rem',
      '3xl': '1.875rem'
    },
    weights: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700
    }
  },
  radii: {
    sm: '0.5rem',
    md: '0.75rem',
    lg: '1rem',
    clinic: '12px',
    full: '9999px'
  },
  shadows: {
    panel: '0 2px 8px rgba(23, 37, 84, 0.03)',
    dropdown: '0 18px 40px rgba(23, 37, 84, 0.15)',
    toast: '0 12px 30px rgba(23, 37, 84, 0.25)'
  },
  breakpoints: {
    sm: '640px',
    md: '768px',
    lg: '1080px',
    xl: '1280px',
    '2xl': '1536px'
  },
  zIndex: {
    header: 5,
    dropdown: 9,
    sidebar: 10,
    modal: 20,
    toast: 30
  }
} as const;

// ============================================================================
// Application Constants
// ============================================================================

export const APP_INFO = {
  name: 'Clinic OS',
  tagline: 'Outpatient Clinic, OPD, Pharmacy & Billing Platform',
  supportEmail: 'support@clinicos.in'
} as const;

export const APP_PORTS = {
  api: 4000,
  clinicWeb: 5173,
  superAdmin: 5174,
  patientPortal: 5175
} as const;

export const API_CONFIG = {
  prefix: '/api/v1',
  defaultPageSize: 20,
  maxPageSize: 100,
  tenantHeader: 'x-clinic-id',
  branchHeader: 'x-branch-id',
  requestTimeoutMs: 15000
} as const;

export const CURRENCY_CONFIG = {
  code: 'INR',
  symbol: '₹',
  locale: 'en-IN',
  minorUnitName: 'paise',
  minorUnitsPerMajor: 100
} as const;

export const DATE_TIME_FORMATS = {
  displayDate: 'DD MMM YYYY',
  shortDate: 'DD/MM/YYYY',
  isoDate: 'YYYY-MM-DD',
  displayTime: 'hh:mm A',
  time24h: 'HH:mm',
  displayDateTime: 'DD MMM YYYY, hh:mm A'
} as const;

export const NUMBERING_PREFIXES = {
  uhid: 'UHID',
  appointment: 'APT',
  opdToken: 'T',
  consultation: 'CON',
  prescription: 'RX',
  invoice: 'INV',
  payment: 'PAY',
  refund: 'REF',
  pharmacySale: 'PHM',
  purchaseOrder: 'PO',
  goodsReceipt: 'GRN',
  employee: 'EMP',
  expense: 'EXP',
  supportTicket: 'TKT'
} as const;

export const UPLOAD_LIMITS = {
  maxFileSizeBytes: 10 * 1024 * 1024, // 10 MB
  allowedDocumentMimeTypes: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
} as const;

export const CLINICAL_CONSTANTS = {
  defaultSlotDurationMinutes: 15,
  followUpFreeWindowDays: 7,
  vitalsNormalRanges: {
    temperatureC: { min: 36.1, max: 37.2 },
    temperatureF: { min: 97.0, max: 99.0 },
    pulseRate: { min: 60, max: 100 },
    respiratoryRate: { min: 12, max: 20 },
    systolicBp: { min: 90, max: 120 },
    diastolicBp: { min: 60, max: 80 },
    spo2: { min: 95, max: 100 }
  }
} as const;

export const PHARMACY_CONSTANTS = {
  defaultExpiryAlertDays: 90,
  defaultReorderLevel: 10,
  defaultGstRatesPercent: [0, 5, 12, 18] as const
} as const;

// ============================================================================
// Default Settings
// ============================================================================

export const DEFAULT_BRANCH_OPERATING_HOURS = [
  { dayOfWeek: 0, isOpen: false },
  { dayOfWeek: 1, isOpen: true, openTime: '09:00', closeTime: '20:00' },
  { dayOfWeek: 2, isOpen: true, openTime: '09:00', closeTime: '20:00' },
  { dayOfWeek: 3, isOpen: true, openTime: '09:00', closeTime: '20:00' },
  { dayOfWeek: 4, isOpen: true, openTime: '09:00', closeTime: '20:00' },
  { dayOfWeek: 5, isOpen: true, openTime: '09:00', closeTime: '20:00' },
  { dayOfWeek: 6, isOpen: true, openTime: '09:00', closeTime: '17:00' }
] as const;

export const DEFAULT_CLINIC_SETTINGS = {
  scope: 'clinic' as const,
  general: {
    currency: CURRENCY_CONFIG.code,
    timezone: 'Asia/Kolkata',
    dateFormat: DATE_TIME_FORMATS.shortDate,
    timeFormat: '12h' as const,
    locale: CURRENCY_CONFIG.locale,
    financialYearStartMonth: 4
  },
  appointments: {
    defaultSlotMinutes: CLINICAL_CONSTANTS.defaultSlotDurationMinutes,
    maxAdvanceBookingDays: 60,
    allowWalkIns: true,
    allowDoubleBooking: false,
    autoCancelNoShowMinutes: 30,
    sendReminderHoursBefore: [24, 2]
  },
  clinical: {
    allowBackdatedConsultations: false,
    backdateLimitHours: 24,
    requireDiagnosisBeforeComplete: false,
    defaultPrescriptionValidityDays: 30,
    enableClinicalTemplates: true,
    showVitalsOnPrescription: true
  },
  billing: {
    taxMode: 'exclusive' as const,
    defaultGstPercent: 0,
    enableRoundOff: true,
    allowCreditBilling: true,
    requireAdvanceForProcedures: false,
    invoiceFooterNote: 'Thank you for choosing our clinic.',
    termsAndConditions: 'All disputes are subject to local jurisdiction.'
  },
  pharmacy: {
    fefoPickingEnabled: true,
    allowNegativeStock: false,
    expiryAlertDays: PHARMACY_CONSTANTS.defaultExpiryAlertDays,
    lowStockAlertEnabled: true,
    requirePrescriptionForScheduledDrugs: true
  },
  notifications: {
    enableSms: true,
    enableWhatsapp: true,
    enableEmail: true
  },
  security: {
    sessionTimeoutMinutes: 480,
    enforceTwoFactorForAdmins: false,
    passwordExpiryDays: 90,
    auditRetentionDays: 2555
  }
} as const;

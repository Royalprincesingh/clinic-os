import { clsx, type ClassValue } from 'clsx';
import dayjs from 'dayjs';
import { twMerge } from 'tailwind-merge';

// ============================================================================
// Classname Helpers
// ============================================================================

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// ============================================================================
// Currency Conversion & Money Formatting (Integer Paise <-> Rupees)
// ============================================================================

export const PAISE_PER_RUPEE = 100;

/**
 * Converts a rupee amount (e.g. 250.50) to integer paise (e.g. 25050).
 */
export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round(rupees * PAISE_PER_RUPEE);
}

/**
 * Converts integer paise (e.g. 25050) to decimal rupees (e.g. 250.5).
 */
export function paiseToRupees(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return paise / PAISE_PER_RUPEE;
}

/**
 * Formats an integer paise amount into localized currency display (default: ₹ in en-IN).
 */
export function formatPaise(
  paise: number,
  currency = 'INR',
  locale = 'en-IN',
  options?: { showDecimals?: boolean }
): string {
  const rupees = paiseToRupees(paise);
  const hasFraction = Math.abs(Math.round(paise) % PAISE_PER_RUPEE) !== 0;
  const showDecimals = options?.showDecimals ?? hasFraction;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0
  }).format(rupees);
}

export const formatMoneyFromPaise = formatPaise;

/**
 * Formats a rupee-denominated amount into localized currency display.
 */
export function formatCurrency(amount: number, currency = 'INR', locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2
  }).format(amount);
}

/**
 * Calculates GST tax amount in integer paise given taxable base in paise and rate in basis points (e.g. 1800 = 18%).
 */
export function calculateGstPaise(taxablePaise: number, taxRateBps: number): number {
  if (taxablePaise <= 0 || taxRateBps <= 0) return 0;
  return Math.round((taxablePaise * taxRateBps) / 10000);
}

// ============================================================================
// Date & Time Utilities (dayjs-based)
// ============================================================================

export function formatDate(date: string | Date, format = 'DD MMM YYYY'): string {
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.format(format) : '';
}

export function formatDateTime(date: string | Date, format = 'DD MMM YYYY, hh:mm A'): string {
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.format(format) : '';
}

export function formatTime(date: string | Date, format = 'hh:mm A'): string {
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.format(format) : '';
}

export function toISODate(date: string | Date = new Date()): string {
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : '';
}

export function startOfDayISO(date: string | Date = new Date()): string {
  return dayjs(date).startOf('day').toISOString();
}

export function endOfDayISO(date: string | Date = new Date()): string {
  return dayjs(date).endOf('day').toISOString();
}

export function isToday(date: string | Date): boolean {
  const parsed = dayjs(date);
  return parsed.isValid() && parsed.isSame(dayjs(), 'day');
}

export function isPastDate(date: string | Date): boolean {
  const parsed = dayjs(date);
  return parsed.isValid() && parsed.isBefore(dayjs(), 'day');
}

export function isExpiringSoon(expiryDate: string | Date, thresholdDays = 90): boolean {
  const parsed = dayjs(expiryDate);
  if (!parsed.isValid()) return false;
  const now = dayjs().startOf('day');
  const diffDays = parsed.startOf('day').diff(now, 'day');
  return diffDays >= 0 && diffDays <= thresholdDays;
}

export function formatRelativeDate(date: string | Date): string {
  const parsed = dayjs(date);
  if (!parsed.isValid()) return '';

  const today = dayjs().startOf('day');
  const target = parsed.startOf('day');
  const diffDays = target.diff(today, 'day');

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays > 1 && diffDays <= 7) return `In ${diffDays} days`;
  if (diffDays < -1 && diffDays >= -7) return `${Math.abs(diffDays)} days ago`;
  return parsed.format('DD MMM YYYY');
}

// ============================================================================
// Age & BMI Clinical Calculations
// ============================================================================

export interface CalculatedAge {
  years: number;
  months: number;
  days: number;
  display: string;
}

export function calculateAge(dob: string | Date, referenceDate: string | Date = new Date()): CalculatedAge {
  const birth = dayjs(dob).startOf('day');
  const ref = dayjs(referenceDate).startOf('day');

  if (!birth.isValid() || !ref.isValid() || birth.isAfter(ref)) {
    return { years: 0, months: 0, days: 0, display: '0 yrs' };
  }

  const years = ref.diff(birth, 'year');
  const afterYears = birth.add(years, 'year');
  const months = ref.diff(afterYears, 'month');
  const afterMonths = afterYears.add(months, 'month');
  const days = ref.diff(afterMonths, 'day');

  let display = `${years} yrs`;
  if (years === 0 && months > 0) {
    display = `${months} mo`;
  } else if (years === 0 && months === 0) {
    display = `${days} days`;
  } else if (years < 2) {
    display = `${years} yr ${months} mo`;
  }

  return { years, months, days, display };
}

export function calculateAgeInYears(dob: string | Date, referenceDate: string | Date = new Date()): number {
  return calculateAge(dob, referenceDate).years;
}

export function calculateBmi(weightKg: number, heightCm: number): number | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) {
    return null;
  }
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  return Math.round(bmi * 10) / 10;
}

export function getBmiCategory(bmi: number): 'underweight' | 'normal' | 'overweight' | 'obese' {
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'normal';
  if (bmi < 30) return 'overweight';
  return 'obese';
}

// ============================================================================
// Phone & Name Formatting
// ============================================================================

export function normalizePhoneNumber(phone: string, defaultCountryCode = '+91'): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  if (cleaned.length === 10) return `${defaultCountryCode}${cleaned}`;
  if (cleaned.length === 11 && cleaned.startsWith('0')) {
    return `${defaultCountryCode}${cleaned.slice(1)}`;
  }
  return `+${cleaned}`;
}

export function formatPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return phone.trim();
}

export function maskPhoneNumber(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return trimmed;
  return `${trimmed.slice(0, Math.max(0, trimmed.length - 4)).replace(/\d/g, '*')}${trimmed.slice(-4)}`;
}

export function toTitleCase(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatFullName(firstName: string, lastName?: string): string {
  return [firstName, lastName]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(' ');
}

export function formatDisplayName(name: string, title?: string): string {
  const cleanName = name.trim();
  if (!title?.trim()) return cleanName;
  const cleanTitle = title.trim();
  return cleanName.toLowerCase().startsWith(cleanTitle.toLowerCase())
    ? cleanName
    : `${cleanTitle} ${cleanName}`;
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

// ============================================================================
// Pagination & File Size Helpers
// ============================================================================

export interface NormalizedPagination {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationMetaResult {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export function normalizePagination(page = 1, limit = 20, maxLimit = 100): NormalizedPagination {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  const safeLimit =
    Number.isFinite(limit) && limit >= 1 ? Math.min(Math.floor(limit), maxLimit) : 20;
  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit
  };
}

export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMetaResult {
  const safeTotal = Math.max(0, Math.floor(total));
  const safeLimit = Math.max(1, Math.floor(limit));
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeLimit));
  const safePage = Math.min(Math.max(1, Math.floor(page)), totalPages);

  return {
    page: safePage,
    limit: safeLimit,
    total: safeTotal,
    totalPages,
    hasNextPage: safePage < totalPages,
    hasPrevPage: safePage > 1
  };
}

export function formatFileSize(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = Math.max(0, decimals);
  const units = ['B', 'KB', 'MB', 'GB', 'TB'] as const;
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  const unit = units[i] ?? 'B';
  return `${Number(value.toFixed(dm))} ${unit}`;
}

// ============================================================================
// Identifier & Sequence Number Generators (UHID, Invoice, OPD Token)
// ============================================================================

export function formatUhid(sequence: number, prefix = 'UHID'): string {
  return `${prefix}-${String(sequence).padStart(6, '0')}`;
}

export function generateSequenceCode(
  prefix: string,
  sequence: number,
  padding = 6,
  separator = '-'
): string {
  return `${prefix.toUpperCase()}${separator}${String(Math.max(0, Math.floor(sequence))).padStart(padding, '0')}`;
}

export function generateUhid(sequence: number, clinicCode?: string, prefix = 'UHID'): string {
  const padded = String(Math.max(0, Math.floor(sequence))).padStart(6, '0');
  if (clinicCode?.trim()) {
    return `${clinicCode.trim().toUpperCase()}-${prefix.toUpperCase()}-${padded}`;
  }
  return `${prefix.toUpperCase()}-${padded}`;
}

export function getIndianFinancialYear(date: string | Date = new Date()): string {
  const d = dayjs(date);
  const year = d.year();
  const month = d.month() + 1; // 1-12
  const startYear = month >= 4 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

export function generateInvoiceNumber(
  sequence: number,
  options?: {
    prefix?: string;
    branchCode?: string;
    financialYear?: string;
    padding?: number;
  }
): string {
  const prefix = (options?.prefix ?? 'INV').toUpperCase();
  const fy = options?.financialYear ?? getIndianFinancialYear();
  const padded = String(Math.max(0, Math.floor(sequence))).padStart(options?.padding ?? 5, '0');
  if (options?.branchCode?.trim()) {
    return `${prefix}-${options.branchCode.trim().toUpperCase()}-${fy}-${padded}`;
  }
  return `${prefix}-${fy}-${padded}`;
}

export function generateOpdTokenCode(sequence: number, prefix = 'T'): string {
  return `${prefix.toUpperCase()}-${String(Math.max(0, Math.floor(sequence))).padStart(3, '0')}`;
}

// ============================================================================
// Financial Calculation Engine (Integer Paise Arithmetic)
// ============================================================================

export interface InvoiceTotalsResult {
  subtotalPaise: number;
  totalDiscountPaise: number;
  taxableTotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  taxTotalPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  paidAmountPaise: number;
  advanceAppliedPaise: number;
  balanceDuePaise: number;
}

export function calculateInvoiceTotals(
  lineItems: MoneyCalculationResult[],
  options?: {
    invoiceLevelDiscountType?: 'none' | 'flat' | 'percent';
    invoiceLevelDiscountValue?: number;
    roundOffPaise?: number;
    paidAmountPaise?: number;
    advanceAppliedPaise?: number;
  }
): InvoiceTotalsResult {
  let subtotalPaise = 0;
  let totalDiscountPaise = 0;
  let taxableTotalPaise = 0;
  let cgstTotalPaise = 0;
  let sgstTotalPaise = 0;
  let igstTotalPaise = 0;
  let taxTotalPaise = 0;

  for (const item of lineItems) {
    subtotalPaise += item.grossAmountPaise;
    totalDiscountPaise += item.discountAmountPaise;
    taxableTotalPaise += item.taxableAmountPaise;
    cgstTotalPaise += item.cgstAmountPaise;
    sgstTotalPaise += item.sgstAmountPaise;
    igstTotalPaise += item.igstAmountPaise;
    taxTotalPaise += item.taxAmountPaise;
  }

  let invoiceLevelDiscount = 0;
  if (options?.invoiceLevelDiscountType === 'flat' && options.invoiceLevelDiscountValue != null) {
    invoiceLevelDiscount = Math.max(0, Math.round(options.invoiceLevelDiscountValue));
    invoiceLevelDiscount = Math.min(invoiceLevelDiscount, subtotalPaise - totalDiscountPaise);
  } else if (options?.invoiceLevelDiscountType === 'percent' && options.invoiceLevelDiscountValue != null) {
    const invoiceDiscountBps = Math.max(0, Math.min(10000, Math.round(options.invoiceLevelDiscountValue)));
    invoiceLevelDiscount = Math.round(((subtotalPaise - totalDiscountPaise) * invoiceDiscountBps) / 10000);
    invoiceLevelDiscount = Math.min(invoiceLevelDiscount, subtotalPaise - totalDiscountPaise);
  }

  totalDiscountPaise += invoiceLevelDiscount;
  const taxableTotalAfterDiscount = Math.max(0, taxableTotalPaise - invoiceLevelDiscount);
  const roundOffPaise = Math.round(options?.roundOffPaise ?? 0);
  const grandTotalPaise = Math.max(0, taxableTotalAfterDiscount + taxTotalPaise + roundOffPaise);

  const paidAmountPaise = Math.max(0, Math.round(options?.paidAmountPaise ?? 0));
  const advanceAppliedPaise = Math.max(0, Math.round(options?.advanceAppliedPaise ?? 0));
  const totalPaid = Math.min(paidAmountPaise + advanceAppliedPaise, grandTotalPaise);
  const balanceDuePaise = Math.max(0, grandTotalPaise - totalPaid);

  return {
    subtotalPaise, totalDiscountPaise, taxableTotalPaise: taxableTotalAfterDiscount,
    cgstTotalPaise, sgstTotalPaise, igstTotalPaise, taxTotalPaise, roundOffPaise,
    grandTotalPaise, paidAmountPaise, advanceAppliedPaise, balanceDuePaise
  };
}

export function validateMoneyAmounts(result: InvoiceTotalsResult): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (result.grandTotalPaise < 0) errors.push('Grand total cannot be negative');
  if (result.balanceDuePaise < 0) errors.push('Balance due cannot be negative');
  if (result.totalDiscountPaise > result.subtotalPaise) errors.push('Total discount cannot exceed subtotal');
  if (result.paidAmountPaise + result.advanceAppliedPaise > result.grandTotalPaise) {
    errors.push('Paid amount plus advance cannot exceed grand total');
  }
  return { valid: errors.length === 0, errors };
}

export interface MoneyCalculationInputs {
  quantity: number;
  unitPricePaise: number;
  discountType?: 'none' | 'flat' | 'percent';
  discountValue?: number;
  taxRateBps?: number;
  isTaxInclusive?: boolean;
  cgstRateBps?: number;
  sgstRateBps?: number;
  igstRateBps?: number;
}

export interface MoneyCalculationResult {
  quantity: number;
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
}

export function calculateLineItem(inputs: MoneyCalculationInputs): MoneyCalculationResult {
  const quantity = Math.max(0, Math.floor(inputs.quantity));
  const unitPricePaise = Math.max(0, Math.round(inputs.unitPricePaise));
  const grossAmountPaise = quantity * unitPricePaise;

  const discountType = inputs.discountType ?? 'none';
  let discountAmountPaise = 0;
  let discountValue = 0;

  if (discountType === 'flat' && inputs.discountValue != null) {
    discountValue = Math.max(0, Math.round(inputs.discountValue));
    discountAmountPaise = Math.min(discountValue, grossAmountPaise);
  } else if (discountType === 'percent' && inputs.discountValue != null) {
    discountValue = Math.max(0, Math.min(10000, Math.round(inputs.discountValue)));
    discountAmountPaise = Math.round((grossAmountPaise * discountValue) / 10000);
    discountAmountPaise = Math.min(discountAmountPaise, grossAmountPaise);
  }

  const taxableAmountPaise = Math.max(0, grossAmountPaise - discountAmountPaise);
  const isTaxInclusive = inputs.isTaxInclusive ?? false;
  const taxRateBps = Math.max(0, Math.round(inputs.taxRateBps ?? 0));
  const cgstRateBps = Math.max(0, Math.round(inputs.cgstRateBps ?? 0));
  const sgstRateBps = Math.max(0, Math.round(inputs.sgstRateBps ?? 0));
  const igstRateBps = Math.max(0, Math.round(inputs.igstRateBps ?? 0));

  let cgstAmountPaise = 0;
  let sgstAmountPaise = 0;
  let igstAmountPaise = 0;
  let taxAmountPaise = 0;

  if (taxRateBps > 0) {
    if (isTaxInclusive) {
      taxAmountPaise = Math.round((taxableAmountPaise * taxRateBps) / (10000 + taxRateBps));
    } else {
      taxAmountPaise = Math.round((taxableAmountPaise * taxRateBps) / 10000);
    }
    if (cgstRateBps > 0 || sgstRateBps > 0) {
      cgstAmountPaise = Math.round((taxableAmountPaise * cgstRateBps) / 10000);
      sgstAmountPaise = Math.round((taxableAmountPaise * sgstRateBps) / 10000);
      taxAmountPaise = cgstAmountPaise + sgstAmountPaise;
    }
    if (igstRateBps > 0) {
      igstAmountPaise = Math.round((taxableAmountPaise * igstRateBps) / 10000);
      taxAmountPaise = igstAmountPaise;
    }
  }

  const netAmountPaise = taxableAmountPaise + taxAmountPaise;

  return {
    quantity, unitPricePaise, grossAmountPaise, discountType, discountValue,
    discountAmountPaise, taxableAmountPaise, taxRateBps, cgstRateBps, sgstRateBps,
    igstRateBps, cgstAmountPaise, sgstAmountPaise, igstAmountPaise, taxAmountPaise,
    netAmountPaise, isTaxInclusive
  };
}

// ============================================================================
// Indian Currency Amount in Words (Rupees & Paise)
// ============================================================================

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function convertChunkToWords(n: number): string {
  if (n === 0) return '';
  let words = '';
  const hundreds = Math.floor(n / 100);
  const remainder = n % 100;
  if (hundreds > 0) words += `${ONES[hundreds]} Hundred`;
  if (remainder > 0) {
    if (words) words += ' ';
    if (remainder < 20) words += ONES[remainder];
    else {
      const ten = Math.floor(remainder / 10);
      const one = remainder % 10;
      words += TENS[ten];
      if (one > 0) words += ` ${ONES[one]}`;
    }
  }
  return words;
}

export function amountInWords(paise: number): string {
  if (!Number.isFinite(paise)) paise = 0;
  const totalPaise = Math.max(0, Math.round(paise));
  const rupees = Math.floor(totalPaise / PAISE_PER_RUPEE);
  const paisePart = totalPaise % PAISE_PER_RUPEE;

  const convertNumber = (n: number): string => {
    if (n === 0) return 'Zero';
    let words = '';
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const rest = n % 1000;
    if (crore > 0) words += `${convertChunkToWords(crore)} Crore`;
    if (lakh > 0) { if (words) words += ' '; words += `${convertChunkToWords(lakh)} Lakh`; }
    if (thousand > 0) { if (words) words += ' '; words += `${convertChunkToWords(thousand)} Thousand`; }
    if (rest > 0) { if (words) words += ' '; words += convertChunkToWords(rest); }
    return words || 'Zero';
  };

  let result = `${convertNumber(rupees)} Rupee${rupees !== 1 ? 's' : ''}`;
  if (paisePart > 0) result += ` and ${convertNumber(paisePart)} Paise`;
  result += ' Only';
  return result;
}

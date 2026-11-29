import dayjs from 'dayjs';

export const PAISE_PER_RUPEE = 100;

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round(rupees * PAISE_PER_RUPEE);
}

export function paiseToRupees(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return paise / PAISE_PER_RUPEE;
}

export function formatMoney(
  amountInRupees: number,
  currency = 'INR',
  locale = 'en-IN',
  options?: { maximumFractionDigits?: number; minimumFractionDigits?: number }
): string {
  const safe = Number.isFinite(amountInRupees) ? amountInRupees : 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: options?.maximumFractionDigits ?? 2
  }).format(safe);
}

export function formatPaise(
  paise: number,
  currency = 'INR',
  locale = 'en-IN',
  options?: { showDecimals?: boolean }
): string {
  const safePaise = Number.isFinite(paise) ? paise : 0;
  const rupees = paiseToRupees(safePaise);
  const hasFraction = Math.abs(Math.round(safePaise) % PAISE_PER_RUPEE) !== 0;
  const showDecimals = options?.showDecimals ?? hasFraction;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0
  }).format(rupees);
}

export function formatCompactCurrency(amountInRupees: number, currency = 'INR'): string {
  const safe = Number.isFinite(amountInRupees) ? amountInRupees : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(safe);
}

export function formatDate(date?: string | Date | null, format = 'DD MMM YYYY'): string {
  if (!date) return '—';
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.format(format) : '—';
}

export function formatDateTime(date?: string | Date | null, format = 'DD MMM YYYY, hh:mm A'): string {
  if (!date) return '—';
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.format(format) : '—';
}

export function formatTime(date?: string | Date | null, format = 'hh:mm A'): string {
  if (!date) return '—';
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.format(format) : '—';
}

export function formatRelativeDate(date?: string | Date | null): string {
  if (!date) return '—';
  const parsed = dayjs(date);
  if (!parsed.isValid()) return '—';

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

export function formatPhone(phone?: string | null): string {
  if (!phone) return '—';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return phone.trim();
}

export function getInitials(name?: string | null): string {
  if (!name?.trim()) return 'U';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function calculateAgeLabel(
  dob?: string | Date | null,
  age?: number,
  ageUnit: string = 'years'
): string {
  if (typeof age === 'number' && Number.isFinite(age)) {
    return `${age} ${ageUnit === 'years' ? 'yrs' : ageUnit}`;
  }
  if (!dob) return '—';
  const birth = dayjs(dob);
  if (!birth.isValid()) return '—';
  const years = dayjs().diff(birth, 'year');
  if (years > 0) return `${years} yrs`;
  const months = dayjs().diff(birth, 'month');
  if (months > 0) return `${months} mo`;
  const days = dayjs().diff(birth, 'day');
  return `${Math.max(0, days)} days`;
}

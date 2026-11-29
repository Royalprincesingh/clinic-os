import crypto from 'node:crypto';
import mongoose, { Types } from 'mongoose';
import { Clinic } from '../modules/branches/model.js';
import {
  NumberingSequence,
  type INumberingSequence
} from '../modules/settings/model.js';

export type SequenceEntityType = INumberingSequence['entityType'];
export type SequenceResetPolicy = INumberingSequence['resetPolicy'];

export interface SequenceGenerationOptions {
  clinicId: string | Types.ObjectId;
  branchId?: string | Types.ObjectId;
  branchCode?: string;
  entityType: SequenceEntityType;
  prefix?: string;
  suffix?: string;
  separator?: string;
  paddingLength?: number;
  resetPolicy?: SequenceResetPolicy;
  pattern?: string;
  date?: Date;
}

const DEFAULT_ENTITY_CONFIG: Record<
  SequenceEntityType,
  { prefix: string; paddingLength: number; resetPolicy: SequenceResetPolicy }
> = {
  patient_uhid: { prefix: 'UHID', paddingLength: 6, resetPolicy: 'never' },
  appointment: { prefix: 'APT', paddingLength: 5, resetPolicy: 'daily' },
  opd_token: { prefix: 'TKN', paddingLength: 3, resetPolicy: 'daily' },
  consultation: { prefix: 'CON', paddingLength: 5, resetPolicy: 'monthly' },
  prescription: { prefix: 'RX', paddingLength: 5, resetPolicy: 'financial_year' },
  invoice: { prefix: 'INV', paddingLength: 5, resetPolicy: 'financial_year' },
  payment: { prefix: 'PAY', paddingLength: 5, resetPolicy: 'financial_year' },
  refund: { prefix: 'REF', paddingLength: 5, resetPolicy: 'financial_year' },
  credit_note: { prefix: 'CN', paddingLength: 5, resetPolicy: 'financial_year' },
  debit_note: { prefix: 'DN', paddingLength: 5, resetPolicy: 'financial_year' },
  pharmacy_sale: { prefix: 'PHM', paddingLength: 5, resetPolicy: 'financial_year' },
  pharmacy_return: { prefix: 'PRN', paddingLength: 5, resetPolicy: 'financial_year' },
  purchase_order: { prefix: 'PO', paddingLength: 5, resetPolicy: 'financial_year' },
  goods_receipt: { prefix: 'GRN', paddingLength: 5, resetPolicy: 'financial_year' },
  purchase: { prefix: 'PUR', paddingLength: 5, resetPolicy: 'financial_year' },
  expense: { prefix: 'EXP', paddingLength: 5, resetPolicy: 'financial_year' },
  journal_entry: { prefix: 'JRN', paddingLength: 5, resetPolicy: 'financial_year' },
  employee: { prefix: 'EMP', paddingLength: 4, resetPolicy: 'never' }
};

function toDeterministicObjectId(value: string): Types.ObjectId {
  if (mongoose.Types.ObjectId.isValid(value)) {
    return new mongoose.Types.ObjectId(value);
  }
  const hex = crypto.createHash('sha256').update(value).digest('hex').slice(0, 24);
  return new mongoose.Types.ObjectId(hex);
}

async function resolveClinicObjectId(clinicId: string | Types.ObjectId): Promise<Types.ObjectId> {
  if (clinicId instanceof Types.ObjectId) return clinicId;
  if (mongoose.Types.ObjectId.isValid(clinicId)) {
    return new mongoose.Types.ObjectId(clinicId);
  }
  const clinic = await Clinic.findOne({ tenantId: clinicId }).select('_id').lean().catch(() => null);
  return clinic?._id ? new Types.ObjectId(String(clinic._id)) : toDeterministicObjectId(clinicId);
}

export function getResetKey(policy: SequenceResetPolicy, date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');

  switch (policy) {
    case 'daily':
      return `${year}-${month}-${day}`;
    case 'monthly':
      return `${year}-${month}`;
    case 'calendar_year':
      return `${year}`;
    case 'financial_year': {
      // Indian Financial Year: April 1 to March 31
      const fyStart = date.getUTCMonth() >= 3 ? year : year - 1;
      const fyEndShort = String((fyStart + 1) % 100).padStart(2, '0');
      return `${fyStart}-${fyEndShort}`;
    }
    case 'never':
    default:
      return 'GLOBAL';
  }
}

export function formatSequenceNumber(params: {
  prefix: string;
  suffix?: string;
  separator: string;
  paddingLength: number;
  sequence: number;
  resetPolicy: SequenceResetPolicy;
  branchCode?: string;
  pattern?: string;
  date?: Date;
}): string {
  const now = params.date ?? new Date();
  const year = String(now.getUTCFullYear());
  const yy = year.slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const fy = getResetKey('financial_year', now);
  const paddedSeq = String(params.sequence).padStart(params.paddingLength, '0');

  if (params.pattern) {
    return params.pattern
      .replace(/\{PREFIX\}/g, params.prefix)
      .replace(/\{SUFFIX\}/g, params.suffix ?? '')
      .replace(/\{BRANCH\}/g, (params.branchCode ?? '').toUpperCase())
      .replace(/\{FY\}/g, fy)
      .replace(/\{YYYY\}/g, year)
      .replace(/\{YY\}/g, yy)
      .replace(/\{MM\}/g, mm)
      .replace(/\{DD\}/g, dd)
      .replace(/\{SEQ\}/g, paddedSeq);
  }

  const parts = [params.prefix];
  if (params.branchCode) {
    parts.push(params.branchCode.toUpperCase());
  }
  if (params.resetPolicy === 'financial_year') {
    parts.push(fy);
  } else if (params.resetPolicy === 'calendar_year') {
    parts.push(year);
  } else if (params.resetPolicy === 'monthly') {
    parts.push(`${year}${mm}`);
  } else if (params.resetPolicy === 'daily') {
    parts.push(`${year}${mm}${dd}`);
  }
  parts.push(paddedSeq);
  if (params.suffix) {
    parts.push(params.suffix);
  }

  return parts.filter(Boolean).join(params.separator);
}

/**
 * Atomically generates the next sequence number for a clinic/entity.
 * Handles period rollovers (daily/monthly/FY/calendar year) atomically without duplicates.
 */
export async function generateSequenceNumber(options: SequenceGenerationOptions): Promise<{
  formatted: string;
  sequence: number;
  resetKey: string;
}> {
  const defaults = DEFAULT_ENTITY_CONFIG[options.entityType];
  const clinicObjectId = await resolveClinicObjectId(options.clinicId);
  const branchObjectId = options.branchId
    ? toDeterministicObjectId(String(options.branchId))
    : undefined;

  const prefix = (options.prefix ?? defaults.prefix).toUpperCase();
  const separator = options.separator ?? '-';
  const paddingLength = options.paddingLength ?? defaults.paddingLength;
  const resetPolicy = options.resetPolicy ?? defaults.resetPolicy;
  const now = options.date ?? new Date();
  const currentResetKey = getResetKey(resetPolicy, now);

  const filter: Record<string, unknown> = {
    clinicId: clinicObjectId,
    entityType: options.entityType,
    ...(branchObjectId ? { branchId: branchObjectId } : { branchId: { $exists: false } })
  };

  // Ensure sequence configuration document exists first (idempotent upsert)
  let seqDoc = await NumberingSequence.findOneAndUpdate(
    filter,
    {
      $setOnInsert: {
        clinicId: clinicObjectId,
        ...(branchObjectId ? { branchId: branchObjectId } : {}),
        entityType: options.entityType,
        prefix,
        ...(options.suffix ? { suffix: options.suffix.toUpperCase() } : {}),
        separator,
        paddingLength,
        currentValue: 0,
        resetPolicy,
        lastResetKey: currentResetKey,
        isActive: true
      }
    },
    { new: true, upsert: true }
  );

  const effectivePolicy = seqDoc.resetPolicy ?? resetPolicy;
  const effectiveResetKey = getResetKey(effectivePolicy, now);

  // If the period changed, atomically reset counter only if lastResetKey hasn't already been updated
  if (effectivePolicy !== 'never' && seqDoc.lastResetKey !== effectiveResetKey) {
    const resetAttempt = await NumberingSequence.findOneAndUpdate(
      {
        _id: seqDoc._id,
        lastResetKey: { $ne: effectiveResetKey }
      },
      {
        $set: { currentValue: 1, lastResetKey: effectiveResetKey }
      },
      { new: true }
    );

    if (resetAttempt) {
      seqDoc = resetAttempt;
      return {
        formatted: formatSequenceNumber({
          prefix: seqDoc.prefix,
          suffix: seqDoc.suffix,
          separator: seqDoc.separator,
          paddingLength: seqDoc.paddingLength,
          sequence: seqDoc.currentValue,
          resetPolicy: effectivePolicy,
          branchCode: options.branchCode,
          pattern: options.pattern,
          date: now
        }),
        sequence: seqDoc.currentValue,
        resetKey: effectiveResetKey
      };
    }
  }

  // Standard atomic increment
  seqDoc = (await NumberingSequence.findOneAndUpdate(
    { _id: seqDoc._id },
    {
      $inc: { currentValue: 1 },
      $set: { lastResetKey: effectiveResetKey }
    },
    { new: true }
  ))!;

  return {
    formatted: formatSequenceNumber({
      prefix: seqDoc.prefix,
      suffix: seqDoc.suffix,
      separator: seqDoc.separator,
      paddingLength: seqDoc.paddingLength,
      sequence: seqDoc.currentValue,
      resetPolicy: effectivePolicy,
      branchCode: options.branchCode,
      pattern: options.pattern,
      date: now
    }),
    sequence: seqDoc.currentValue,
    resetKey: effectiveResetKey
  };
}

export async function generateUhid(
  clinicId: string | Types.ObjectId,
  options?: Partial<Omit<SequenceGenerationOptions, 'clinicId' | 'entityType'>>
): Promise<string> {
  const result = await generateSequenceNumber({
    clinicId,
    entityType: 'patient_uhid',
    ...options
  });
  return result.formatted;
}

export async function generateInvoiceNumber(
  clinicId: string | Types.ObjectId,
  branchId?: string | Types.ObjectId,
  options?: Partial<Omit<SequenceGenerationOptions, 'clinicId' | 'branchId' | 'entityType'>>
): Promise<string> {
  const result = await generateSequenceNumber({
    clinicId,
    branchId,
    entityType: 'invoice',
    ...options
  });
  return result.formatted;
}

export async function generateAppointmentNumber(
  clinicId: string | Types.ObjectId,
  branchId?: string | Types.ObjectId
): Promise<string> {
  const result = await generateSequenceNumber({
    clinicId,
    branchId,
    entityType: 'appointment'
  });
  return result.formatted;
}

export async function generateOpdToken(
  clinicId: string | Types.ObjectId,
  branchId?: string | Types.ObjectId
): Promise<{ tokenNumber: string; sequence: number }> {
  const result = await generateSequenceNumber({
    clinicId,
    branchId,
    entityType: 'opd_token'
  });
  return { tokenNumber: result.formatted, sequence: result.sequence };
}

export async function generatePaymentNumber(
  clinicId: string | Types.ObjectId,
  branchId?: string | Types.ObjectId
): Promise<string> {
  const result = await generateSequenceNumber({
    clinicId,
    branchId,
    entityType: 'payment'
  });
  return result.formatted;
}

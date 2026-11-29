import crypto from 'node:crypto';
import type { Request } from 'express';
import mongoose, { Types } from 'mongoose';
import {
  AuditLog,
  type AuditAction,
  type IAuditChange,
  type IAuditLog
} from '../modules/audit-logs/model.js';
import { Clinic } from '../modules/branches/model.js';
import { auditFileLogger, getRequestLogContext, logger } from './logger.js';

export interface AuditLogInput {
  clinicId: string | Types.ObjectId;
  branchId?: string | Types.ObjectId;
  actorId?: string | Types.ObjectId;
  actorNameSnapshot?: string;
  actorRoleSnapshot?: string;
  actorType?: 'user' | 'system' | 'api_key' | 'webhook';
  module: string;
  resourceType: string;
  resourceId?: string | Types.ObjectId;
  resourceIdentifier?: string;
  action: AuditAction;
  summary: string;
  changes?: IAuditChange[];
  previousSnapshot?: Record<string, unknown>;
  newSnapshot?: Record<string, unknown>;
  requestContext?: {
    requestId?: string;
    ipAddress?: string;
    userAgent?: string;
    httpMethod?: string;
    endpoint?: string;
  };
  severity?: 'info' | 'warning' | 'critical';
  isComplianceRelevant?: boolean;
  expiresAt?: Date;
}

const SENSITIVE_AUDIT_KEYS = new Set([
  'password',
  'passwordHash',
  'refreshToken',
  'accessToken',
  'tokenHash',
  'secret',
  'twoFactorSecret',
  'twoFactorBackupCodes'
]);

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
    return new Types.ObjectId(clinicId);
  }
  const clinic = await Clinic.findOne({ tenantId: clinicId }).select('_id').lean().catch(() => null);
  return clinic?._id ? new Types.ObjectId(String(clinic._id)) : toDeterministicObjectId(clinicId);
}

function sanitizeSnapshot(obj?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!obj) return undefined;
  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    sanitized[key] = SENSITIVE_AUDIT_KEYS.has(key) ? '[REDACTED]' : val;
  }
  return sanitized;
}

export function diffAuditFields(
  previous: Record<string, unknown>,
  next: Record<string, unknown>,
  fields?: string[]
): IAuditChange[] {
  const keys = fields ?? Array.from(new Set([...Object.keys(previous), ...Object.keys(next)]));
  const changes: IAuditChange[] = [];

  for (const key of keys) {
    if (SENSITIVE_AUDIT_KEYS.has(key)) continue;
    const oldValue = previous[key];
    const newValue = next[key];
    if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
      changes.push({ field: key, oldValue, newValue });
    }
  }

  return changes;
}

export async function createAuditLog(input: AuditLogInput): Promise<IAuditLog | null> {
  try {
    const clinicObjectId = await resolveClinicObjectId(input.clinicId);
    const reqCtx = getRequestLogContext();

    const doc = await AuditLog.create({
      clinicId: clinicObjectId,
      branchId: input.branchId ? toDeterministicObjectId(String(input.branchId)) : undefined,
      actorId: input.actorId ? toDeterministicObjectId(String(input.actorId)) : undefined,
      actorNameSnapshot: input.actorNameSnapshot,
      actorRoleSnapshot: input.actorRoleSnapshot,
      actorType: input.actorType ?? (input.actorId ? 'user' : 'system'),
      module: input.module.toLowerCase(),
      resourceType: input.resourceType,
      resourceId: input.resourceId ? toDeterministicObjectId(String(input.resourceId)) : undefined,
      resourceIdentifier: input.resourceIdentifier,
      action: input.action,
      summary: input.summary,
      changes: input.changes ?? [],
      previousSnapshot: sanitizeSnapshot(input.previousSnapshot),
      newSnapshot: sanitizeSnapshot(input.newSnapshot),
      requestContext: {
        requestId: input.requestContext?.requestId ?? reqCtx?.requestId,
        ipAddress: input.requestContext?.ipAddress,
        userAgent: input.requestContext?.userAgent,
        httpMethod: input.requestContext?.httpMethod,
        endpoint: input.requestContext?.endpoint
      },
      severity: input.severity ?? 'info',
      isComplianceRelevant: input.isComplianceRelevant ?? false,
      occurredAt: new Date(),
      expiresAt: input.expiresAt,
      createdBy: input.actorId ? toDeterministicObjectId(String(input.actorId)) : undefined
    });

    auditFileLogger.info({
      auditId: String(doc._id),
      clinicId: String(clinicObjectId),
      module: input.module,
      resourceType: input.resourceType,
      action: input.action,
      summary: input.summary,
      requestId: input.requestContext?.requestId ?? reqCtx?.requestId
    });

    return doc;
  } catch (error) {
    // Audit persistence should never crash the primary clinical/operational flow
    logger.error(
      { err: error, module: input.module, action: input.action, resourceType: input.resourceType },
      'Failed to persist audit log entry'
    );
    return null;
  }
}

export async function recordAuditFromRequest(
  req: Request,
  params: Omit<
    AuditLogInput,
    'clinicId' | 'branchId' | 'actorId' | 'actorNameSnapshot' | 'actorRoleSnapshot' | 'requestContext'
  > & {
    clinicId?: string | Types.ObjectId;
    branchId?: string | Types.ObjectId;
  }
): Promise<IAuditLog | null> {
  const clinicId = params.clinicId ?? req.clinicId ?? req.tenantId;
  if (!clinicId) {
    logger.warn({ path: req.originalUrl }, 'Skipped audit log: missing clinicId');
    return null;
  }

  return createAuditLog({
    ...params,
    clinicId,
    branchId: params.branchId ?? req.branchId,
    actorId: req.actor?.userId,
    actorNameSnapshot: req.actor?.name,
    actorRoleSnapshot: req.actor?.role,
    requestContext: {
      requestId: req.requestId,
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
      httpMethod: req.method,
      endpoint: req.originalUrl
    }
  });
}

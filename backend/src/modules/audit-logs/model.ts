import mongoose, { Schema, Document, Types } from 'mongoose';

export type AuditAction =
  | 'create'
  | 'read'
  | 'update'
  | 'delete'
  | 'soft_delete'
  | 'restore'
  | 'status_change'
  | 'approve'
  | 'reject'
  | 'print'
  | 'export'
  | 'login'
  | 'logout'
  | 'permission_change';

export interface IAuditChange {
  field: string;
  oldValue?: unknown;
  newValue?: unknown;
}

export interface IAuditLog extends Document {
  clinicId: Types.ObjectId;
  branchId?: Types.ObjectId;
  actorId?: Types.ObjectId;
  actorNameSnapshot?: string;
  actorRoleSnapshot?: string;
  actorType: 'user' | 'system' | 'api_key' | 'webhook';
  module: string;
  resourceType: string;
  resourceId?: Types.ObjectId;
  resourceIdentifier?: string;
  action: AuditAction;
  summary: string;
  changes: IAuditChange[];
  previousSnapshot?: Record<string, unknown>;
  newSnapshot?: Record<string, unknown>;
  requestContext?: {
    requestId?: string;
    ipAddress?: string;
    userAgent?: string;
    httpMethod?: string;
    endpoint?: string;
  };
  severity: 'info' | 'warning' | 'critical';
  isComplianceRelevant: boolean;
  occurredAt: Date;
  expiresAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    actorNameSnapshot: { type: String, trim: true },
    actorRoleSnapshot: { type: String, trim: true },
    actorType: { type: String, required: true, enum: ['user', 'system', 'api_key', 'webhook'], default: 'user' },
    module: { type: String, required: true, trim: true, lowercase: true },
    resourceType: { type: String, required: true, trim: true },
    resourceId: { type: Schema.Types.ObjectId },
    resourceIdentifier: { type: String, trim: true },
    action: {
      type: String,
      required: true,
      enum: [
        'create',
        'read',
        'update',
        'delete',
        'soft_delete',
        'restore',
        'status_change',
        'approve',
        'reject',
        'print',
        'export',
        'login',
        'logout',
        'permission_change',
      ],
    },
    summary: { type: String, required: true, trim: true },
    changes: [
      {
        field: { type: String, required: true, trim: true },
        oldValue: { type: Schema.Types.Mixed },
        newValue: { type: Schema.Types.Mixed },
      },
    ],
    previousSnapshot: { type: Schema.Types.Mixed },
    newSnapshot: { type: Schema.Types.Mixed },
    requestContext: {
      requestId: { type: String, trim: true },
      ipAddress: { type: String, trim: true },
      userAgent: { type: String, trim: true },
      httpMethod: { type: String, trim: true, uppercase: true },
      endpoint: { type: String, trim: true },
    },
    severity: { type: String, required: true, enum: ['info', 'warning', 'critical'], default: 'info' },
    isComplianceRelevant: { type: Boolean, default: false },
    occurredAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

AuditLogSchema.index({ clinicId: 1, occurredAt: -1 });
AuditLogSchema.index({ clinicId: 1, module: 1, resourceType: 1, resourceId: 1, occurredAt: -1 });
AuditLogSchema.index({ clinicId: 1, actorId: 1, occurredAt: -1 });
AuditLogSchema.index({ clinicId: 1, severity: 1, isComplianceRelevant: 1, occurredAt: -1 });
AuditLogSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, partialFilterExpression: { expiresAt: { $exists: true } } });
AuditLogSchema.index({ summary: 'text', resourceIdentifier: 'text', actorNameSnapshot: 'text', module: 'text' });

export const AuditLog = (mongoose.models.AuditLog as mongoose.Model<IAuditLog>) || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
export const AuditLogModel = AuditLog;

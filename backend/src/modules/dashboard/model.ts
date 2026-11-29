import mongoose, { Schema, type Model } from 'mongoose';
import { applyTenantIndexes, tenantScopeSchemaFields } from '../../shared/baseSchema.js';
import type { DashboardSnapshotDocument } from './types.js';

const dashboardSnapshotSchema = new Schema<DashboardSnapshotDocument>(
  {
    ...tenantScopeSchemaFields,
    snapshotDate: { type: String, required: true, index: true },
    summary: {
      registeredPatients: { type: Number, default: 0 },
      appointmentsToday: { type: Number, default: 0 },
      waitingNow: { type: Number, default: 0 },
      completedToday: { type: Number, default: 0 },
      collectionsToday: { type: Number, default: 0 },
      outstandingDues: { type: Number, default: 0 }
    }
  },
  { timestamps: true }
);

dashboardSnapshotSchema.index({ tenantId: 1, branchId: 1, snapshotDate: 1 }, { unique: true });
applyTenantIndexes(dashboardSnapshotSchema);

export const DashboardSnapshotModel: Model<DashboardSnapshotDocument> =
  (mongoose.models.DashboardSnapshot as Model<DashboardSnapshotDocument> | undefined) ??
  mongoose.model<DashboardSnapshotDocument>('DashboardSnapshot', dashboardSnapshotSchema);

import mongoose, { Schema, type Model } from 'mongoose';
import { applyTenantIndexes, tenantScopeSchemaFields } from '../../shared/baseSchema.js';
import type { SavedReportDocument } from './types.js';

const savedReportSchema = new Schema<SavedReportDocument>(
  {
    ...tenantScopeSchemaFields,
    reportType: {
      type: String,
      enum: ['revenue', 'appointments', 'pharmacy', 'expenses', 'attendance'],
      required: true
    },
    title: { type: String, required: true, trim: true },
    dateFrom: { type: Date, required: true },
    dateTo: { type: Date, required: true },
    status: { type: String, enum: ['queued', 'ready', 'failed'], default: 'ready' },
    fileUrl: { type: String }
  },
  { timestamps: true }
);

applyTenantIndexes(savedReportSchema);

export const SavedReportModel: Model<SavedReportDocument> =
  (mongoose.models.SavedReport as Model<SavedReportDocument> | undefined) ??
  mongoose.model<SavedReportDocument>('SavedReport', savedReportSchema);

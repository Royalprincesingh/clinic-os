import mongoose, { Schema, type Model } from 'mongoose';
import { applyTenantIndexes, tenantScopeSchemaFields } from '../../shared/baseSchema.js';
import type { UserDocument } from './types.js';

const userSchema = new Schema<UserDocument>(
  {
    ...tenantScopeSchemaFields,
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    mobile: { type: String, required: true, trim: true },
    role: { type: String, required: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date }
  },
  { timestamps: true }
);

userSchema.index({ tenantId: 1, email: 1 }, { unique: true });
applyTenantIndexes(userSchema);

export const UserModel: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument> | undefined) ??
  mongoose.model<UserDocument>('User', userSchema);

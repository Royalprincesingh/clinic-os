import { ClinicSettingsModel } from './model.js';
import type { UpdateSettingsDto } from './types.js';

export class SettingsService {
  async get(tenantId: string, branchId: string) {
    const existing = await ClinicSettingsModel.findOne({ tenantId, branchId, archivedAt: null }).lean();
    if (existing) return existing;
    return ClinicSettingsModel.create({ tenantId, branchId, clinicDisplayName: 'Clinic OS Workspace' });
  }

  async update(tenantId: string, branchId: string, input: UpdateSettingsDto, actorId?: string) {
    return ClinicSettingsModel.findOneAndUpdate(
      { tenantId, branchId },
      { $set: { ...input, updatedBy: actorId }, $setOnInsert: { tenantId, branchId, createdBy: actorId } },
      { upsert: true, new: true, runValidators: true }
    ).lean();
  }
}

export const settingsService = new SettingsService();

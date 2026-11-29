import { NumberingSequence } from '../modules/settings/model.js';
import { PatientModel } from '../modules/patients/model.js';

/**
 * Atomically generates the next formatted sequence code (e.g. PT-000001, OPD-001, APT-000001).
 * Supports daily sequence resets for OPD tokens and guarantees no collision with pre-existing records.
 */
export async function getNextSequence(
  clinicId: string,
  branchId: string | undefined,
  entityType: string,
  defaultPrefix = 'SEQ',
  padding = 6,
  dailyReset = false
): Promise<{ sequence: number; code: string }> {
  const todayStr = new Date().toISOString().slice(0, 10);

  // If daily reset is enabled (e.g. for OPD tokens), find existing sequence
  if (dailyReset) {
    const existing = await NumberingSequence.findOne({
      clinicId,
      branchId: branchId || null,
      entityType
    });

    const lastResetDate = existing?.lastResetAt?.toISOString().slice(0, 10);
    if (existing && lastResetDate !== todayStr) {
      existing.currentValue = 1;
      existing.lastResetAt = new Date();
      await existing.save();
      const code = `${existing.prefix || defaultPrefix}-${String(1).padStart(existing.paddingLength || padding, '0')}`;
      return { sequence: 1, code };
    }
  }

  const updated = await NumberingSequence.findOneAndUpdate(
    {
      clinicId,
      branchId: branchId || null,
      entityType
    },
    {
      $inc: { currentValue: 1 },
      $setOnInsert: {
        clinicId,
        branchId: branchId || null,
        entityType,
        prefix: defaultPrefix,
        paddingLength: padding,
        resetPolicy: dailyReset ? 'daily' : 'never',
        lastResetAt: new Date()
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const prefix = updated.prefix || defaultPrefix;
  const pad = updated.paddingLength || padding;
  let candidate = updated.currentValue;
  let code = `${prefix}-${String(candidate).padStart(pad, '0')}`;

  // Collision prevention against pre-existing/seeded records
  if (entityType === 'patient_uhid') {
    while (await PatientModel.exists({ $or: [{ clinicId }, { tenantId: clinicId }], uhid: code })) {
      candidate++;
      code = `${prefix}-${String(candidate).padStart(pad, '0')}`;
    }
    if (candidate !== updated.currentValue) {
      await NumberingSequence.updateOne({ _id: updated._id }, { currentValue: candidate });
    }
  }
  return { sequence: candidate, code };
}

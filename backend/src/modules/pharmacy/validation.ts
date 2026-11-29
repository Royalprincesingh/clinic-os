import { z } from 'zod';

export const createPharmacySaleSchema = z.object({
  patientId: z.string().trim().optional(),
  prescriptionId: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        inventoryItemId: z.string().trim().min(1),
        medicineName: z.string().trim().min(1).max(160),
        batchNumber: z.string().trim().max(60).optional(),
        quantity: z.number().int().min(1).max(1000),
        unitPrice: z.number().min(0)
      })
    )
    .min(1)
    .max(50)
});

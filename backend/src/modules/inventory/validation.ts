import { z } from 'zod';

export const createInventoryItemSchema = z.object({
  sku: z.string().trim().min(2).max(60).toUpperCase(),
  name: z.string().trim().min(2).max(160),
  genericName: z.string().trim().max(160).optional(),
  category: z.enum(['medicine', 'consumable', 'equipment', 'other']).default('medicine'),
  unit: z.string().trim().min(1).max(30).default('strip'),
  batchNumber: z.string().trim().max(60).optional(),
  expiryDate: z.string().datetime().optional(),
  stockQuantity: z.number().int().min(0),
  reorderLevel: z.number().int().min(0).default(10),
  purchasePrice: z.number().min(0),
  sellingPrice: z.number().min(0)
});

export const updateInventoryItemSchema = createInventoryItemSchema.partial();

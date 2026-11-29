import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface InventoryItemDocument extends TenantScopedDocumentFields {
  sku: string;
  name: string;
  genericName?: string;
  category: 'medicine' | 'consumable' | 'equipment' | 'other';
  unit: string;
  batchNumber?: string;
  expiryDate?: Date;
  stockQuantity: number;
  reorderLevel: number;
  purchasePrice: number;
  sellingPrice: number;
}

export interface CreateInventoryItemDto {
  sku: string;
  name: string;
  genericName?: string;
  category?: InventoryItemDocument['category'];
  unit?: string;
  batchNumber?: string;
  expiryDate?: string;
  stockQuantity: number;
  reorderLevel?: number;
  purchasePrice: number;
  sellingPrice: number;
}

export type UpdateInventoryItemDto = Partial<CreateInventoryItemDto>;

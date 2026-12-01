import mongoose, { Schema, Document, Types } from 'mongoose';

const paiseField = (required = true, min = 0) => ({
  type: Number,
  required,
  min,
  default: required ? 0 : undefined,
  validate: {
    validator: (v: number) => v === undefined || v === null || Number.isInteger(v),
    message: 'Monetary amount must be an integer in paise (minor currency unit)',
  },
});

export interface IMedicineCategory extends Document {
  clinicId: Types.ObjectId;
  name: string;
  code: string;
  parentCategoryId?: Types.ObjectId;
  description?: string;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MedicineCategorySchema = new Schema<IMedicineCategory>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    parentCategoryId: { type: Schema.Types.ObjectId, ref: 'MedicineCategory' },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

MedicineCategorySchema.index({ clinicId: 1, code: 1 }, { unique: true });
MedicineCategorySchema.index({ clinicId: 1, isActive: 1 });

export interface IMedicineUnit extends Document {
  clinicId: Types.ObjectId;
  name: string;
  shortCode: string;
  baseUnitName: string;
  conversionFactor: number;
  allowFractional: boolean;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MedicineUnitSchema = new Schema<IMedicineUnit>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
    name: { type: String, required: true, trim: true },
    shortCode: { type: String, required: true, trim: true, uppercase: true },
    baseUnitName: { type: String, required: true, trim: true },
    conversionFactor: { type: Number, required: true, min: 1, default: 1 },
    allowFractional: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

MedicineUnitSchema.index({ clinicId: 1, shortCode: 1 }, { unique: true });

export interface IMedicine extends Document {
  clinicId: Types.ObjectId;
  sku: string;
  name: string;
  genericName: string;
  brandName?: string;
  manufacturer?: string;
  categoryId?: Types.ObjectId;
  dosageForm: 'tablet' | 'capsule' | 'syrup' | 'injection' | 'ointment' | 'drops' | 'inhaler' | 'powder' | 'consumable' | 'other';
  strength?: string;
  baseUnitId: Types.ObjectId;
  purchaseUnitId?: Types.ObjectId;
  unitsPerPack: number;
  packConversionFactor: number;
  hsnCode: string;
  barcode?: string;
  gstRatePercent: number;
  defaultMrpPaise: number; // Stored in paise
  defaultSellingPricePaise: number; // Stored in paise
  regulatorySchedule: 'OTC' | 'Schedule_H' | 'Schedule_H1' | 'Schedule_X' | 'Schedule_G' | 'Narcotic' | 'Consumable';
  prescriptionRequired: boolean;
  trackBatches: boolean;
  trackExpiry: boolean;
  reorderLevel: number;
  reorderQuantity: number;
  storageCondition?: string;
  status: 'active' | 'discontinued' | 'archived';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MedicineSchema = new Schema<IMedicine>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
    sku: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    genericName: { type: String, required: true, trim: true },
    brandName: { type: String, trim: true },
    manufacturer: { type: String, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'MedicineCategory' },
    dosageForm: {
      type: String,
      required: true,
      enum: ['tablet', 'capsule', 'syrup', 'injection', 'ointment', 'drops', 'inhaler', 'powder', 'consumable', 'other'],
    },
    strength: { type: String, trim: true },
    baseUnitId: { type: Schema.Types.ObjectId, ref: 'MedicineUnit', required: true },
    purchaseUnitId: { type: Schema.Types.ObjectId, ref: 'MedicineUnit' },
    unitsPerPack: { type: Number, required: true, min: 1, default: 1 },
    packConversionFactor: { type: Number, required: true, min: 1, default: 1 },
    hsnCode: { type: String, required: true, trim: true },
    barcode: { type: String, trim: true },
    gstRatePercent: { type: Number, required: true, default: 12, min: 0, max: 100 },
    defaultMrpPaise: paiseField(true, 0),
    defaultSellingPricePaise: paiseField(true, 0),
    regulatorySchedule: {
      type: String,
      required: true,
      enum: ['OTC', 'Schedule_H', 'Schedule_H1', 'Schedule_X', 'Schedule_G', 'Narcotic', 'Consumable'],
      default: 'OTC',
    },
    prescriptionRequired: { type: Boolean, default: false },
    trackBatches: { type: Boolean, default: true },
    trackExpiry: { type: Boolean, default: true },
    reorderLevel: { type: Number, required: true, default: 10, min: 0 },
    reorderQuantity: { type: Number, required: true, default: 50, min: 0 },
    storageCondition: { type: String, trim: true },
    status: { type: String, required: true, enum: ['active', 'discontinued', 'archived'], default: 'active' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

MedicineSchema.index({ clinicId: 1, sku: 1 }, { unique: true });
MedicineSchema.index({ clinicId: 1, barcode: 1 }, { sparse: true });
MedicineSchema.index({ clinicId: 1, status: 1, categoryId: 1 });
MedicineSchema.index({ name: 'text', genericName: 'text', brandName: 'text', sku: 'text', barcode: 'text' });

export interface IMedicineBatch extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  medicineId: Types.ObjectId;
  supplierId?: Types.ObjectId;
  goodsReceiptId?: Types.ObjectId;
  batchNumber: string;
  manufacturedDate?: Date;
  expiryDate: Date;
  purchasePricePaise: number; // Stored in paise
  mrpPaise: number; // Stored in paise
  sellingPricePaise: number; // Stored in paise
  receivedBaseQuantity: number;
  availableBaseQuantity: number;
  reservedBaseQuantity: number;
  rackLocation?: string;
  status: 'active' | 'quarantined' | 'expired' | 'exhausted' | 'recalled';
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MedicineBatchSchema = new Schema<IMedicineBatch>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier' },
    goodsReceiptId: { type: Schema.Types.ObjectId, ref: 'GoodsReceipt' },
    batchNumber: { type: String, required: true, trim: true, uppercase: true },
    manufacturedDate: { type: Date },
    expiryDate: { type: Date, required: true },
    purchasePricePaise: paiseField(true, 0),
    mrpPaise: paiseField(true, 0),
    sellingPricePaise: paiseField(true, 0),
    receivedBaseQuantity: { type: Number, required: true, min: 0 },
    availableBaseQuantity: { type: Number, required: true, min: 0 },
    reservedBaseQuantity: { type: Number, required: true, default: 0, min: 0 },
    rackLocation: { type: String, trim: true },
    status: { type: String, required: true, enum: ['active', 'quarantined', 'expired', 'exhausted', 'recalled'], default: 'active' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

MedicineBatchSchema.index({ clinicId: 1, branchId: 1, medicineId: 1, batchNumber: 1 }, { unique: true });
MedicineBatchSchema.index({ clinicId: 1, branchId: 1, medicineId: 1, expiryDate: 1, status: 1 });

export interface IInventoryBalance extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  medicineId: Types.ObjectId;
  onHandBaseQuantity: number;
  reservedBaseQuantity: number;
  availableBaseQuantity: number;
  valuationPaise: number; // Stored in paise
  lastMovementAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InventoryBalanceSchema = new Schema<IInventoryBalance>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true },
    onHandBaseQuantity: { type: Number, required: true, default: 0, min: 0 },
    reservedBaseQuantity: { type: Number, required: true, default: 0, min: 0 },
    availableBaseQuantity: { type: Number, required: true, default: 0, min: 0 },
    valuationPaise: paiseField(true, 0),
    lastMovementAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

InventoryBalanceSchema.index({ clinicId: 1, branchId: 1, medicineId: 1 }, { unique: true });
InventoryBalanceSchema.index({ clinicId: 1, branchId: 1, availableBaseQuantity: 1 });

export interface IStockMovement extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  medicineId: Types.ObjectId;
  batchId?: Types.ObjectId;
  movementType: 'purchase_in' | 'sale_out' | 'sale_return_in' | 'purchase_return_out' | 'adjustment_in' | 'adjustment_out' | 'transfer_in' | 'transfer_out' | 'expired_writeoff';
  quantityDelta: number;
  balanceAfter: number;
  unitCostPaise: number; // Stored in paise
  referenceType?: 'GoodsReceipt' | 'PharmacySale' | 'PharmacyReturn' | 'PurchaseReturn' | 'ManualAdjustment' | 'StockTransfer' | 'Invoice';
  referenceId?: Types.ObjectId;
  returnOfMovementId?: Types.ObjectId;
  returnRequestId?: string;
  reason?: string;
  movementDate: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StockMovementSchema = new Schema<IStockMovement>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'MedicineBatch' },
    movementType: {
      type: String,
      required: true,
      enum: [
        'purchase_in',
        'sale_out',
        'sale_return_in',
        'purchase_return_out',
        'adjustment_in',
        'adjustment_out',
        'transfer_in',
        'transfer_out',
        'expired_writeoff',
      ],
    },
    quantityDelta: { type: Number, required: true },
    balanceAfter: { type: Number, required: true, min: 0 },
    unitCostPaise: paiseField(true, 0),
    referenceType: {
      type: String,
      enum: ['GoodsReceipt', 'PharmacySale', 'PharmacyReturn', 'PurchaseReturn', 'ManualAdjustment', 'StockTransfer', 'Invoice'],
    },
    referenceId: { type: Schema.Types.ObjectId },
    returnOfMovementId: { type: Schema.Types.ObjectId, ref: 'StockMovement' },
    returnRequestId: { type: String },
    reason: { type: String, trim: true },
    movementDate: { type: Date, required: true, default: Date.now },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

StockMovementSchema.index({ clinicId: 1, branchId: 1, medicineId: 1, movementDate: -1 });
StockMovementSchema.index({ clinicId: 1, referenceType: 1, referenceId: 1 });
StockMovementSchema.index({clinicId:1,branchId:1,returnRequestId:1},{unique:true,partialFilterExpression:{returnRequestId:{$type:'string'}}});

export const MedicineCategory =
  (mongoose.models.MedicineCategory as mongoose.Model<IMedicineCategory>) ||
  mongoose.model<IMedicineCategory>('MedicineCategory', MedicineCategorySchema);
export const MedicineUnit =
  (mongoose.models.MedicineUnit as mongoose.Model<IMedicineUnit>) || mongoose.model<IMedicineUnit>('MedicineUnit', MedicineUnitSchema);
export const Medicine = (mongoose.models.Medicine as mongoose.Model<IMedicine>) || mongoose.model<IMedicine>('Medicine', MedicineSchema);
export const MedicineBatch =
  (mongoose.models.MedicineBatch as mongoose.Model<IMedicineBatch>) || mongoose.model<IMedicineBatch>('MedicineBatch', MedicineBatchSchema);
export const InventoryBalance =
  (mongoose.models.InventoryBalance as mongoose.Model<IInventoryBalance>) ||
  mongoose.model<IInventoryBalance>('InventoryBalance', InventoryBalanceSchema);
export const StockMovement =
  (mongoose.models.StockMovement as mongoose.Model<IStockMovement>) || mongoose.model<IStockMovement>('StockMovement', StockMovementSchema);
export const InventoryItemModel = Medicine;
export const MedicineModel = Medicine;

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

export interface IPharmacySale extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  saleNumber: string;
  patientId?: Types.ObjectId;
  walkInName?: string;
  walkInMobile?: string;
  prescriptionId?: Types.ObjectId;
  doctorId?: Types.ObjectId;
  invoiceId?: Types.ObjectId;
  saleDate: Date;
  subtotalPaise: number; // Stored in paise
  discountPaise: number; // Stored in paise
  taxPaise: number; // Stored in paise
  roundOffPaise: number; // Stored in paise
  totalPaise: number; // Stored in paise
  paidPaise: number; // Stored in paise
  balancePaise: number; // Stored in paise
  paymentStatus: 'unpaid' | 'partial' | 'paid' | 'refunded';
  status: 'draft' | 'completed' | 'partially_returned' | 'returned' | 'cancelled';
  dispensedBy: Types.ObjectId;
  notes?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PharmacySaleSchema = new Schema<IPharmacySale>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    saleNumber: { type: String, required: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient' },
    walkInName: { type: String, trim: true },
    walkInMobile: { type: String, trim: true },
    prescriptionId: { type: Schema.Types.ObjectId, ref: 'Prescription' },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor' },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    saleDate: { type: Date, required: true, default: Date.now },
    subtotalPaise: paiseField(true, 0),
    discountPaise: paiseField(true, 0),
    taxPaise: paiseField(true, 0),
    roundOffPaise: {
      type: Number,
      required: true,
      default: 0,
      validate: { validator: Number.isInteger, message: 'Round-off must be integer paise' },
    },
    totalPaise: paiseField(true, 0),
    paidPaise: paiseField(true, 0),
    balancePaise: paiseField(true, 0),
    paymentStatus: { type: String, required: true, enum: ['unpaid', 'partial', 'paid', 'refunded'], default: 'unpaid' },
    status: {
      type: String,
      required: true,
      enum: ['draft', 'completed', 'partially_returned', 'returned', 'cancelled'],
      default: 'completed',
    },
    dispensedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

PharmacySaleSchema.index({ clinicId: 1, saleNumber: 1 }, { unique: true });
PharmacySaleSchema.index({ clinicId: 1, branchId: 1, saleDate: -1 });
PharmacySaleSchema.index({ clinicId: 1, patientId: 1, saleDate: -1 });
PharmacySaleSchema.index({ clinicId: 1, prescriptionId: 1 });
PharmacySaleSchema.index({ saleNumber: 'text', walkInName: 'text', walkInMobile: 'text' });

export interface IPharmacySaleItem extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  pharmacySaleId: Types.ObjectId;
  medicineId: Types.ObjectId;
  batchId: Types.ObjectId;
  medicineNameSnapshot: string;
  batchNumberSnapshot: string;
  expiryDateSnapshot: Date;
  hsnCode?: string;
  unitName: string;
  quantity: number;
  returnedQuantity: number;
  baseQuantity: number;
  mrpPaise: number; // Stored in paise
  unitPricePaise: number; // Stored in paise
  discountPercent: number;
  discountPaise: number; // Stored in paise
  taxRatePercent: number;
  cgstPaise: number; // Stored in paise
  sgstPaise: number; // Stored in paise
  igstPaise: number; // Stored in paise
  lineTotalPaise: number; // Stored in paise
  isScheduledDrug: boolean;
  scheduleClass?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PharmacySaleItemSchema = new Schema<IPharmacySaleItem>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    pharmacySaleId: { type: Schema.Types.ObjectId, ref: 'PharmacySale', required: true },
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'MedicineBatch', required: true },
    medicineNameSnapshot: { type: String, required: true, trim: true },
    batchNumberSnapshot: { type: String, required: true, trim: true },
    expiryDateSnapshot: { type: Date, required: true },
    hsnCode: { type: String, trim: true },
    unitName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    returnedQuantity: { type: Number, required: true, default: 0, min: 0 },
    baseQuantity: { type: Number, required: true, min: 1 },
    mrpPaise: paiseField(true, 0),
    unitPricePaise: paiseField(true, 0),
    discountPercent: { type: Number, required: true, default: 0, min: 0, max: 100 },
    discountPaise: paiseField(true, 0),
    taxRatePercent: { type: Number, required: true, default: 0, min: 0, max: 100 },
    cgstPaise: paiseField(true, 0),
    sgstPaise: paiseField(true, 0),
    igstPaise: paiseField(true, 0),
    lineTotalPaise: paiseField(true, 0),
    isScheduledDrug: { type: Boolean, default: false },
    scheduleClass: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

PharmacySaleItemSchema.index({ clinicId: 1, pharmacySaleId: 1 });
PharmacySaleItemSchema.index({ clinicId: 1, branchId: 1, medicineId: 1, createdAt: -1 });
PharmacySaleItemSchema.index({ clinicId: 1, batchId: 1 });

export interface IPharmacyReturnLine {
  saleItemId: Types.ObjectId;
  medicineId: Types.ObjectId;
  batchId: Types.ObjectId;
  quantityReturned: number;
  baseQuantityReturned: number;
  refundAmountPaise: number; // Stored in paise
  taxReversedPaise: number; // Stored in paise
  restockable: boolean;
}

export interface IPharmacyReturn extends Document {
  clinicId: Types.ObjectId;
  branchId: Types.ObjectId;
  returnNumber: string;
  pharmacySaleId: Types.ObjectId;
  patientId?: Types.ObjectId;
  creditNoteId?: Types.ObjectId;
  refundId?: Types.ObjectId;
  returnDate: Date;
  items: IPharmacyReturnLine[];
  subtotalPaise: number; // Stored in paise
  taxReversedPaise: number; // Stored in paise
  totalRefundPaise: number; // Stored in paise
  reason: string;
  status: 'draft' | 'approved' | 'completed' | 'cancelled';
  processedBy: Types.ObjectId;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PharmacyReturnSchema = new Schema<IPharmacyReturn>(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    returnNumber: { type: String, required: true, trim: true },
    pharmacySaleId: { type: Schema.Types.ObjectId, ref: 'PharmacySale', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient' },
    creditNoteId: { type: Schema.Types.ObjectId, ref: 'CreditNote' },
    refundId: { type: Schema.Types.ObjectId, ref: 'Refund' },
    returnDate: { type: Date, required: true, default: Date.now },
    items: [
      {
        saleItemId: { type: Schema.Types.ObjectId, ref: 'PharmacySaleItem', required: true },
        medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true },
        batchId: { type: Schema.Types.ObjectId, ref: 'MedicineBatch', required: true },
        quantityReturned: { type: Number, required: true, min: 1 },
        baseQuantityReturned: { type: Number, required: true, min: 1 },
        refundAmountPaise: paiseField(true, 0),
        taxReversedPaise: paiseField(true, 0),
        restockable: { type: Boolean, default: true },
      },
    ],
    subtotalPaise: paiseField(true, 0),
    taxReversedPaise: paiseField(true, 0),
    totalRefundPaise: paiseField(true, 0),
    reason: { type: String, required: true, trim: true },
    status: { type: String, required: true, enum: ['draft', 'approved', 'completed', 'cancelled'], default: 'completed' },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

PharmacyReturnSchema.index({ clinicId: 1, returnNumber: 1 }, { unique: true });
PharmacyReturnSchema.index({ clinicId: 1, pharmacySaleId: 1 });
PharmacyReturnSchema.index({ clinicId: 1, branchId: 1, returnDate: -1 });

export const PharmacySale =
  (mongoose.models.PharmacySale as mongoose.Model<IPharmacySale>) || mongoose.model<IPharmacySale>('PharmacySale', PharmacySaleSchema);
export const PharmacySaleItem =
  (mongoose.models.PharmacySaleItem as mongoose.Model<IPharmacySaleItem>) ||
  mongoose.model<IPharmacySaleItem>('PharmacySaleItem', PharmacySaleItemSchema);
export const PharmacyReturn =
  (mongoose.models.PharmacyReturn as mongoose.Model<IPharmacyReturn>) || mongoose.model<IPharmacyReturn>('PharmacyReturn', PharmacyReturnSchema);
export const PharmacySaleModel = PharmacySale;

import type { InvoiceStatus, InvoiceType, LineItemType, PaymentMethod, PaymentStatus, RefundStatus } from './model.js';

export interface InvoiceLineItemInput {
  serviceId?: string;
  itemType: LineItemType;
  description: string;
  quantity: number;
  unitPricePaise: number;
  discountType?: 'none' | 'flat' | 'percent';
  discountValue?: number;
  taxRateBps?: number;
  isTaxInclusive?: boolean;
  cgstRateBps?: number;
  sgstRateBps?: number;
  igstRateBps?: number;
  hsnSacCode?: string;
  doctorId?: string;
}

export interface CreateInvoiceInput {
  patientId: string;
  invoiceType?: InvoiceType;
  financialYear?: string;
  items: InvoiceLineItemInput[];
  invoiceLevelDiscountType?: 'none' | 'flat' | 'percent';
  invoiceLevelDiscountValue?: number;
  roundOffPaise?: number;
  discountReason?: string;
  notes?: string;
  paymentTerms?: string;
  dueDate?: string;
  doctorId?: string;
  doctorNameSnapshot?: string;
  visitId?: string;
  appointmentId?: string;
  opdTokenId?: string;
  billingEmployeeNameSnapshot?: string;
  currency?: string;
  pricingRuleUsed?: string;
}

export interface InvoiceRecord {
  _id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  grandTotalPaise: number;
  // ... etc
}

export interface PaymentAllocationInput {
  paymentId: string;
  invoiceId: string;
  amountAllocatedPaise: number;
}

export interface RefundRequestInput {
  originalInvoiceId: string;
  originalPaymentId?: string;
  patientId: string;
  refundAmountPaise: number;
  refundReason: string;
  refundMethod: PaymentMethod;
}

export interface CreditNoteInput {
  originalInvoiceId: string;
  patientId: string;
  creditAmountPaise: number;
  taxAdjustmentPaise?: number;
  reason: string;
}

export interface AdvanceReceiptInput {
  patientId: string;
  amountReceivedPaise: number;
  paymentMethod: PaymentMethod;
  transactionReference?: string;
  notes?: string;
}

export interface CashSessionInput {
  counterName: string;
  openingCashBalancePaise: number;
}

export interface CashClosingInput {
  cashSessionId: string;
  actualDrawerPaise: number;
  denominations: Array<{ denominationPaise: number; count: number }>;
}

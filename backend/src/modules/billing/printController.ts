import {needsInvoiceReview} from './invoiceIntegrity.js';
import { InvoiceSnapshotModel } from './model.js';
import { ClinicSettingsModel } from '../settings/model.js';
import { amountInWords } from '@clinic-os/utilities';
import { Clinic } from '../branches/model.js';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { a5PrintService } from '../../services/print/a5PrintService.js';
import { InvoiceModel } from './model.js';
import { PaymentReceiptModel } from './model.js';
import { CreditNoteModel } from './model.js';
import { PatientAdvanceModel } from './model.js';
import { NotFoundError,ConflictError } from '../../shared/errors.js';
import { createAuditLog } from '../../shared/audit.js';

export async function buildInvoicePdf(clinicId:string,branchId:string,id:string){
  const invoice = await InvoiceModel.findOne({ _id: id, clinicId: clinicId, branchId: branchId, archivedAt: null });
  if (!invoice) throw new NotFoundError('Invoice');
  if(needsInvoiceReview(invoice))throw new ConflictError('Invoice data is incomplete. Review the original record before printing.');
  if(!invoice.isLocked)throw new ConflictError('Finalize this draft before downloading the bill.');

  const finalized=await InvoiceSnapshotModel.findOne({clinicId:clinicId,branchId:branchId,invoiceId:invoice._id,snapshotType:'finalized'}).sort({createdAt:1}).lean();
  const snapshot=finalized?.snapshotData as any;
  const printSettings = snapshot?.printSettingsSnapshot??await a5PrintService.getPrintSettings(clinicId,branchId);
  const settings=await ClinicSettingsModel.findOne({clinicId:clinicId,scope:'clinic'}).lean();

  const clinic = snapshot?.issuerSnapshot??await Clinic.findById(clinicId).lean();
  if (!clinic) throw new NotFoundError('Clinic profile');
  const pdf = await a5PrintService.generateInvoicePdf({
    clinicName: clinic.name,
    clinicTagline:invoice.lineItems.some(li=>li.itemType==='medicine')&&snapshot?.pharmacySnapshot?[snapshot.pharmacySnapshot.name,snapshot.pharmacySnapshot.licence?'Drug licence: '+snapshot.pharmacySnapshot.licence:''].filter(Boolean).join(' · '):undefined,
    clinicLogoUrl:clinic.logoUrl,
    clinicAddress: [clinic.address,clinic.city,clinic.state,clinic.postalCode].filter(Boolean).join(', '),
    clinicPhone: clinic.primaryMobile,
    clinicEmail: clinic.primaryEmail,
    clinicGstin: clinic.gstin,
    branchName: 'Main Branch',
    documentType: 'invoice',
    documentTitle: !clinic.gstin&&invoice.taxTotalPaise===0 ? 'BILL' : invoice.invoiceType === 'mixed' ? 'CLINIC & PHARMACY INVOICE' : invoice.invoiceType === 'pharmacy' ? 'PHARMACY INVOICE' : 'CLINIC INVOICE',
    documentNumber: invoice.invoiceNumber,
    documentDate: new Date((invoice as any).createdAt || Date.now()).toLocaleDateString('en-IN'),
    patientName: invoice.patientNameSnapshot,
    patientUhid: invoice.patientUhidSnapshot,
    patientAge: invoice.patientAgeSnapshot?.toString(),
    patientGender: invoice.patientGenderSnapshot,
    doctorName: invoice.doctorNameSnapshot,
    visitNumber: invoice.visitId?.toString(),
    opdToken: invoice.opdTokenId?.toString(),
    items: invoice.lineItems.map((li: any, idx: number) => ({
      srNo: idx + 1,
      description: li.description,
      quantity: li.quantity,
      rate: li.unitPricePaise / 100,
      discount: li.discountAmountPaise / 100,
      tax: li.taxAmountPaise / 100,
      amount: li.netAmountPaise / 100,
      hsnSacCode: li.hsnSacCode
    })),
    subtotal: invoice.subtotalPaise / 100,
    totalDiscount: (invoice.totalItemDiscountsPaise + invoice.invoiceLevelDiscountAmountPaise) / 100,
    cgst: invoice.cgstTotalPaise / 100,
    sgst: invoice.sgstTotalPaise / 100,
    igst: invoice.igstTotalPaise / 100,
    totalTax: invoice.taxTotalPaise / 100,
    roundOff: invoice.roundOffPaise / 100,
    grandTotal: invoice.grandTotalPaise / 100,
    paidAmount: invoice.paidAmountPaise / 100,
    balanceDue: invoice.outstandingAmountPaise / 100,
    amountInWords: amountInWords(invoice.grandTotalPaise),
    notes: invoice.notes,
    cancelled: invoice.status === 'cancelled',
    duplicate: false,
    printSettings,
    footerNote:snapshot?.documentSettingsSnapshot?snapshot.documentSettingsSnapshot.footer:settings?.billing?.invoiceFooterNote,
    termsAndConditions:snapshot?.documentSettingsSnapshot?snapshot.documentSettingsSnapshot.terms:settings?.billing?.termsAndConditions
  });

  return {pdf,invoice};
}

export const generateInvoicePdfController=asyncHandler(async(req:Request,res:Response)=>{
  const {pdf,invoice}=await buildInvoicePdf(req.tenantId!,req.branchId!,req.params.id!);
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${invoice.invoiceNumber}.pdf"`,
    'Content-Length': pdf.length.toString()
  });
  res.send(pdf);
});

export const generatePaymentReceiptPdfController = asyncHandler(async (req: Request, res: Response) => {
  const receipt = await PaymentReceiptModel.findOne({ $or:[{_id:req.params.id},{paymentId:req.params.id}], clinicId: req.tenantId, branchId: req.branchId });
  if (!receipt) throw new NotFoundError('Payment receipt');

  const clinic = await Clinic.findById(req.tenantId).lean();
  if (!clinic) throw new NotFoundError('Clinic profile');
  const pdf = await a5PrintService.generatePaymentReceiptPdf({
    clinicName: clinic.name,
    clinicLogoUrl:clinic.logoUrl,
    clinicAddress: [clinic.address,clinic.city,clinic.state,clinic.postalCode].filter(Boolean).join(', '),
    clinicPhone: clinic.primaryMobile,
    clinicEmail: clinic.primaryEmail,
    clinicGstin: clinic.gstin,
    branchName: 'Main Branch',
    documentType: 'payment_receipt',
    documentTitle: 'PAYMENT RECEIPT',
    documentNumber: receipt.receiptNumber,
    documentDate: new Date(receipt.receivedAt).toLocaleDateString('en-IN'),
    patientName: receipt.patientNameSnapshot,
    patientUhid: receipt.patientUhidSnapshot,
    items: [{
      srNo: 1,
      description: 'Payment against invoice',
      quantity: 1,
      rate: receipt.amountPaise / 100,
      amount: receipt.amountPaise / 100
    }],
    subtotal: receipt.amountPaise / 100,
    totalDiscount: 0,
    cgst: 0, sgst: 0, igst: 0, totalTax: 0,
    roundOff: 0,
    grandTotal: receipt.amountPaise / 100,
    paidAmount: receipt.amountPaise / 100,
    balanceDue: receipt.balanceDueAfterPaise / 100,
    paymentMode: receipt.paymentMethod,
    amountInWords: amountInWords(receipt.amountPaise),
    duplicate: false,
    printSettings:await a5PrintService.getPrintSettings(req.tenantId!,req.branchId!)
  });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${receipt.receiptNumber}.pdf"`,
    'Content-Length': pdf.length.toString()
  });
  res.send(pdf);
});

export const generateCreditNotePdfController = asyncHandler(async (req: Request, res: Response) => {
  const creditNote = await CreditNoteModel.findOne({ _id: req.params.id, clinicId: req.tenantId, branchId: req.branchId, archivedAt: null });
  if (!creditNote) throw new NotFoundError('Credit note');

  const clinic = await Clinic.findById(req.tenantId).lean();
  if (!clinic) throw new NotFoundError('Clinic profile');
  const pdf = await a5PrintService.generateCreditNotePdf({
    clinicName: clinic.name,
    clinicLogoUrl:clinic.logoUrl,
    clinicAddress: [clinic.address,clinic.city,clinic.state,clinic.postalCode].filter(Boolean).join(', '),
    clinicPhone: clinic.primaryMobile,
    clinicEmail: clinic.primaryEmail,
    clinicGstin: clinic.gstin,
    branchName: 'Main Branch',
    documentType: 'credit_note',
    documentTitle: 'CREDIT NOTE',
    documentNumber: creditNote.creditNoteNumber,
    documentDate: new Date((creditNote as any).createdAt || Date.now()).toLocaleDateString('en-IN'),
    patientName: creditNote.patientNameSnapshot,
    patientUhid: creditNote.patientUhidSnapshot,
    items: [{
      srNo: 1,
      description: 'Credit against original invoice',
      quantity: 1,
      rate: creditNote.creditAmountPaise / 100,
      amount: creditNote.creditAmountPaise / 100
    }],
    subtotal: creditNote.creditAmountPaise / 100,
    totalDiscount: 0,
    cgst: 0, sgst: 0, igst: 0, totalTax: creditNote.taxAdjustmentPaise / 100,
    roundOff: 0,
    grandTotal: creditNote.creditAmountPaise / 100,
    paidAmount: 0,
    balanceDue: creditNote.creditAmountPaise / 100,
    amountInWords: amountInWords(creditNote.creditAmountPaise),
    duplicate: false,
    printSettings:await a5PrintService.getPrintSettings(req.tenantId!,req.branchId!)
  });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${creditNote.creditNoteNumber}.pdf"`,
    'Content-Length': pdf.length.toString()
  });
  res.send(pdf);
});

export const generateAdvanceReceiptPdfController = asyncHandler(async (req: Request, res: Response) => {
  const advance = await PatientAdvanceModel.findOne({ _id: req.params.id, clinicId: req.tenantId, branchId: req.branchId, archivedAt: null });
  if (!advance) throw new NotFoundError('Advance receipt');

  const clinic = await Clinic.findById(req.tenantId).lean();
  if (!clinic) throw new NotFoundError('Clinic profile');
  const pdf = await a5PrintService.generateAdvanceReceiptPdf({
    clinicName: clinic.name,
    clinicLogoUrl:clinic.logoUrl,
    clinicAddress: [clinic.address,clinic.city,clinic.state,clinic.postalCode].filter(Boolean).join(', '),
    clinicPhone: clinic.primaryMobile,
    clinicEmail: clinic.primaryEmail,
    clinicGstin: clinic.gstin,
    branchName: 'Main Branch',
    documentType: 'advance_receipt',
    documentTitle: 'ADVANCE RECEIPT',
    documentNumber: advance.advanceNumber,
    documentDate: new Date(advance.receivedAt).toLocaleDateString('en-IN'),
    patientName: advance.patientNameSnapshot,
    patientUhid: advance.patientUhidSnapshot,
    items: [{
      srNo: 1,
      description: 'Patient advance received',
      quantity: 1,
      rate: advance.amountReceivedPaise / 100,
      amount: advance.amountReceivedPaise / 100
    }],
    subtotal: advance.amountReceivedPaise / 100,
    totalDiscount: 0,
    cgst: 0, sgst: 0, igst: 0, totalTax: 0,
    roundOff: 0,
    grandTotal: advance.amountReceivedPaise / 100,
    paidAmount: advance.amountReceivedPaise / 100,
    balanceDue: advance.balancePaise / 100,
    amountInWords: amountInWords(advance.amountReceivedPaise),
    duplicate: false,
    printSettings:await a5PrintService.getPrintSettings(req.tenantId!,req.branchId!)
  });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${advance.advanceNumber}.pdf"`,
    'Content-Length': pdf.length.toString()
  });
  res.send(pdf);
});

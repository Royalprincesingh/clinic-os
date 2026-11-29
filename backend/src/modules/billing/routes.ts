import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { z } from 'zod';
import {
  calculateInvoiceController,
  createDraftInvoiceController,
  finalizeInvoiceController,
  cancelInvoiceController,
  listInvoicesController,
  getInvoiceController,
  getInvoiceHistoryController,
  getDashboardStatsController,
  getPendingDuesController
} from './controller.js';
import {
  generateInvoicePdfController,
  generatePaymentReceiptPdfController,
  generateCreditNotePdfController,
  generateAdvanceReceiptPdfController
} from './printController.js';

const router = Router();
router.use(requireTenantContext);

router.post('/calculate', validate({ body: z.object({
  items: z.array(z.object({
    serviceId: z.string().optional(),
    itemType: z.string().default('service'),
    description: z.string().min(1),
    quantity: z.number().int().min(1),
    unitPricePaise: z.number().min(0),
    discountType: z.enum(['none', 'flat', 'percent']).optional(),
    discountValue: z.number().min(0).optional(),
    taxRateBps: z.number().min(0).max(10000).optional(),
    isTaxInclusive: z.boolean().optional(),
    cgstRateBps: z.number().min(0).max(10000).optional(),
    sgstRateBps: z.number().min(0).max(10000).optional(),
    igstRateBps: z.number().min(0).max(10000).optional(),
    hsnSacCode: z.string().optional(),
    doctorId: z.string().optional()
  })).min(1),
  invoiceLevelDiscountType: z.enum(['none', 'flat', 'percent']).optional(),
  invoiceLevelDiscountValue: z.number().min(0).optional(),
  roundOffPaise: z.number().int().optional()
}) }), calculateInvoiceController);

router.post('/draft', authorize([PERMISSIONS.BILLING_WRITE]), createDraftInvoiceController);
router.post('/:id/finalize', authorize([PERMISSIONS.BILLING_WRITE]), finalizeInvoiceController);
router.post('/:id/cancel', authorize([PERMISSIONS.BILLING_VOID]), cancelInvoiceController);
router.get('/dashboard-stats', authorize([PERMISSIONS.BILLING_READ, PERMISSIONS.DASHBOARD_VIEW]), getDashboardStatsController);
router.get('/pending-dues', authorize([PERMISSIONS.BILLING_READ, PERMISSIONS.FINANCE_READ]), getPendingDuesController);
router.get('/pending-dues', authorize([PERMISSIONS.BILLING_READ, PERMISSIONS.FINANCE_READ]), getPendingDuesController);
router.get('/', authorize([PERMISSIONS.BILLING_READ]), listInvoicesController);
router.get('/:id', authorize([PERMISSIONS.BILLING_READ]), getInvoiceController);
router.get('/:id/history', authorize([PERMISSIONS.BILLING_READ]), getInvoiceHistoryController);

router.get('/:id/pdf/invoice', authorize([PERMISSIONS.BILLING_READ]), generateInvoicePdfController);
router.get('/:id/pdf/receipt', authorize([PERMISSIONS.BILLING_READ]), generatePaymentReceiptPdfController);
router.get('/credit-note/:id/pdf', authorize([PERMISSIONS.BILLING_READ]), generateCreditNotePdfController);
router.get('/advance/:id/pdf', authorize([PERMISSIONS.BILLING_READ]), generateAdvanceReceiptPdfController);

export const billingRoutes = router;

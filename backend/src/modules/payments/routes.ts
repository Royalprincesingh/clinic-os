import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { z } from 'zod';
import {
  listPaymentsController,
  recordPaymentController,
  recordSplitPaymentController,
  collectPendingDueController,
  receiveAdvanceController,
  applyAdvanceController,
  getAdvanceBalanceController,
  requestRefundController,
  approveRefundController,
  processRefundController,
  listRefundsController,
  createCreditNoteController,
  listCreditNotesController,
  openCashSessionController,
  recordCashMovementController,
  closeCashSessionController,
  getCashSessionSummaryController,
  createCashClosingController,
  listCashClosingsController,
  approveCashVarianceController
} from './controller.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', authorize([PERMISSIONS.PAYMENTS_COLLECT, PERMISSIONS.BILLING_READ]), listPaymentsController);
router.post('/', authorize([PERMISSIONS.PAYMENTS_COLLECT]), recordPaymentController);
router.post('/split', authorize([PERMISSIONS.PAYMENTS_COLLECT]), recordSplitPaymentController);
router.post('/pending-due', authorize([PERMISSIONS.PAYMENTS_COLLECT]), collectPendingDueController);
router.post('/advance', authorize([PERMISSIONS.PAYMENTS_COLLECT]), receiveAdvanceController);
router.post('/advance/apply', authorize([PERMISSIONS.PAYMENTS_COLLECT]), applyAdvanceController);
router.get('/advance/balance', authorize([PERMISSIONS.BILLING_READ]), getAdvanceBalanceController);
router.post('/refund', authorize([PERMISSIONS.BILLING_WRITE]), requestRefundController);
router.post('/refund/:id/approve', authorize([PERMISSIONS.REFUNDS_APPROVE]), approveRefundController);
router.post('/refund/:id/process', authorize([PERMISSIONS.BILLING_WRITE]), processRefundController);
router.get('/refunds', authorize([PERMISSIONS.BILLING_READ]), listRefundsController);
router.post('/credit-note', authorize([PERMISSIONS.BILLING_WRITE]), createCreditNoteController);
router.get('/credit-notes', authorize([PERMISSIONS.BILLING_READ]), listCreditNotesController);

export const paymentsRoutes = router;

// Cash Management Routes
router.post('/cash-session/open', authorize([PERMISSIONS.PAYMENTS_COLLECT]), openCashSessionController);
router.post('/cash-movement', authorize([PERMISSIONS.PAYMENTS_COLLECT]), recordCashMovementController);
router.post('/cash-session/:id/close', authorize([PERMISSIONS.PAYMENTS_COLLECT]), closeCashSessionController);
router.get('/cash-sessions', authorize([PERMISSIONS.BILLING_READ]), getCashSessionSummaryController);
router.post('/cash-closing', authorize([PERMISSIONS.PAYMENTS_COLLECT]), createCashClosingController);
router.get('/cash-closings', authorize([PERMISSIONS.BILLING_READ]), listCashClosingsController);
router.post('/cash-closing/:id/approve-variance', authorize([PERMISSIONS.REFUNDS_APPROVE]), approveCashVarianceController);

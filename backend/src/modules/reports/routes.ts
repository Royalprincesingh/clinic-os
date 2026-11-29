import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import {
  getBusinessOverviewReportController,
  getPatientReportController,
  getDoctorReportController,
  getBillingReportController,
  getPharmacyReportController,
  getAppointmentReportController,
  getInventoryReportController,
  getHrPayrollReportController,
  getFinancialReportController,
  getGstReportController,
  listReportsController,
  generateReportController
} from './controller.js';
import { generateReportSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

// All 9 report engines specified in Section 3
router.get(
  '/business-overview',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.FINANCE_READ], { mode: 'OR' }),
  getBusinessOverviewReportController
);
router.get(
  '/patients',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.PATIENTS_READ], { mode: 'OR' }),
  getPatientReportController
);
router.get(
  '/appointments',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.APPOINTMENTS_READ], { mode: 'OR' }),
  getAppointmentReportController
);
router.get(
  '/doctors',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.DOCTORS_READ], { mode: 'OR' }),
  getDoctorReportController
);
router.get(
  '/billing',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.BILLING_READ], { mode: 'OR' }),
  getBillingReportController
);
router.get(
  '/pharmacy',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.PHARMACY_READ], { mode: 'OR' }),
  getPharmacyReportController
);
router.get(
  '/inventory',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.INVENTORY_MANAGE], { mode: 'OR' }),
  getInventoryReportController
);
router.get(
  '/hr-payroll',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.HR_READ], { mode: 'OR' }),
  getHrPayrollReportController
);
router.get(
  '/financial',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.FINANCE_READ], { mode: 'OR' }),
  getFinancialReportController
);
router.get(
  '/gst',
  authorize([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.FINANCE_READ], { mode: 'OR' }),
  getGstReportController
);

// Saved custom reports
router.get('/', authorize([PERMISSIONS.REPORTS_VIEW]), listReportsController);
router.post(
  '/',
  authorize([PERMISSIONS.REPORTS_VIEW]),
  validate({ body: generateReportSchema }),
  generateReportController
);

export const reportsRoutes = router;

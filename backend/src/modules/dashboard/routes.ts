import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { getDashboardOverviewController } from './controller.js';
import { dashboardQuerySchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', authorize([PERMISSIONS.DASHBOARD_VIEW]), validate({ query: dashboardQuerySchema }), getDashboardOverviewController);

export const dashboardRoutes = router;

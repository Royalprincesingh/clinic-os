import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { getDashboardOverviewController } from './controller.js';
import { dashboardQuerySchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', validate({ query: dashboardQuerySchema }), getDashboardOverviewController);

export const dashboardRoutes = router;

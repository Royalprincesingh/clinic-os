import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { createPharmacySaleController, listPharmacySalesController } from './controller.js';
import { createPharmacySaleSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', listPharmacySalesController);
router.post('/', validate({ body: createPharmacySaleSchema }), createPharmacySaleController);

export const pharmacyRoutes = router;

import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import {
  createServiceController,
  listServicesController,
  updateServiceController
} from './controller.js';
import { createServiceSchema, updateServiceSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', listServicesController);
router.post('/', validate({ body: createServiceSchema }), createServiceController);
router.patch('/:id', validate({ body: updateServiceSchema }), updateServiceController);

export const servicesRoutes = router;

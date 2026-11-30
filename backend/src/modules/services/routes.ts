import { Router } from 'express';
import {authorize} from '../../middleware/authorize.js';
import {PERMISSIONS} from '@clinic-os/permissions';
import { requireTenantContext, validate } from '../../middleware/index.js';
import {
  createServiceController,
  listServicesController,
  updateServiceController
} from './controller.js';
import { createServiceSchema, updateServiceSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', authorize([PERMISSIONS.SERVICES_READ]), listServicesController);
router.post('/', authorize([PERMISSIONS.SERVICES_MANAGE]), validate({ body: createServiceSchema }), createServiceController);
router.patch('/:id', authorize([PERMISSIONS.SERVICES_MANAGE]), validate({ body: updateServiceSchema }), updateServiceController);

export const servicesRoutes = router;

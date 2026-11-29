import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { getSettingsController, updateSettingsController } from './controller.js';
import { updateSettingsSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', getSettingsController);
router.patch('/', validate({ body: updateSettingsSchema }), updateSettingsController);

export const settingsRoutes = router;

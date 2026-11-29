import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { getSettingsController, updateSettingsController } from './controller.js';
import { updateSettingsSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', authorize([PERMISSIONS.SETTINGS_MANAGE]), getSettingsController);
router.patch('/', authorize([PERMISSIONS.SETTINGS_MANAGE]), validate({ body: updateSettingsSchema }), updateSettingsController);

export const settingsRoutes = router;

import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { Router } from 'express';
import { requireTenantContext } from '../../middleware/index.js';
import { listAuditLogsController } from './controller.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', authorize([PERMISSIONS.AUDIT_LOGS_VIEW]), listAuditLogsController);

export const auditLogsRoutes = router;

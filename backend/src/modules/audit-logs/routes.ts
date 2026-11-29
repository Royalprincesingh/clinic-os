import { Router } from 'express';
import { requireTenantContext } from '../../middleware/index.js';
import { listAuditLogsController } from './controller.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', listAuditLogsController);

export const auditLogsRoutes = router;

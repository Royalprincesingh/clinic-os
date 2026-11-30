import { Router } from 'express';
import {authorize} from '../../middleware/authorize.js';
import {PERMISSIONS} from '@clinic-os/permissions';
import { requireTenantContext, validate } from '../../middleware/index.js';
import {
  createBranchController,
  listBranchesController,
  updateBranchController
} from './controller.js';
import { createBranchSchema, updateBranchSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', authorize([PERMISSIONS.BRANCHES_MANAGE]), listBranchesController);
router.post('/', authorize([PERMISSIONS.BRANCHES_MANAGE]), validate({ body: createBranchSchema }), createBranchController);
router.patch('/:id', authorize([PERMISSIONS.BRANCHES_MANAGE]), validate({ body: updateBranchSchema }), updateBranchController);

export const branchesRoutes = router;

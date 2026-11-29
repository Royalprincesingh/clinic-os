import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import {
  createBranchController,
  listBranchesController,
  updateBranchController
} from './controller.js';
import { createBranchSchema, updateBranchSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', listBranchesController);
router.post('/', validate({ body: createBranchSchema }), createBranchController);
router.patch('/:id', validate({ body: updateBranchSchema }), updateBranchController);

export const branchesRoutes = router;

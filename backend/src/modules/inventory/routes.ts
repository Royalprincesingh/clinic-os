import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import {
  createInventoryController,
  listInventoryController,
  updateInventoryController
} from './controller.js';
import { createInventoryItemSchema, updateInventoryItemSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', listInventoryController);
router.post('/', validate({ body: createInventoryItemSchema }), createInventoryController);
router.patch('/:id', validate({ body: updateInventoryItemSchema }), updateInventoryController);

export const inventoryRoutes = router;

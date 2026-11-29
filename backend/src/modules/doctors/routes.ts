import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import {
  createDoctorController,
  getDoctorController,
  getDoctorSlotsController,
  listDoctorsController,
  updateDoctorController
} from './controller.js';
import { createDoctorSchema, updateDoctorSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', listDoctorsController);
router.post('/', validate({ body: createDoctorSchema }), createDoctorController);
router.get('/:id', getDoctorController);
router.get('/:id/slots', getDoctorSlotsController);
router.patch('/:id', validate({ body: updateDoctorSchema }), updateDoctorController);

export const doctorsRoutes = router;

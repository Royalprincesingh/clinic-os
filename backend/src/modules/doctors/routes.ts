import { Router } from 'express';
import {authorize} from '../../middleware/authorize.js';
import {PERMISSIONS} from '@clinic-os/permissions';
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

router.get('/', authorize([PERMISSIONS.DOCTORS_READ]), listDoctorsController);
router.post('/', authorize([PERMISSIONS.DOCTORS_WRITE]), validate({ body: createDoctorSchema }), createDoctorController);
router.get('/:id', authorize([PERMISSIONS.DOCTORS_READ]), getDoctorController);
router.get('/:id/slots', authorize([PERMISSIONS.DOCTORS_READ]), getDoctorSlotsController);
router.patch('/:id', authorize([PERMISSIONS.DOCTORS_WRITE]), validate({ body: updateDoctorSchema }), updateDoctorController);

export const doctorsRoutes = router;

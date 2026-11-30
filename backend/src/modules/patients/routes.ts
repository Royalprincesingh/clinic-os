import { Router } from 'express';
import {authorize} from '../../middleware/authorize.js';
import {PERMISSIONS} from '@clinic-os/permissions';
import { requireTenantContext, validate } from '../../middleware/index.js';
import {
  archivePatientController,
  checkDuplicatesController,
  createPatientController,
  exportPatientsController,
  getPatientController,
  getPatientStatsController,
  listPatientsController,
  updatePatientController
} from './controller.js';
import { checkDuplicatesSchema, createPatientSchema, updatePatientSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', authorize([PERMISSIONS.PATIENTS_READ]), listPatientsController);
router.get('/stats', authorize([PERMISSIONS.PATIENTS_READ]), getPatientStatsController);
router.get('/export', authorize([PERMISSIONS.PATIENTS_READ]), exportPatientsController);
router.post('/check-duplicates', authorize([PERMISSIONS.PATIENTS_WRITE]), validate({ body: checkDuplicatesSchema }), checkDuplicatesController);
router.post('/', authorize([PERMISSIONS.PATIENTS_WRITE]), validate({ body: createPatientSchema }), createPatientController);
router.get('/:id', authorize([PERMISSIONS.PATIENTS_READ]), getPatientController);
router.patch('/:id', authorize([PERMISSIONS.PATIENTS_WRITE]), validate({ body: updatePatientSchema }), updatePatientController);
router.post('/:id/archive', authorize([PERMISSIONS.PATIENTS_DELETE]), archivePatientController);

export const patientsRoutes = router;

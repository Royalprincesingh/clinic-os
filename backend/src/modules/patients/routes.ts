import { Router } from 'express';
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

router.get('/', listPatientsController);
router.get('/stats', getPatientStatsController);
router.get('/export', exportPatientsController);
router.post('/check-duplicates', validate({ body: checkDuplicatesSchema }), checkDuplicatesController);
router.post('/', validate({ body: createPatientSchema }), createPatientController);
router.get('/:id', getPatientController);
router.patch('/:id', validate({ body: updatePatientSchema }), updatePatientController);
router.post('/:id/archive', archivePatientController);

export const patientsRoutes = router;

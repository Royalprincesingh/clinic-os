import { Router } from 'express';
import {z} from 'zod';
import {PatientVisit,checkIn} from './visits.js';
import {asyncHandler} from '../../utils/asyncHandler.js';
import {sendSuccess} from '../../shared/response.js';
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
const visitParams=z.object({id:z.string().regex(/^[a-f0-9]{24}$/i)});
router.get('/:id/visits',authorize([PERMISSIONS.PATIENTS_READ]),validate({params:visitParams}),asyncHandler(async(req,res)=>{
 const rows=await PatientVisit.find({clinicId:req.tenantId,branchId:req.branchId,patientId:req.params.id}).sort({checkedInAt:-1}).limit(100).lean();
 sendSuccess(res,rows);
}));
router.post('/:id/check-in',authorize([PERMISSIONS.PATIENTS_WRITE]),validate({params:visitParams}),asyncHandler(async(req,res)=>{
 sendSuccess(res,await checkIn(req.tenantId!,req.branchId!,req.params.id!,req.actor!.userId));
}));
router.get('/:id', authorize([PERMISSIONS.PATIENTS_READ]), getPatientController);
router.patch('/:id', authorize([PERMISSIONS.PATIENTS_WRITE]), validate({ body: updatePatientSchema }), updatePatientController);
router.post('/:id/archive', authorize([PERMISSIONS.PATIENTS_DELETE]), archivePatientController);

export const patientsRoutes = router;

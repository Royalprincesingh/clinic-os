import { z } from 'zod';
import { Clinic } from '../branches/model.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../shared/response.js';
import { NotFoundError } from '../../shared/errors.js';
import { authorize } from '../../middleware/authorize.js';
import { PERMISSIONS } from '@clinic-os/permissions';
import { Router } from 'express';
import { requireTenantContext, validate } from '../../middleware/index.js';
import { getSettingsController, updateSettingsController } from './controller.js';
import { updateSettingsSchema } from './validation.js';

const router = Router();
router.use(requireTenantContext);

router.get('/', authorize([PERMISSIONS.SETTINGS_MANAGE]), getSettingsController);
router.patch('/', authorize([PERMISSIONS.SETTINGS_MANAGE]), validate({ body: updateSettingsSchema }), updateSettingsController);

const profileSchema=z.object({
 name:z.string().trim().min(2).max(160),
 primaryEmail:z.string().email().max(160),
 primaryMobile:z.string().regex(/^\+?[0-9]{10,15}$/),
 address:z.string().trim().max(400),
 city:z.string().trim().max(100),
 state:z.string().trim().max(100),
 postalCode:z.string().trim().max(20),
 registrationNumber:z.string().trim().max(60),
 gstin:z.string().trim().toUpperCase().regex(/^(?:[0-9]{2}[A-Z0-9]{13})?$/)
});
const profileFields='name primaryEmail primaryMobile address city state postalCode registrationNumber gstin';
router.get('/profile',authorize([PERMISSIONS.SETTINGS_MANAGE]),asyncHandler(async(req,res)=>{
 const profile=await Clinic.findById(req.tenantId).select(profileFields).lean();
 if(!profile)throw new NotFoundError('Clinic profile');
 sendSuccess(res,profile);
}));
router.patch('/profile',authorize([PERMISSIONS.SETTINGS_MANAGE]),validate({body:profileSchema}),asyncHandler(async(req,res)=>{
 const profile=await Clinic.findByIdAndUpdate(req.tenantId,{$set:req.body},{new:true,runValidators:true}).select(profileFields).lean();
 if(!profile)throw new NotFoundError('Clinic profile');
 sendSuccess(res,profile);
}));
export const settingsRoutes = router;

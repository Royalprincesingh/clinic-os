import { Router } from 'express';
import { PERMISSIONS } from '@clinic-os/permissions';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/authorize.js';
import { tenantContext } from '../../middleware/tenantContext.js';
import { validate } from '../../middleware/validate.js';
import {
  activateUserController,
  assignUserRoleController,
  createUserController,
  deactivateUserController,
  deleteUserController,
  getUserController,
  listUsersController,
  updateUserController
} from './controller.js';
import {
  assignRoleSchema,
  createUserSchema,
  listUsersQuerySchema,
  updateUserSchema,
  userIdParamsSchema
} from './validation.js';

const router = Router();

// Every user management route requires authenticated user + strict tenant context
router.use(authenticate, tenantContext);

router.get(
  '/',
  authorize([PERMISSIONS.USERS_READ]),
  validate({ query: listUsersQuerySchema }),
  listUsersController
);

router.post(
  '/',
  authorize([PERMISSIONS.USERS_WRITE, PERMISSIONS.ROLES_MANAGE]),
  validate({ body: createUserSchema }),
  createUserController
);

router.get(
  '/:id',
  authorize([PERMISSIONS.USERS_READ]),
  validate({ params: userIdParamsSchema }),
  getUserController
);

router.patch(
  '/:id',
  authorize([PERMISSIONS.USERS_WRITE, PERMISSIONS.ROLES_MANAGE]),
  validate({ params: userIdParamsSchema, body: updateUserSchema }),
  updateUserController
);

router.patch(
  '/:id/role',
  authorize([PERMISSIONS.ROLES_MANAGE, PERMISSIONS.USERS_WRITE]),
  validate({ params: userIdParamsSchema, body: assignRoleSchema }),
  assignUserRoleController
);

router.post(
  '/:id/activate',
  authorize([PERMISSIONS.USERS_WRITE, PERMISSIONS.ROLES_MANAGE]),
  validate({ params: userIdParamsSchema }),
  activateUserController
);

router.post(
  '/:id/deactivate',
  authorize([PERMISSIONS.USERS_WRITE, PERMISSIONS.ROLES_MANAGE]),
  validate({ params: userIdParamsSchema }),
  deactivateUserController
);

router.delete(
  '/:id',
  authorize([PERMISSIONS.USERS_WRITE, PERMISSIONS.ROLES_MANAGE]),
  validate({ params: userIdParamsSchema }),
  deleteUserController
);

export const usersRoutes = router;

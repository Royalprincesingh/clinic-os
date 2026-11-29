import { Router, type NextFunction, type Request, type Response } from 'express';
import { PERMISSIONS } from '@clinic-os/permissions';
import { config } from '../../config/index.js';
import { authenticate, optionalAuthenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/authorize.js';
import {
  authRateLimiter,
  passwordResetRateLimiter,
  sensitiveRateLimiter
} from '../../middleware/rateLimiter.js';
import { tenantContext } from '../../middleware/tenantContext.js';
import { validate } from '../../middleware/validate.js';

function installationTokenMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const token = req.header('x-installation-token');
  if (!config.auth.installationToken) {
    next(new Error('Initial setup is not configured on this server'));
    return;
  }
  if (token !== config.auth.installationToken) {
    next(new Error('Invalid or missing installation token'));
    return;
  }
  next();
}
import {
  changePasswordController,
  csrfTokenController,
  forgotPasswordController,
  listSessionsController,
  loginController,
  loginHistoryController,
  logoutAllController,
  logoutController,
  meController,
  refreshTokenController,
  registerClinicController,
  registerController,
  resendVerificationController,
  resetPasswordController,
  revokeSessionController,
  verifyEmailController
} from './controller.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginHistoryQuerySchema,
  loginSchema,
  refreshTokenSchema,
  registerClinicSchema,
  registerSchema,
  resetPasswordSchema,
  revokeSessionParamsSchema,
  verifyEmailSchema
} from './validation.js';

const router = Router();

// Public routes
router.get('/csrf-token', csrfTokenController);

router.post('/login', authRateLimiter, validate({ body: loginSchema }), loginController);

router.post(
  '/register-clinic',
  authRateLimiter,
  validate({ body: registerClinicSchema }),
  installationTokenMiddleware,
  registerClinicController
);

// Public for clinic onboarding; also supports authenticated admin creating a user
router.post(
  '/register',
  authRateLimiter,
  optionalAuthenticate,
  (req: Request, res: Response, next: NextFunction) => {
    if (req.user && !('clinicName' in (req.body as Record<string, unknown>))) {
      authorize(PERMISSIONS.HR_MANAGE)(req, res, next);
      return;
    }
    next();
  },
  validate({ body: registerSchema }),
  registerController
);

router.post(
  '/refresh',
  authRateLimiter,
  validate({ body: refreshTokenSchema }),
  refreshTokenController
);

router.post(
  '/forgot-password',
  passwordResetRateLimiter,
  validate({ body: forgotPasswordSchema }),
  forgotPasswordController
);

router.post(
  '/reset-password',
  passwordResetRateLimiter,
  validate({ body: resetPasswordSchema }),
  resetPasswordController
);

router.post('/verify-email', validate({ body: verifyEmailSchema }), verifyEmailController);
router.get('/verify-email', validate({ query: verifyEmailSchema }), verifyEmailController);

// Logout supports cookie/token revocation even if access token has expired
router.post('/logout', logoutController);

// Authenticated + tenant-scoped routes
router.use(authenticate, tenantContext);

router.post('/logout-all', sensitiveRateLimiter, logoutAllController);

router.post(
  '/change-password',
  sensitiveRateLimiter,
  validate({ body: changePasswordSchema }),
  changePasswordController
);

router.post('/resend-verification', sensitiveRateLimiter, resendVerificationController);
router.get('/me', meController);

router.get(
  '/login-history',
  validate({ query: loginHistoryQuerySchema }),
  loginHistoryController
);

router.get('/sessions', listSessionsController);
router.delete(
  '/sessions/:sessionId',
  validate({ params: revokeSessionParamsSchema }),
  revokeSessionController
);

export const authRoutes = router;

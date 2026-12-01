import type { CookieOptions, Request, Response } from 'express';
import {isPlatformLogin,loginPlatform} from '../platform/routes.js';
import { config } from '../../config/index.js';
import { extractRefreshTokenFromRequest } from '../../middleware/auth.js';
import { UnauthorizedError } from '../../shared/errors.js';
import { parsePagination } from '../../shared/pagination.js';
import { created, paginated, success } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { authService, type AdminRegisterUserDto } from './service.js';
import type { LoginDto, RegisterClinicDto } from './types.js';

function getRefreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    path: '/',
    maxAge: config.auth.refreshTokenTtlMs,
    ...(config.auth.cookieDomain ? { domain: config.auth.cookieDomain } : {})
  };
}

function getClearCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    path: '/',
    ...(config.auth.cookieDomain ? { domain: config.auth.cookieDomain } : {})
  };
}

function extractRequestMeta(req: Request) {
  return {
    userAgent: req.header('user-agent'),
    ipAddress: req.ip
  };
}

export const loginController = asyncHandler(async (req: Request, res: Response) => {
  const input=req.body as LoginDto;
  res.set('Cache-Control','no-store');
  if(isPlatformLogin(input.email)){
    const platform=await loginPlatform(input.email,input.password);
    res.clearCookie('refreshToken',getClearCookieOptions());
    success(res,{role:'super_admin',platform},'Logged in successfully');return;
  }
  const result = await authService.login(
    req.body as LoginDto & { deviceId?: string; deviceName?: string },
    extractRequestMeta(req)
  );

  res.cookie('refreshToken', result.tokens.refreshToken, getRefreshCookieOptions());

  const csrfToken = req.csrfToken ? req.csrfToken(true) : undefined;

  success(
    res,
    {
      role: result.user.role,
      user: result.user,
      tokens: result.tokens,
      sessionId: result.sessionId,
      ...(csrfToken ? { csrfToken } : {})
    },
    'Logged in successfully'
  );
});

export const registerClinicController = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.registerClinic(
    req.body as RegisterClinicDto,
    extractRequestMeta(req)
  );
  created(res, result, 'Clinic workspace provisioned');
});

export const registerController = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;

  // If authenticated admin is creating a staff/doctor user inside their clinic
  if (req.user && !('clinicName' in body)) {
    const clinicId = req.clinicId ?? req.user.clinicId;
    const branchId = req.branchId ?? req.user.branchId ?? 'main';
    const result = await authService.registerUserByAdmin(
      clinicId,
      branchId,
      body as unknown as AdminRegisterUserDto,
      {
        userId: req.user.userId,
        role: req.user.role,
        name: req.user.name
      },
      extractRequestMeta(req)
    );
    created(res, result, 'User account created');
    return;
  }

  if (!('clinicName' in body)) {
    throw new UnauthorizedError('Clinic administrator authentication required to create users');
  }

  const result = await authService.registerClinic(
    body as unknown as RegisterClinicDto,
    extractRequestMeta(req)
  );
  created(res, result, 'Clinic workspace provisioned');
});

export const refreshTokenController = asyncHandler(async (req: Request, res: Response) => {
  const token = extractRefreshTokenFromRequest(req);
  if (!token) {
    throw new UnauthorizedError('Refresh token required');
  }

  const tokens = await authService.refresh(token, extractRequestMeta(req));
  res.cookie('refreshToken', tokens.refreshToken, getRefreshCookieOptions());

  success(res, tokens, 'Token refreshed');
});

export const logoutController = asyncHandler(async (req: Request, res: Response) => {
  const token = extractRefreshTokenFromRequest(req);
  if (token) {
    await authService.revokeRefreshToken(token, req.sessionId);
  }

  res.clearCookie('refreshToken', getClearCookieOptions());
  success(res, { loggedOut: true }, 'Logged out');
});

export const logoutAllController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }

  const result = await authService.logoutAllDevices(
    req.user.userId,
    req.clinicId ?? req.user.clinicId,
    extractRequestMeta(req)
  );

  res.clearCookie('refreshToken', getClearCookieOptions());
  success(res, result, 'Logged out from all devices');
});

export const forgotPasswordController = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  const result = await authService.forgotPassword(email, extractRequestMeta(req));
  success(
    res,
    { sent: true, ...result },
    'If an account with that email exists, password reset instructions have been sent'
  );
});

export const resetPasswordController = asyncHandler(async (req: Request, res: Response) => {
  const { token, newPassword } = req.body as { token: string; newPassword: string };
  await authService.resetPassword(token, newPassword, extractRequestMeta(req));
  res.clearCookie('refreshToken', getClearCookieOptions());
  success(res, { reset: true }, 'Password has been reset successfully');
});

export const changePasswordController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }

  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };
  await authService.changePassword(
    req.user.userId,
    currentPassword,
    newPassword,
    req.sessionId,
    extractRequestMeta(req)
  );

  success(res, { changed: true }, 'Password changed successfully');
});

export const verifyEmailController = asyncHandler(async (req: Request, res: Response) => {
  const token =
    (req.body as { token?: string } | undefined)?.token ??
    (req.query.token as string | undefined);
  if (!token) {
    throw new UnauthorizedError('Verification token required');
  }
  const result = await authService.verifyEmail(token);
  success(res, result, 'Email verified successfully');
});

export const resendVerificationController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  const result = await authService.resendVerification(req.user.userId);
  success(res, { sent: true, ...result }, 'Verification email sent');
});

export const meController = asyncHandler(async (req: Request, res: Response) => {
  success(res, req.user ?? req.actor ?? null);
});

export const loginHistoryController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  const pagination = parsePagination(req.query as Record<string, unknown>);
  const result = await authService.getLoginHistory(
    req.user.userId,
    req.clinicId ?? req.user.clinicId,
    pagination
  );
  paginated(res, result.items, result.meta);
});

export const listSessionsController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  const sessions = await authService.listSessions(
    req.user.userId,
    req.clinicId ?? req.user.clinicId,
    req.sessionId
  );
  success(res, sessions);
});

export const revokeSessionController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  await authService.revokeSession(
    req.user.userId,
    req.clinicId ?? req.user.clinicId,
    req.params.sessionId!
  );
  success(res, { revoked: true }, 'Session revoked');
});

export const csrfTokenController = asyncHandler(async (req: Request, res: Response) => {
  const csrfToken = req.csrfToken ? req.csrfToken(true) : '';
  success(res, { csrfToken });
});

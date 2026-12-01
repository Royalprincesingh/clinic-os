import cookieParser from 'cookie-parser';
import cors from 'cors';
import { doubleCsrf } from 'csrf-csrf';
import express, { type Express, type RequestHandler } from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import swaggerUi from 'swagger-ui-express';
import { getDatabaseHealth, pingDatabase } from './config/database.js';
import { config, corsOptions, swaggerSpec } from './config/index.js';
import { isRedisReady, pingRedis } from './config/redis.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { requestLogger } from './middleware/requestLogger.js';
import { apiRouter } from './modules/index.js';

const CSRF_SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function createCsrfProtectionMiddleware(): RequestHandler {
  const { doubleCsrfProtection } = doubleCsrf({
    getSecret: () => config.auth.csrfSecret,
    getSessionIdentifier: () => '',
    cookieName: config.auth.cookieSecure ? '__Host-clinic.x-csrf-token' : 'clinic.x-csrf-token',
    cookieOptions: {
      sameSite: config.auth.cookieSameSite,
      path: '/',
      secure: config.auth.cookieSecure,
      httpOnly: true,
      ...(config.auth.cookieDomain ? { domain: config.auth.cookieDomain } : {})
    },
    size: 32,
    ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
    getTokenFromRequest: (req) => {
      const headerToken = req.headers['x-csrf-token'] ?? req.headers['x-xsrf-token'];
      if (typeof headerToken === 'string') return headerToken;
      if (Array.isArray(headerToken) && headerToken[0]) return headerToken[0];
      return undefined;
    },
    skipCsrfProtection: (req) => {
      if (CSRF_SAFE_METHODS.has(req.method)) {
        return true;
      }

      // Skip CSRF validation when no auth cookies are present (e.g. pure Bearer API clients or initial login)
      const hasAuthCookie = Boolean(req.cookies?.refreshToken || req.cookies?.accessToken);
      if (!hasAuthCookie) {
        return true;
      }

      // Public unauthenticated recovery/verification endpoints do not depend on cookie auth
      const normalizedPath = req.path;
      if (
        normalizedPath === `${config.app.apiPrefix}/auth/login` ||
        normalizedPath === `${config.app.apiPrefix}/auth/register` ||
        normalizedPath === `${config.app.apiPrefix}/auth/register-clinic` ||
        normalizedPath === `${config.app.apiPrefix}/auth/forgot-password` ||
        normalizedPath === `${config.app.apiPrefix}/auth/reset-password` ||
        normalizedPath === `${config.app.apiPrefix}/auth/verify-email`
      ) {
        return true;
      }

      // Require CSRF validation on cookie-based auth endpoints (/auth/refresh, /auth/logout, etc.)
      // and whenever a state-changing request authenticates via cookies without a Bearer header.
      const hasBearerHeader = Boolean(req.headers.authorization?.startsWith('Bearer '));
      const isCookieAuthEndpoint = normalizedPath.startsWith(`${config.app.apiPrefix}/auth/`);

      if (isCookieAuthEndpoint) {
        return false;
      }

      return hasBearerHeader && !req.cookies?.accessToken;
    }
  });

  return doubleCsrfProtection as unknown as RequestHandler;
}

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', config.app.trustProxy);

  // Correlation ID + structured request logging
  app.use(requestLogger);

  // Security headers, CORS, cookies & body parsing
  app.use(helmet({contentSecurityPolicy:{directives:{'upgrade-insecure-requests':config.app.isProduction?[]:null,'frame-src':["'self'",'blob:']}}}));
  app.use(cors(corsOptions));
  app.use(cookieParser(config.auth.cookieSecret) as unknown as RequestHandler);
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Double-submit CSRF protection for cookie-based auth
  app.use(createCsrfProtectionMiddleware());

  // Health checks
  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      status: 'ok',
      service: config.app.name,
      version: config.app.version,
      database: getDatabaseHealth(),
      redis: isRedisReady() ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString()
    });
  });

  app.get('/health/live', (_req, res) => {
    res.json({
      success: true,
      status: 'alive',
      timestamp: new Date().toISOString()
    });
  });

  app.get('/health/ready', async (_req, res) => {
    const [dbHealthy, redisHealthy] = await Promise.all([pingDatabase(), pingRedis()]);
    const ready = dbHealthy;

    res.status(ready ? 200 : 503).json({
      success: ready,
      status: ready ? 'ready' : 'degraded',
      checks: {
        database: dbHealthy ? 'up' : 'down',
        redis: redisHealthy ? 'up' : 'down'
      },
      timestamp: new Date().toISOString()
    });
  });

  // Swagger OpenAPI specification & UI
  app.get('/docs.json', (_req, res) => {
    res.json(swaggerSpec);
  });
  app.use(
    '/docs',
    ...(swaggerUi.serve as unknown as RequestHandler[]),
    swaggerUi.setup(swaggerSpec, {
      swaggerOptions: {
        persistAuthorization: true
      }
    }) as unknown as RequestHandler
  );

  // Mount API routes with rate limiting
  app.use(config.app.apiPrefix, apiRateLimiter, apiRouter);

  // Serve unified frontend in production / when built
  const frontendDist = fs.existsSync(path.resolve(process.cwd(), 'frontend/dist'))
    ? path.resolve(process.cwd(), 'frontend/dist')
    : path.resolve(process.cwd(), '../frontend/dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist,{setHeaders:(res,file)=>{if(file.endsWith('.html'))res.setHeader('Cache-Control','no-store');}}));
    app.get('*', (req, res, next) => {
      if (
        req.path.startsWith('/api') ||
        req.path.startsWith('/health') ||
        req.path.startsWith('/docs') ||
        req.path.startsWith('/socket.io') || req.path.startsWith('/assets/') || path.extname(req.path)!==''
      ) {
        return next();
      }
      res.setHeader('Cache-Control','no-store');
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  // 404 & global error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

import type { NextFunction, Request, RequestHandler, Response } from 'express';
import {
  RateLimiterMemory,
  RateLimiterRedis,
  type RateLimiterAbstract,
  type RateLimiterRes
} from 'rate-limiter-flexible';
import { config } from '../config/index.js';
import { getRedisClient, isRedisReady } from '../config/redis.js';
import { ErrorCode, RateLimitError } from '../shared/errors.js';

export type RateLimitKeyStrategy = 'ip' | 'user' | 'ip_and_user' | 'ip_and_email';

export interface RateLimiterConfig {
  keyPrefix: string;
  points: number;
  durationSeconds: number;
  blockDurationSeconds?: number;
  keyStrategy?: RateLimitKeyStrategy;
  code?: ErrorCode | string;
  message?: string;
  skipInTest?: boolean;
}

function buildKey(req: Request, strategy: RateLimitKeyStrategy): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const userId = req.user?.userId ?? req.actor?.userId;

  switch (strategy) {
    case 'user':
      return userId ? `user:${userId}` : `ip:${ip}`;
    case 'ip_and_user':
      return userId ? `ip:${ip}:user:${userId}` : `ip:${ip}`;
    case 'ip_and_email': {
      const email =
        typeof (req.body as Record<string, unknown> | undefined)?.email === 'string'
          ? ((req.body as Record<string, unknown>).email as string).trim().toLowerCase()
          : '';
      return email ? `ip:${ip}:email:${email}` : `ip:${ip}`;
    }
    case 'ip':
    default:
      return `ip:${ip}`;
  }
}

function isRateLimiterRes(err: unknown): err is RateLimiterRes {
  return (
    typeof err === 'object' &&
    err !== null &&
    'msBeforeNext' in err &&
    'remainingPoints' in err
  );
}

export function createRateLimiter(options: RateLimiterConfig): RequestHandler {
  const memoryLimiter = new RateLimiterMemory({
    keyPrefix: options.keyPrefix,
    points: options.points,
    duration: options.durationSeconds,
    blockDuration: options.blockDurationSeconds ?? 0
  });

  let redisLimiter: RateLimiterRedis | null = null;

  function getActiveLimiter(): RateLimiterAbstract {
    if (isRedisReady()) {
      if (!redisLimiter) {
        redisLimiter = new RateLimiterRedis({
          storeClient: getRedisClient(),
          keyPrefix: options.keyPrefix,
          points: options.points,
          duration: options.durationSeconds,
          blockDuration: options.blockDurationSeconds ?? 0,
          insuranceLimiter: memoryLimiter
        });
      }
      return redisLimiter;
    }
    return memoryLimiter;
  }

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (options.skipInTest && config.app.isTest) {
      next();
      return;
    }

    const key = buildKey(req, options.keyStrategy ?? 'ip');
    const limiter = getActiveLimiter();

    try {
      const rlRes = await limiter.consume(key, 1);
      res.setHeader('X-RateLimit-Limit', String(options.points));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, rlRes.remainingPoints)));
      res.setHeader('X-RateLimit-Reset', String(Math.ceil(rlRes.msBeforeNext / 1000)));
      next();
    } catch (err) {
      if (isRateLimiterRes(err)) {
        const retryAfterSeconds = Math.max(1, Math.ceil((err.msBeforeNext ?? 1000) / 1000));
        res.setHeader('Retry-After', String(retryAfterSeconds));
        res.setHeader('X-RateLimit-Limit', String(options.points));
        res.setHeader('X-RateLimit-Remaining', '0');
        res.setHeader('X-RateLimit-Reset', String(retryAfterSeconds));

        next(
          new RateLimitError(
            options.message ?? 'Too many requests, please try again later',
            options.code ?? ErrorCode.RATE_LIMIT_EXCEEDED,
            { retryAfterSeconds }
          )
        );
        return;
      }

      // If Redis store fails unexpectedly without insurance, fail open rather than blocking traffic
      next();
    }
  };
}

export const apiRateLimiter: RequestHandler = createRateLimiter({
  keyPrefix: 'rl:api',
  points: config.rateLimit.maxRequests,
  durationSeconds: Math.max(1, Math.floor(config.rateLimit.windowMs / 1000)),
  keyStrategy: 'ip_and_user',
  code: ErrorCode.RATE_LIMIT_EXCEEDED,
  message: 'Too many requests, please try again later'
});

export const authRateLimiter: RequestHandler = createRateLimiter({
  keyPrefix: 'rl:auth',
  points: config.rateLimit.authMaxRequests,
  durationSeconds: Math.max(1, Math.floor(config.rateLimit.authWindowMs / 1000)),
  keyStrategy: 'ip_and_email',
  code: ErrorCode.AUTH_RATE_LIMIT_EXCEEDED,
  message: 'Too many authentication attempts, please wait before retrying'
});

export const sensitiveRateLimiter: RequestHandler = createRateLimiter({
  keyPrefix: 'rl:sensitive',
  points: 10,
  durationSeconds: 900,
  keyStrategy: 'ip_and_user',
  code: ErrorCode.RATE_LIMIT_EXCEEDED,
  message: 'Too many sensitive requests, please wait before retrying'
});

export const passwordResetRateLimiter: RequestHandler = createRateLimiter({
  keyPrefix: 'rl:pwreset',
  points: 5,
  durationSeconds: 3600,
  keyStrategy: 'ip_and_email',
  code: ErrorCode.AUTH_RATE_LIMIT_EXCEEDED,
  message: 'Too many password reset requests, please try again later'
});

export function requestContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  const existing = req.header('x-request-id');
  const requestId = existing && existing.trim() ? existing.trim() : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

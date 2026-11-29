import { AsyncLocalStorage } from 'node:async_hooks';
import pino, { type Logger } from 'pino';
import winston from 'winston';
import { config } from '../config/index.js';

export interface RequestLogContext {
  requestId: string;
  clinicId?: string;
  branchId?: string;
  userId?: string;
}

export const requestContextStorage = new AsyncLocalStorage<RequestLogContext>();

export function getCorrelationId(): string | undefined {
  return requestContextStorage.getStore()?.requestId;
}

export function getRequestLogContext(): RequestLogContext | undefined {
  return requestContextStorage.getStore();
}

export function updateCorrelationContext(patch: Partial<RequestLogContext>): void {
  const store = requestContextStorage.getStore();
  if (store) {
    Object.assign(store, patch);
  }
}

export function runWithCorrelationId<T>(context: RequestLogContext, fn: () => T): T {
  return requestContextStorage.run(context, fn);
}

const resolvedLevel = config.app.isTest
  ? 'silent'
  : config.app.logLevel || (config.app.isDevelopment ? 'debug' : 'info');

export const logger: Logger = pino({
  name: 'clinic-os-api',
  level: resolvedLevel,
  base: {
    service: config.app.name,
    env: config.app.nodeEnv
  },
  redact: {
    paths: [
      'password',
      'passwordHash',
      'currentPassword',
      'newPassword',
      'token',
      'accessToken',
      'refreshToken',
      'authorization',
      'cookie',
      'secret',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.accessToken',
      '*.refreshToken',
      'req.headers.authorization',
      'req.headers.cookie'
    ],
    censor: '[REDACTED]'
  },
  mixin() {
    const ctx = requestContextStorage.getStore();
    if (!ctx) return {};
    return {
      requestId: ctx.requestId,
      ...(ctx.clinicId ? { clinicId: ctx.clinicId } : {}),
      ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
      ...(ctx.userId ? { userId: ctx.userId } : {})
    };
  },
  timestamp: pino.stdTimeFunctions.isoTime
});

export function getContextLogger(bindings?: Record<string, unknown>): Logger {
  return bindings ? logger.child(bindings) : logger;
}

export const auditFileLogger = winston.createLogger({
  level: config.app.isDevelopment ? 'debug' : 'info',
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [
    new winston.transports.Console({
      silent: config.app.isTest
    })
  ]
});

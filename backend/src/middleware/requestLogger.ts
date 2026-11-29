import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/index.js';
import { logger, runWithCorrelationId } from '../shared/logger.js';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const existingId = req.header('x-request-id')?.trim();
  const requestId = existingId && existingId.length > 0 ? existingId : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = process.hrtime.bigint();

  runWithCorrelationId({ requestId }, () => {
    res.on('finish', () => {
      if (config.app.isTest && config.app.logLevel !== 'debug') {
        return;
      }

      const elapsedNs = process.hrtime.bigint() - startedAt;
      const durationMs = Number(elapsedNs) / 1_000_000;
      const statusCode = res.statusCode;

      const logPayload = {
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        ip: req.ip,
        userAgent: req.header('user-agent'),
        clinicId: req.clinicId ?? req.tenantId,
        branchId: req.branchId,
        userId: req.user?.userId ?? req.actor?.userId
      };

      if (statusCode >= 500) {
        logger.error(logPayload, 'HTTP request failed');
      } else if (statusCode >= 400) {
        logger.warn(logPayload, 'HTTP request warning');
      } else {
        logger.info(logPayload, 'HTTP request completed');
      }
    });

    next();
  });
}

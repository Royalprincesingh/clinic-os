import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { config } from '../config/index.js';
import { AppError, ErrorCode } from '../shared/errors.js';
import { logger } from '../shared/logger.js';
import { error as sendErrorResponse } from '../shared/response.js';

function formatZodIssues(err: ZodError): Record<string, string[]> {
  const issues: Record<string, string[]> = {};
  for (const issue of err.issues) {
    const path = issue.path.length > 0 ? issue.path.join('.') : '_root';
    if (!issues[path]) {
      issues[path] = [];
    }
    issues[path].push(issue.message);
  }
  return issues;
}

export function notFoundHandler(req: Request, res: Response): void {
  sendErrorResponse(res, {
    statusCode: StatusCodes.NOT_FOUND,
    code: ErrorCode.ROUTE_NOT_FOUND,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    requestId: req.requestId
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const includeStack = !config.app.isProduction && err instanceof Error ? err.stack : undefined;

  if (err instanceof ZodError) {
    sendErrorResponse(res, {
      statusCode: StatusCodes.BAD_REQUEST,
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Validation failed',
      issues: formatZodIssues(err),
      requestId: req.requestId,
      stack: includeStack
    });
    return;
  }

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(
        {
          err,
          code: err.code,
          statusCode: err.statusCode,
          requestId: req.requestId,
          path: req.originalUrl,
          method: req.method
        },
        err.message
      );
    } else {
      logger.warn(
        {
          code: err.code,
          statusCode: err.statusCode,
          requestId: req.requestId,
          path: req.originalUrl,
          method: req.method
        },
        err.message
      );
    }

    sendErrorResponse(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      issues: err.details,
      requestId: req.requestId,
      stack: includeStack
    });
    return;
  }

  // Handle Mongoose validation errors
  if (err instanceof mongoose.Error.ValidationError) {
    const issues: Record<string, string[]> = {};
    for (const [field, val] of Object.entries(err.errors)) {
      issues[field] = [val.message];
    }
    sendErrorResponse(res, {
      statusCode: StatusCodes.BAD_REQUEST,
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Database validation failed',
      issues,
      requestId: req.requestId,
      stack: includeStack
    });
    return;
  }

  // Handle Mongoose CastError (invalid ObjectId, etc.)
  if (err instanceof mongoose.Error.CastError) {
    sendErrorResponse(res, {
      statusCode: StatusCodes.BAD_REQUEST,
      code: ErrorCode.BAD_REQUEST,
      message: `Invalid ${err.path}: ${String(err.value)}`,
      requestId: req.requestId,
      stack: includeStack
    });
    return;
  }

  // Handle MongoDB duplicate key errors (E11000)
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    const keyValue = (err as { keyValue?: Record<string, unknown> }).keyValue;
    const fields = keyValue ? Object.keys(keyValue).join(', ') : 'resource';
    sendErrorResponse(res, {
      statusCode: StatusCodes.CONFLICT,
      code: ErrorCode.CONFLICT,
      message: `Duplicate value for ${fields}`,
      requestId: req.requestId,
      stack: includeStack
    });
    return;
  }

  // Handle CSRF token errors from csrf-csrf / http-errors
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    ((err as { code?: string }).code === 'EBADCSRFTOKEN' ||
      (err as { code?: string }).code === ErrorCode.CSRF_INVALID)
  ) {
    sendErrorResponse(res, {
      statusCode: StatusCodes.FORBIDDEN,
      code: ErrorCode.CSRF_INVALID,
      message: 'Invalid or missing CSRF token',
      requestId: req.requestId
    });
    return;
  }

  // Handle malformed JSON body syntax errors
  if (err instanceof SyntaxError && 'body' in err) {
    sendErrorResponse(res, {
      statusCode: StatusCodes.BAD_REQUEST,
      code: ErrorCode.BAD_REQUEST,
      message: 'Invalid JSON request body',
      requestId: req.requestId
    });
    return;
  }

  // Handle JWT errors if thrown directly
  if (err instanceof Error && (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError')) {
    sendErrorResponse(res, {
      statusCode: StatusCodes.UNAUTHORIZED,
      code: err.name === 'TokenExpiredError' ? ErrorCode.TOKEN_EXPIRED : ErrorCode.TOKEN_INVALID,
      message: 'Invalid or expired authentication token',
      requestId: req.requestId
    });
    return;
  }

  logger.error(
    {
      err,
      requestId: req.requestId,
      path: req.originalUrl,
      method: req.method
    },
    'Unhandled API error'
  );

  sendErrorResponse(res, {
    statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
    code: ErrorCode.INTERNAL_SERVER_ERROR,
    message: config.app.isProduction
      ? 'An unexpected error occurred'
      : err instanceof Error
        ? err.message
        : 'Unexpected server error',
    requestId: req.requestId,
    stack: includeStack
  });
}

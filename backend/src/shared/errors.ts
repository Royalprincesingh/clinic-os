import { StatusCodes } from 'http-status-codes';

export enum ErrorCode {
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  BAD_REQUEST = 'BAD_REQUEST',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  NOT_FOUND = 'NOT_FOUND',
  ROUTE_NOT_FOUND = 'ROUTE_NOT_FOUND',
  UNAUTHORIZED = 'UNAUTHORIZED',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  TOKEN_INVALID = 'TOKEN_INVALID',
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED',
  FORBIDDEN = 'FORBIDDEN',
  CONFLICT = 'CONFLICT',
  TENANT_ERROR = 'TENANT_ERROR',
  TENANT_REQUIRED = 'TENANT_REQUIRED',
  TENANT_SUSPENDED = 'TENANT_SUSPENDED',
  BRANCH_ACCESS_DENIED = 'BRANCH_ACCESS_DENIED',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  AUTH_RATE_LIMIT_EXCEEDED = 'AUTH_RATE_LIMIT_EXCEEDED',
  CSRF_INVALID = 'CSRF_INVALID',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE'
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode | string;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode = StatusCodes.INTERNAL_SERVER_ERROR,
    code: ErrorCode | string = ErrorCode.INTERNAL_ERROR,
    details?: unknown,
    isOperational = true
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    this.details = details;
    Error.captureStackTrace(this, new.target);
  }
}

export class ValidationError extends AppError {
  constructor(
    message = 'Validation failed',
    details?: unknown,
    statusCode = StatusCodes.BAD_REQUEST
  ) {
    super(message, statusCode, ErrorCode.VALIDATION_ERROR, details);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(message, StatusCodes.BAD_REQUEST, ErrorCode.BAD_REQUEST, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    message = 'Authentication required',
    code: ErrorCode | string = ErrorCode.UNAUTHORIZED,
    details?: unknown
  ) {
    super(message, StatusCodes.UNAUTHORIZED, code, details);
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = 'Insufficient permissions',
    code: ErrorCode | string = ErrorCode.FORBIDDEN,
    details?: unknown
  ) {
    super(message, StatusCodes.FORBIDDEN, code, details);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource', details?: unknown) {
    super(`${resource} not found`, StatusCodes.NOT_FOUND, ErrorCode.NOT_FOUND, details);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict', details?: unknown) {
    super(message, StatusCodes.CONFLICT, ErrorCode.CONFLICT, details);
  }
}

export class TenantError extends AppError {
  constructor(
    message = 'Tenant context error',
    code: ErrorCode | string = ErrorCode.TENANT_ERROR,
    statusCode = StatusCodes.FORBIDDEN,
    details?: unknown
  ) {
    super(message, statusCode, code, details);
  }
}

export class RateLimitError extends AppError {
  constructor(
    message = 'Too many requests, please try again later',
    code: ErrorCode | string = ErrorCode.RATE_LIMIT_EXCEEDED,
    details?: unknown
  ) {
    super(message, StatusCodes.TOO_MANY_REQUESTS, code, details);
  }
}

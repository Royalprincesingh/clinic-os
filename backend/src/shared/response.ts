import type { Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { PaginationMeta } from '@clinic-os/shared-types';
import { ErrorCode } from './errors.js';
import type { CursorPaginationMeta } from './pagination.js';

export interface SuccessResponseOptions {
  statusCode?: number;
  message?: string;
  meta?: PaginationMeta | CursorPaginationMeta | Record<string, unknown>;
}

export interface ErrorResponsePayload {
  message: string;
  code?: ErrorCode | string;
  statusCode?: number;
  issues?: unknown;
  requestId?: string;
  stack?: string;
}

export function success<T>(
  res: Response,
  data: T,
  messageOrOptions?: string | SuccessResponseOptions,
  statusCode = StatusCodes.OK
): Response {
  const options: SuccessResponseOptions =
    typeof messageOrOptions === 'string'
      ? { message: messageOrOptions, statusCode }
      : messageOrOptions ?? {};

  const resolvedStatus = options.statusCode ?? statusCode;
  const requestId = res.req?.requestId;

  return res.status(resolvedStatus).json({
    success: true,
    ...(options.message ? { message: options.message } : {}),
    data,
    ...(options.meta ? { meta: options.meta } : {}),
    ...(requestId ? { requestId } : {})
  });
}

export function created<T>(res: Response, data: T, message = 'Created'): Response {
  return success(res, data, { statusCode: StatusCodes.CREATED, message });
}

export function paginated<T>(
  res: Response,
  data: T[],
  meta: PaginationMeta | CursorPaginationMeta,
  message?: string
): Response {
  return success(res, data, { statusCode: StatusCodes.OK, message, meta });
}

export function noContent(res: Response): Response {
  return res.status(StatusCodes.NO_CONTENT).send();
}

export function error(res: Response, payload: ErrorResponsePayload): Response {
  const statusCode = payload.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
  const requestId = payload.requestId ?? res.req?.requestId;

  return res.status(statusCode).json({
    success: false,
    code: payload.code ?? ErrorCode.INTERNAL_ERROR,
    message: payload.message,
    ...(payload.issues !== undefined ? { issues: payload.issues } : {}),
    ...(requestId ? { requestId } : {}),
    ...(payload.stack ? { stack: payload.stack } : {})
  });
}

// Backward-compatible aliases used across existing controllers
export const sendSuccess = success;
export const sendCreated = created;
export const sendPaginated = paginated;
export const sendError = error;

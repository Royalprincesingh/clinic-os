import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny } from 'zod';
import { ValidationError } from '../shared/errors.js';

export interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
  headers?: ZodTypeAny;
}

function collectZodIssues(
  source: string,
  err: ZodError,
  target: Record<string, string[]>
): void {
  for (const issue of err.issues) {
    const fieldPath = issue.path.length > 0 ? `${source}.${issue.path.join('.')}` : source;
    if (!target[fieldPath]) {
      target[fieldPath] = [];
    }
    target[fieldPath].push(issue.message);
  }
}

export function validate(schemas: ValidationSchemas) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const issues: Record<string, string[]> = {};

    try {
      if (schemas.params) {
        const result = await schemas.params.safeParseAsync(req.params);
        if (!result.success) {
          collectZodIssues('params', result.error, issues);
        } else {
          req.params = result.data as Record<string, string>;
        }
      }

      if (schemas.query) {
        const result = await schemas.query.safeParseAsync(req.query);
        if (!result.success) {
          collectZodIssues('query', result.error, issues);
        } else {
          req.query = result.data as Request['query'];
        }
      }

      if (schemas.body) {
        const result = await schemas.body.safeParseAsync(req.body);
        if (!result.success) {
          collectZodIssues('body', result.error, issues);
        } else {
          req.body = result.data;
        }
      }

      if (schemas.headers) {
        const result = await schemas.headers.safeParseAsync(req.headers);
        if (!result.success) {
          collectZodIssues('headers', result.error, issues);
        }
      }

      if (Object.keys(issues).length > 0) {
        next(new ValidationError('Request validation failed', issues));
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

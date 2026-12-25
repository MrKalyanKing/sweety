import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { AppError } from '../shared/errors/app-error.js';
export function validate(
  schema: z.ZodTypeAny,
  source: 'body' | 'query' | 'params' = 'body'
): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const errors = parsed.error.flatten();
      return next(
        new AppError(
          400,
          parsed.error.issues[0]?.message ?? 'Invalid request',
          errors.fieldErrors as Record<string, string[]>
        )
      );
    }
    res.locals[source] = parsed.data;
    next();
  };
}

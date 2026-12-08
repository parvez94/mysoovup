import type { RequestHandler } from 'express';
import type { ZodTypeAny, z } from 'zod';
import { AppError } from '../utils/AppError.js';

type Part = 'body' | 'query' | 'params';

/** Validates req[part] with a zod schema and stores the parsed result in res.locals[part]. */
export function validate<S extends ZodTypeAny>(schema: S, part: Part = 'body'): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || part;
        if (!fields[key]) fields[key] = issue.message;
      }
      return next(AppError.badRequest('Please check the highlighted fields', fields));
    }
    res.locals[part] = result.data as z.infer<S>;
    next();
  };
}

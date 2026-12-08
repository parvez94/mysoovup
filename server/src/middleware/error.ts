import fs from 'node:fs/promises';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import multer from 'multer';
import { env, isProd } from '../config/env.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

/** Deletes temp upload files when a request fails, so storage/tmp doesn't fill up. */
function cleanupUploads(req: Parameters<ErrorRequestHandler>[1]) {
  const files: Express.Multer.File[] = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...req.files);
  else if (req.files) for (const list of Object.values(req.files)) files.push(...list);
  for (const f of files) if (f.path) void fs.rm(f.path, { force: true });
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  cleanupUploads(req);
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: { message: err.message, code: err.code, details: err.details } });
    return;
  }

  if (err instanceof multer.MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    res.status(tooBig ? 413 : 400).json({
      error: {
        message: tooBig ? `That file is too large. The limit is ${env.MAX_AUDIO_MB} MB for audio and 8 MB for images.` : err.message,
        code: tooBig ? 'FILE_TOO_LARGE' : 'BAD_REQUEST',
        details: err.field ? { [err.field]: tooBig ? 'Too large' : err.message } : undefined,
      },
    });
    return;
  }

  // Duplicate key (unique index)
  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'value';
    res.status(409).json({ error: { message: `That ${field} is already taken`, code: 'CONFLICT', details: { [field]: 'Already taken' } } });
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: { message: `Invalid ${err.path}`, code: 'BAD_REQUEST' } });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    res.status(400).json({ error: { message: 'Validation failed', code: 'BAD_REQUEST', details } });
    return;
  }

  console.error(err);
  res.status(500).json({ error: { message: isProd ? 'Something went wrong' : String(err?.message ?? err), code: 'INTERNAL' } });
};

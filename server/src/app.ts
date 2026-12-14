import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { env, isProd } from './config/env.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { catalogRouter } from './modules/catalog/catalog.routes.js';
import { studioRouter } from './modules/studio/studio.routes.js';
import { listenerRouter } from './modules/catalog/listener.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { FOLDERS, PUBLIC_FOLDERS, STORAGE_ROOT, ensureStorageDirs } from './services/storage.js';
import path from 'node:path';
import { errorHandler, notFoundHandler } from './middleware/error.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1); // behind Nginx in production
  app.disable('x-powered-by');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  if (!isProd) app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
  });

  // While MongoDB is (re)connecting, answer API calls with a clear 503 instead of hanging.
  app.use('/api', (req, res, next) => {
    if (mongoose.connection.readyState === 1 || req.path === '/health') return next();
    res.status(503).json({ error: { message: 'mysoovup is starting up. Try again in a few seconds.', code: 'DB_UNAVAILABLE' } });
  });

  app.use('/api/auth', authRouter);
  app.use('/api', catalogRouter);
  app.use('/api', listenerRouter);
  app.use('/api/studio', studioRouter);
  app.use('/api/admin', adminRouter);

  // Public media (streaming audio, previews, images). Supports range requests for seeking.
  // In production Nginx serves this folder directly; this is the fallback.
  ensureStorageDirs();
  for (const folder of PUBLIC_FOLDERS) {
    app.use(
      `/media/${FOLDERS[folder]}`,
      express.static(path.join(STORAGE_ROOT, FOLDERS[folder]), { immutable: true, maxAge: '365d', fallthrough: false, index: false }),
    );
  }

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}

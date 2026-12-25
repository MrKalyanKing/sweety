import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import type { Database } from './database/db.js';
import type { Config } from './config/env.js';
import { authRoutes } from './modules/authentication/routes/auth-routes.js';
import { readingRoutes } from './modules/readings/routes/reading-routes.js';
import { doctorRoutes } from './modules/doctor/routes/doctor-routes.js';
import { reportRoutes } from './modules/reports/routes/report-routes.js';
import { errorHandler } from './middleware/error-handler.js';
import { AppError } from './shared/errors/app-error.js';
import type { ReportCache } from './shared/cache/report-cache.js';
export function createApp(db: Database, config: Config, cache?: ReportCache) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => callback(null, !origin || origin === config.CLIENT_ORIGIN),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { message: 'Too many requests. Try again shortly.' },
    })
  );
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', async (req, res) => {
    await db.query('SELECT 1');
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(db, config));
  app.use('/api/readings', readingRoutes(db, config));
  app.use('/api/doctor', doctorRoutes(db, config));
  app.use('/api/reports', reportRoutes(db, config, cache));
  app.use((req, res, next) => next(new AppError(404, 'Endpoint not found.')));
  app.use(errorHandler);
  return app;
}

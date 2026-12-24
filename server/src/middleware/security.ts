import type { RequestHandler } from 'express';
import { AppError } from '../shared/errors/app-error.js';
import type { Config } from '../config/env.js';
// Browsers provide Origin on state-changing fetch; same-origin dev proxy forwards it.
// CLI clients that omit Origin are allowed unless Fetch Metadata identifies cross-site usage.
export const originGuard =
  (config: Config): RequestHandler =>
  (req, res, next) => {
    const origin = req.header('Origin');
    if (
      (origin && origin !== config.CLIENT_ORIGIN) ||
      req.header('Sec-Fetch-Site') === 'cross-site'
    )
      return next(new AppError(403, 'Request origin is not allowed.'));
    next();
  };

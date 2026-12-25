import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import type { Config } from '../config/env.js';
import { AppError } from '../shared/errors/app-error.js';
export const authenticate =
  (config: Config, requiredRole: 'patient' | 'doctor' | 'any' = 'patient'): RequestHandler =>
  (req, res, next) => {
    try {
      const token = req.header('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
      if (!token) throw Error();
      const p = jwt.verify(token, config.JWT_ACCESS_SECRET, {
        algorithms: ['HS256'],
        issuer: 'sweety',
        audience: 'sweety-api',
      });
      if (
        typeof p === 'string' ||
        p.type !== 'access' ||
        (p.role !== 'patient' && p.role !== 'doctor') ||
        typeof p.sub !== 'string'
      )
        throw Error();
      if (requiredRole !== 'any' && p.role !== requiredRole) {
        next(new AppError(403, 'Access denied.'));
        return;
      }
      res.locals.userId = p.sub;
      res.locals.role = p.role;
      next();
    } catch {
      next(new AppError(401, 'Authentication required.'));
    }
  };

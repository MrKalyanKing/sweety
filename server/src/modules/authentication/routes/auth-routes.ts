import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { Config } from '../../../config/env.js';
import type { Database } from '../../../database/db.js';
import { validate } from '../../../middleware/validation.js';
import { authenticate } from '../../../middleware/authenticate.js';
import { originGuard } from '../../../middleware/security.js';
import { authController } from '../controllers/auth-controller.js';
import { authService } from '../services/auth-service.js';
import { loginSchema, registerSchema } from '../schemas/auth-schema.js';
export function authRoutes(db: Database, config: Config) {
  const router = Router(),
    c = authController(authService(db, config), config);
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: 'Too many authentication attempts. Try again later.' },
  });
  router.post('/register', originGuard(config), limit, validate(registerSchema), c.register);
  router.post('/login', originGuard(config), limit, validate(loginSchema), c.login);
  router.post('/refresh', originGuard(config), limit, c.refresh);
  router.post('/logout', originGuard(config), c.logout);
  router.get('/me', authenticate(config, 'any'), c.me);
  return router;
}

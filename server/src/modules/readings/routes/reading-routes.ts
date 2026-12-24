import { Router } from 'express';
import type { Database } from '../../../database/db.js';
import type { Config } from '../../../config/env.js';
import { authenticate } from '../../../middleware/authenticate.js';
import { validate } from '../../../middleware/validation.js';
import { readingSchema, readingIdSchema, readingQuerySchema } from '../schemas/reading-schema.js';
import { readingService } from '../services/reading-service.js';
import { readingController } from '../controllers/reading-controller.js';
export function readingRoutes(db: Database, config: Config) {
  const r = Router(),
    c = readingController(readingService(db)),
    s = readingSchema(config.APP_TIME_ZONE);
  r.use(authenticate(config));
  r.get('/', validate(readingQuerySchema, 'query'), c.list);
  r.post('/', validate(s), c.create);
  r.patch(
    '/:id',
    validate(readingIdSchema, 'params'),
    validate(
      s.partial().refine((v) => Object.keys(v).length > 0, 'At least one field is required.')
    ),
    c.update
  );
  r.delete('/:id', validate(readingIdSchema, 'params'), c.remove);
  return r;
}

import { Router } from 'express';
import type { Config } from '../../../config/env.js';
import type { Database } from '../../../database/db.js';
import { authenticate } from '../../../middleware/authenticate.js';
import { validate } from '../../../middleware/validation.js';
import { doctorController } from '../controllers/doctor-controller.js';
import { doctorService } from '../services/doctor-service.js';
import { patientParams, doctorReportQuery } from '../schemas/doctor-schema.js';
export function doctorRoutes(db: Database, config: Config) {
  const router = Router(),
    controller = doctorController(doctorService(db));
  router.get('/patients', authenticate(config, 'doctor'), controller.patients);
  router.get(
    '/patients/:patientId/reports',
    authenticate(config, 'doctor'),
    validate(patientParams, 'params'),
    validate(doctorReportQuery, 'query'),
    controller.report
  );
  return router;
}

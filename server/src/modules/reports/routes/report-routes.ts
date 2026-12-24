import { Router } from 'express';
import type { Database } from '../../../database/db.js';
import type { Config } from '../../../config/env.js';
import { authenticate } from '../../../middleware/authenticate.js';
import { validate } from '../../../middleware/validation.js';
import { reportQuerySchema } from '../schemas/report-schema.js';
import { reportService } from '../services/report-service.js';
import { reportController } from '../controllers/report-controller.js';
export function reportRoutes(db:Database,config:Config){
 const r=Router();r.get('/',authenticate(config),validate(reportQuerySchema,'query'),reportController(reportService(db)));return r;
}

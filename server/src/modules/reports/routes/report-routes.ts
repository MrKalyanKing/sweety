import { Router } from 'express';
import type { Database } from '../../../database/db.js';
import type { Config } from '../../../config/env.js';
import { authenticate } from '../../../middleware/authenticate.js';
import { validate } from '../../../middleware/validation.js';
import { reportQuerySchema, reportRangeSchema } from '../schemas/report-schema.js';
import { reportService } from '../services/report-service.js';
import {
  reportController,
  rangeReportController,
  trendReportController,
} from '../controllers/report-controller.js';
import type { ReportCache } from '../../../shared/cache/report-cache.js';
export function reportRoutes(db: Database, config: Config, cache?: ReportCache) {
  const r = Router(),
    service = reportService(db, cache);
  r.get(
    '/trend',
    authenticate(config),
    validate(reportQuerySchema, 'query'),
    trendReportController(service)
  );
  r.get(
    '/range',
    authenticate(config),
    validate(reportRangeSchema(config.APP_TIME_ZONE), 'query'),
    rangeReportController(service)
  );
  r.get('/', authenticate(config), validate(reportQuerySchema, 'query'), reportController(service));
  return r;
}

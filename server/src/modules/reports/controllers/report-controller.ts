import type { RequestHandler } from 'express';
import type { reportService } from '../services/report-service.js';
export const reportController =
  (service: ReturnType<typeof reportService>): RequestHandler =>
  async (req, res) => {
    res.json(await service.get(res.locals.userId, res.locals.query.date));
  };

export const rangeReportController =
  (service: ReturnType<typeof reportService>): RequestHandler =>
  async (_req, res) => {
    const { startDate, endDate } = res.locals.query;
    res.json(await service.range(res.locals.userId, startDate, endDate));
  };

export const trendReportController =
  (service: ReturnType<typeof reportService>): RequestHandler =>
  async (_req, res) => {
    res.json(await service.trend(res.locals.userId, res.locals.query.date));
  };

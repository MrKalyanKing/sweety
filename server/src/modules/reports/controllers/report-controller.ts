import type { RequestHandler } from 'express';
import type { reportService } from '../services/report-service.js';
export const reportController=(service:ReturnType<typeof reportService>):RequestHandler=>async(req,res)=>{res.json(await service.get(res.locals.userId,res.locals.query.date));};

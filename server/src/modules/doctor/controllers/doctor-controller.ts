import type { RequestHandler } from 'express';
import type { doctorService } from '../services/doctor-service.js';
export function doctorController(service: ReturnType<typeof doctorService>) {
  const patients: RequestHandler = async (_req, res) => {
    res.json({ patients: await service.patients(res.locals.userId) });
  };
  const report: RequestHandler = async (_req, res) => {
    res.json(
      await service.report(res.locals.userId, res.locals.params.patientId, res.locals.query.date)
    );
  };
  return { patients, report };
}

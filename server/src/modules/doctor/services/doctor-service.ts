import type { Database } from '../../../database/db.js';
import { AppError } from '../../../shared/errors/app-error.js';
import * as model from '../models/doctor-model.js';

export function doctorService(db: Database) {
  return {
    patients: (doctorId: string) => model.listAssigned(db, doctorId),
    async report(doctorId: string, patientId: string, date: string) {
      const report = await model.assignedReport(db, doctorId, patientId, date);
      if (!report) throw new AppError(404, 'Patient not found.');
      return report;
    },
  };
}

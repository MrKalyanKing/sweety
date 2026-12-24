import { z } from 'zod';
import { dateSchema } from '../../../shared/utils/dates.js';
export const patientParams = z.object({ patientId: z.string().uuid() }).strict();
export const doctorReportQuery = z.object({ date: dateSchema }).strict();

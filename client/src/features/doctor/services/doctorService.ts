import { api } from '../../../lib/axios';
import type { AssignedPatient } from '../schemas/patientSchema';
import type { Reports } from '../../reports/schemas/reportSchema';
export const doctorService = {
  patients: (signal?: AbortSignal) =>
    api
      .get<{ patients: AssignedPatient[] }>('/doctor/patients', { signal })
      .then((r) => r.data.patients),
  report: (id: string, date: string, signal?: AbortSignal) =>
    api
      .get<Reports>(`/doctor/patients/${encodeURIComponent(id)}/reports`, {
        params: { date },
        signal,
      })
      .then((r) => r.data),
};

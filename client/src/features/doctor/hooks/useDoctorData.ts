import { useEffect, useState } from 'react';
import { doctorService } from '../services/doctorService';
import type { AssignedPatient } from '../schemas/patientSchema';
import type { Reports } from '../../reports/schemas/reportSchema';
import { apiErrorMessage } from '../../../lib/axios';

export function useAssignedPatients(retry: number) {
  const [state, setState] = useState<{
    patients: AssignedPatient[];
    loading: boolean;
    error: string;
  }>({ patients: [], loading: true, error: '' });
  useEffect(() => {
    const controller = new AbortController();
    setState({ patients: [], loading: true, error: '' });
    doctorService
      .patients(controller.signal)
      .then((patients) => {
        if (!controller.signal.aborted) setState({ patients, loading: false, error: '' });
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setState({ patients: [], loading: false, error: apiErrorMessage(e) });
      });
    return () => controller.abort();
  }, [retry]);
  return state;
}
export function useAssignedReport(id: string, date: string, retry: number) {
  const key = `${id}:${date}:${retry}`;
  const [state, setState] = useState<{ key: string; report: Reports | null; error: string }>({
    key: '',
    report: null,
    error: '',
  });
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    doctorService
      .report(id, date, controller.signal)
      .then((report) => {
        if (!controller.signal.aborted) setState({ key, report, error: '' });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setState({ key, report: null, error: apiErrorMessage(e) });
      });
    return () => controller.abort();
  }, [id, date, key]);
  return {
    report: state.key === key ? state.report : null,
    error: state.key === key ? state.error : '',
    loading: !!id && state.key !== key,
  };
}

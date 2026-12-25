import { useCallback, useEffect, useState } from 'react';
import type { Reports } from '../schemas/reportSchema';
import { reportService } from '../services/reportService';
import { apiErrorMessage } from '../../../lib/axios';
export function useReports(date: string, enabled = true) {
  const [state, setState] = useState<{
    date: string;
    reports: Reports | null;
    error: string;
    loading: boolean;
  }>({ date, reports: null, error: '', loading: true });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((n) => n + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setState({ date, reports: null, error: '', loading: true });
    reportService
      .get(date, controller.signal)
      .then((reports) => {
        if (!controller.signal.aborted) setState({ date, reports, error: '', loading: false });
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setState({ date, reports: null, error: apiErrorMessage(e), loading: false });
      });
    return () => controller.abort();
  }, [date, version, enabled]);
  return {
    ...(state.date === date ? state : { date, reports: null, loading: true, error: '' }),
    reload,
  };
}

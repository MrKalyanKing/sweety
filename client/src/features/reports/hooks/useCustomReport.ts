import { useCallback, useEffect, useState } from 'react';
import type { CustomReport, ReportRange } from '../schemas/reportSchema';
import { reportService } from '../services/reportService';
import { apiErrorMessage } from '../../../lib/axios';

export function useCustomReport(range: ReportRange) {
  const { startDate, endDate } = range;
  const [version, setVersion] = useState(0);
  const key = `${startDate}:${endDate}:${version}`;
  const [state, setState] = useState<{ key: string; report: CustomReport | null; error: string }>({
    key: '',
    report: null,
    error: '',
  });
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    reportService
      .range({ startDate, endDate }, controller.signal)
      .then((report) => {
        if (!controller.signal.aborted) setState({ key, report, error: '' });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setState({ key, report: null, error: apiErrorMessage(e) });
      });
    return () => controller.abort();
  }, [key, startDate, endDate]);
  const current = state.key === key;
  return {
    report: current ? state.report : null,
    error: current ? state.error : '',
    loading: !current,
    reload,
  };
}

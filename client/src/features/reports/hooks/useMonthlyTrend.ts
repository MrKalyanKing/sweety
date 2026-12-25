import { useCallback, useEffect, useState } from 'react';
import { reportService } from '../services/reportService';
import type { MonthlyTrend } from '../schemas/trendSchema';
import { apiErrorMessage } from '../../../lib/axios';

type State = { month: string; trend: MonthlyTrend | null; loading: boolean; error: string };
const initial = (month: string): State => ({ month, trend: null, loading: true, error: '' });
/** Changing days within the same selected month does not fetch the same trend again. */
export function useMonthlyTrend(date: string) {
  const month = date.slice(0, 7) + '-01';
  const [state, setState] = useState<State>(() => initial(month));
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((n) => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setState(initial(month));
    reportService
      .trend(month, controller.signal)
      .then((trend) => {
        if (!controller.signal.aborted) setState({ month, trend, loading: false, error: '' });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ month, trend: null, loading: false, error: apiErrorMessage(error) });
      });
    return () => controller.abort();
  }, [month, version]);
  return { ...(state.month === month ? state : initial(month)), reload };
}

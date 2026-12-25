import { useCallback, useEffect, useState } from 'react';
import { readingService } from '../services/readingService';
import { apiErrorMessage } from '../../../lib/axios';
import type { Reading } from '../schemas/readingSchema';
export function useReadings(date: string) {
  const [state, setState] = useState<{
    date: string;
    readings: Reading[];
    loading: boolean;
    error: string;
  }>({ date, readings: [], loading: true, error: '' });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({
      date,
      readings: previous.date === date ? previous.readings : [],
      loading: true,
      error: '',
    }));
    readingService
      .list(date, controller.signal)
      .then((readings) => {
        if (!controller.signal.aborted) setState({ date, readings, loading: false, error: '' });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ date, readings: [], loading: false, error: apiErrorMessage(error) });
      });
    return () => controller.abort();
  }, [date, version]);
  return {
    ...(state.date === date ? state : { date, readings: [], loading: true, error: '' }),
    reload,
  };
}

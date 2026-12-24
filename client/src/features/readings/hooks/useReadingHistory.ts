import { useEffect, useState, useCallback } from 'react';
import { readingService } from '../services/readingService';
import { apiErrorMessage } from '../../../lib/axios';
import type { ReadingPage } from '../schemas/readingSchema';

export function useReadingHistory(version: number) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<{ key: string; data: ReadingPage | null; error: string }>({
    key: '',
    data: null,
    error: '',
  });
  // Include the mutation version so the previous page is not shown as fresh data.
  const key = `${page}:${limit}:${version}:${retry}`;
  useEffect(() => {
    const controller = new AbortController();
    readingService
      .history(page, limit, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, data.pagination.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setState({ key, data, error: '' });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ key, data: null, error: apiErrorMessage(error) });
      });
    return () => controller.abort();
  }, [page, limit, key]);
  const changeLimit = useCallback((value: number) => {
    setPage(1);
    setLimit(value);
  }, []);
  const reload = useCallback(() => setRetry((v) => v + 1), []);
  const isCurrentRequest = state.key === key;
  return {
    page,
    limit,
    data: isCurrentRequest ? state.data : null,
    error: isCurrentRequest ? state.error : '',
    loading: !isCurrentRequest,
    setPage,
    changeLimit,
    reload,
  };
}

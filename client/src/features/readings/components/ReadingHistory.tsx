import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import Skeleton from 'react-loading-skeleton';
import { Button } from '../../../shared/components/Button';
import { EmptyState, ErrorBanner } from '../../../shared/components/Feedback';
import { formatDate } from '../../../shared/utils/dates';
import { useReadingHistory } from '../hooks/useReadingHistory';
import { slotLabels } from '../schemas/readingSchema';
import './readingHistory.css';

export function ReadingHistory({
  version,
  onSelectDate,
}: {
  version: number;
  onSelectDate: (date: string) => void;
}) {
  const { page, limit, data, error, loading, setPage, changeLimit, reload } =
    useReadingHistory(version);
  const total = data?.pagination.total ?? 0,
    totalPages = data?.pagination.totalPages ?? 0;
  const start = total ? (page - 1) * limit + 1 : 0,
    end = Math.min(page * limit, total);
  return (
    <section
      className="content-card history-panel"
      aria-label="Reading history"
      aria-busy={loading}
    >
      <div className="panel-heading history-heading">
        <div>
          <div className="eyebrow">
            <History size={15} /> All dates
          </div>
          <h2>Reading history</h2>
        </div>
        <label className="history-size">
          Rows per page{' '}
          <select value={limit} onChange={(e) => changeLimit(Number(e.target.value))}>
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </label>
      </div>
      {loading ? (
        <Skeleton count={3} height={48} style={{ marginBottom: 6 }} />
      ) : error ? (
        <ErrorBanner>
          {error}{' '}
          <button type="button" className="text-button" onClick={reload}>
            Retry
          </button>
        </ErrorBanner>
      ) : !total ? (
        <EmptyState
          title="No readings yet"
          description="Your recorded measurements will appear here."
        />
      ) : (
        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Time slot</th>
                <th scope="col">mg/dL</th>
              </tr>
            </thead>
            <tbody>
              {data?.readings.map((item) => (
                <tr key={item.id}>
                  <td>
                    <button
                      className="history-date-link"
                      type="button"
                      onClick={() => onSelectDate(item.date)}
                      aria-label={`View journal for ${formatDate(item.date)}`}
                    >
                      {formatDate(item.date)}
                    </button>
                  </td>
                  <td>{slotLabels[item.slot]}</td>
                  <td className="history-number">{item.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="history-footer">
        <span aria-live="polite" className="muted small">
          {loading
            ? 'Loading readings…'
            : error
              ? 'History unavailable'
              : `${start}–${end} of ${total} readings`}
        </span>
        <nav aria-label="History pagination" className="history-pagination">
          <Button
            variant="secondary"
            type="button"
            aria-label="Previous history page"
            disabled={loading || page <= 1 || !!error}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={18} />
          </Button>
          <span className="small" aria-live="polite">
            Page {page} of {loading ? '…' : Math.max(1, totalPages)}
          </span>
          <Button
            variant="secondary"
            type="button"
            aria-label="Next history page"
            disabled={loading || page >= totalPages || !!error}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight size={18} />
          </Button>
        </nav>
      </div>
    </section>
  );
}

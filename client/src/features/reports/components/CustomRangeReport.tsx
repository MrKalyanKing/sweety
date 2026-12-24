import { useState, type FormEvent } from 'react';
import Skeleton from 'react-loading-skeleton';
import { CalendarPicker } from '../../../shared/components/CalendarPicker';
import { Button } from '../../../shared/components/Button';
import { EmptyState, ErrorBanner } from '../../../shared/components/Feedback';
import { formatDate, todayLocal } from '../../../shared/utils/dates';
import { shiftCalendarMonth, isSelectableCalendarDate } from '../../../shared/utils/calendar';
import { useCustomReport } from '../hooks/useCustomReport';
import { StatCards } from './StatCards';
import type { ReportRange } from '../schemas/reportSchema';
import './CustomRangeReport.css';

export function CustomRangeReport({ date }: { date: string }) {
  const initial = () => ({ startDate: shiftCalendarMonth(date, -1, todayLocal()), endDate: date });
  const [draft, setDraft] = useState<ReportRange>(initial),
    [range, setRange] = useState<ReportRange>(initial);
  const { report, error, loading, reload } = useCustomReport(range);
  const invalid =
    !isSelectableCalendarDate(draft.startDate, todayLocal()) ||
    !isSelectableCalendarDate(draft.endDate, todayLocal()) ||
    draft.startDate > draft.endDate;
  function apply(e: FormEvent) {
    e.preventDefault();
    if (!invalid) setRange({ ...draft });
  }
  return (
    <>
      <form className="content-card custom-range" onSubmit={apply}>
        <div className="panel-heading">
          <div>
            <h2>Select a date range</h2>
            <p className="muted small">Both dates are included in your report.</p>
          </div>
        </div>
        <div className="custom-range-fields">
          <CalendarPicker
            label="Start date"
            date={draft.startDate}
            onChange={(startDate) => setDraft((d) => ({ ...d, startDate }))}
          />
          <CalendarPicker
            label="End date"
            date={draft.endDate}
            onChange={(endDate) => setDraft((d) => ({ ...d, endDate }))}
          />
          <Button type="submit" disabled={invalid}>
            Apply range
          </Button>
        </div>
        {invalid && (
          <p className="field-error" role="alert">
            Choose valid dates, with the end on or after the start and neither in the future.
          </p>
        )}
      </form>
      <div className="report-period">
        <span className="eyebrow">Selected report period</span>
        <h2>
          {formatDate(range.startDate)} – {formatDate(range.endDate)}
        </h2>
      </div>
      {error && (
        <ErrorBanner>
          {error}{' '}
          <button type="button" className="text-button" onClick={reload}>
            Retry
          </button>
        </ErrorBanner>
      )}
      {loading ? (
        <>
          <div className="stat-grid" aria-label="Loading report">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={130} />
            ))}
          </div>
        </>
      ) : (
        report && (
          <>
            <StatCards stats={report.stats} />
            {!report.stats.count && (
              <div className="content-card">
                <EmptyState
                  title="No readings for this period"
                  description="Your report will appear once you record a measurement."
                />
              </div>
            )}
          </>
        )
      )}
    </>
  );
}

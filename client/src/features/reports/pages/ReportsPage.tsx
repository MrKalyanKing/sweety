import { useState } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import Skeleton from 'react-loading-skeleton';
import { DateNavigator } from '../../../shared/components/DateNavigator';
import { ErrorBanner, EmptyState } from '../../../shared/components/Feedback';
import { formatDate, todayLocal, reportRanges } from '../../../shared/utils/dates';
import { slotLabels, slots } from '../../readings/schemas/readingSchema';
import { useReports } from '../hooks/useReports';
import { ReportTabs } from '../components/ReportTabs';
import { CustomRangeReport } from '../components/CustomRangeReport';
import { StatCards } from '../components/StatCards';
import { MonthlyTrendChart } from '../components/MonthlyTrendChart';
import type { ReportTab } from '../schemas/reportSchema';
export default function ReportsPage() {
  const [date, setDate] = useState(todayLocal),
    [tab, setTab] = useState<ReportTab>('daily');
  const { reports, loading, error, reload } = useReports(date, tab !== 'custom');
  const ranges = reportRanges(date);
  const range =
    tab === 'daily'
      ? formatDate(date)
      : tab === 'monthToDate'
        ? `${formatDate(ranges.monthStart)} – ${formatDate(date)}`
        : `${formatDate(ranges.previousStart)} – ${formatDate(ranges.previousEnd)}`;
  const stats = tab === 'custom' ? undefined : reports?.[tab];
  return (
    <section className="page">
      <header className="page-heading">
        <div>
          <div className="eyebrow">
            <ChartNoAxesCombined size={15} /> Glucose insights
          </div>
          <h1>Reports</h1>
          <p className="muted">A clearer view of the readings you've recorded.</p>
        </div>
      </header>
      <div className="section-bar">
        {tab !== 'custom' && <DateNavigator date={date} onChange={setDate} />}
        <ReportTabs value={tab} onChange={setTab} />
      </div>
      {tab === 'custom' ? (
        <CustomRangeReport date={date} />
      ) : (
        <>
          <div className="report-period">
            <span className="eyebrow">Selected report period</span>
            <h2>{range}</h2>
          </div>
          {error && (
            <ErrorBanner>
              {error}{' '}
              <button className="text-button" type="button" onClick={reload}>
                Retry
              </button>
            </ErrorBanner>
          )}
          {loading ? (
            <>
              <div className="stat-grid">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} height={130} />
                ))}
              </div>
              <Skeleton height={220} />
            </>
          ) : (
            stats && (
              <>
                <StatCards stats={stats} />
                {stats.count === 0 ? (
                  <div className="content-card">
                    <EmptyState
                      title="No readings for this period"
                      description="Your report will appear once you record a measurement."
                    />
                  </div>
                ) : (
                  tab === 'daily' && (
                    <div className="content-card panel">
                      <div className="panel-heading">
                        <h2>Daily readings</h2>
                        <span className="small muted">mg/dL</span>
                      </div>
                      <div className="report-list">
                        {[...(reports?.daily.readings ?? [])]
                          .sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot))
                          .map((reading) => (
                            <div className="report-row" key={reading.id}>
                              <span>{slotLabels[reading.slot]}</span>
                              <strong>
                                {reading.value} <small>mg/dL</small>
                              </strong>
                            </div>
                          ))}
                      </div>
                    </div>
                  )
                )}
              </>
            )
          )}
          {
            <MonthlyTrendChart
              date={tab === 'monthly' ? ranges.previousEnd : date}
              previous={tab === 'monthly'}
            />
          }
        </>
      )}
      <p className="footnote">
        Statistics are descriptive summaries of your entries; consult a qualified clinician for
        medical decisions.
      </p>
    </section>
  );
}

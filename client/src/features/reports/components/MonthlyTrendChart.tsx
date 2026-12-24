import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartNoAxesCombined } from 'lucide-react';
import Skeleton from 'react-loading-skeleton';
import { EmptyState, ErrorBanner } from '../../../shared/components/Feedback';
import { formatDate } from '../../../shared/utils/dates';
import { slotLabels } from '../../readings/schemas/readingSchema';
import { useMonthlyTrend } from '../hooks/useMonthlyTrend';
import { toTrendPoints } from '../schemas/trendPoints';
import './MonthlyTrendChart.css';

const monthLabel = (date: string) =>
  new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(date + 'T00:00:00Z')
  );
export function MonthlyTrendChart({
  date,
  previous = false,
}: {
  date: string;
  previous?: boolean;
}) {
  const { trend, loading, error, reload } = useMonthlyTrend(date);
  const points = useMemo(() => toTrendPoints(trend?.readings ?? []), [trend]);
  const month = monthLabel(trend?.startDate ?? date);
  const days = trend ? Number(trend.endDate.slice(8)) : 31;
  const ticks = [1, 5, 10, 15, 20, 25, days].filter(
    (value, index, arr) => value <= days && arr.indexOf(value) === index
  );
  const formatDay = (day: number) => String(Math.floor(day));
  const labelForPoint = (x: unknown) => {
    const point = points.find((item) => item.x === Number(x));
    return point ? `${formatDate(point.date)} · ${slotLabels[point.slot]}` : 'Recorded reading';
  };
  return (
    <section className="content-card trend-panel" aria-labelledby="trend-heading">
      <div className="trend-header">
        <div>
          <div className="eyebrow">
            <ChartNoAxesCombined size={15} /> Monthly trend
          </div>
          <h2 id="trend-heading">{previous ? 'Previous month' : 'Selected month'} glucose trend</h2>
          <p className="muted small">{month} · recorded measurements only</p>
        </div>
        {!loading && !error && <span className="trend-unit">mg/dL</span>}
      </div>
      {loading ? (
        <div aria-label="Loading monthly trend" aria-busy="true">
          <Skeleton height={248} />
        </div>
      ) : error ? (
        <ErrorBanner>
          {error}{' '}
          <button className="text-button" type="button" onClick={reload}>
            Retry
          </button>
        </ErrorBanner>
      ) : points.length === 0 ? (
        <EmptyState
          title="No readings this month"
          description="Your trend will appear as you record glucose measurements."
        />
      ) : (
        <>
          <div
            className="trend-plot"
            aria-label={`Line chart for ${month}, ${points.length} recorded readings`}
          >
            <ResponsiveContainer width="100%" height={250}>
              <LineChart
                data={points}
                margin={{ top: 12, right: 16, bottom: 8, left: 0 }}
                accessibilityLayer
              >
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 6" vertical={false} />
                <XAxis
                  type="number"
                  dataKey="x"
                  domain={[1, days + 1]}
                  ticks={ticks}
                  tickFormatter={formatDay}
                  tick={{ fontSize: 11, fill: 'var(--muted)' }}
                  axisLine={{ stroke: 'var(--line)' }}
                  tickLine={false}
                />
                <YAxis
                  type="number"
                  domain={[0, 'auto']}
                  width={42}
                  tickCount={5}
                  tick={{ fontSize: 11, fill: 'var(--muted)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={labelForPoint}
                  formatter={(value) => [`${value} mg/dL`, 'Glucose']}
                  contentStyle={{
                    borderRadius: 13,
                    border: '1px solid var(--line)',
                    background: 'var(--surface)',
                    color: 'var(--ink)',
                    boxShadow: 'var(--shadow)',
                  }}
                />
                <Line
                  name="Glucose"
                  dataKey="value"
                  type="linear"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: 'var(--surface)', stroke: 'var(--accent)', strokeWidth: 1.7 }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="trend-caption small muted">
            Day of month · the line connects recorded values in time-slot order; blank days contain
            no estimated measurements.
          </p>
          <details className="trend-details">
            <summary>View all {points.length} recorded measurements</summary>
            <div className="trend-table-wrapper">
              <table className="trend-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Time slot</th>
                    <th scope="col">Glucose (mg/dL)</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((point) => (
                    <tr key={point.id}>
                      <td>{formatDate(point.date)}</td>
                      <td>{slotLabels[point.slot]}</td>
                      <td>{point.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

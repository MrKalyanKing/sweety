import { useState } from 'react';
import Skeleton from 'react-loading-skeleton';
import { UsersRound, ShieldCheck } from 'lucide-react';
import { Button } from '../../../shared/components/Button';
import { DateNavigator } from '../../../shared/components/DateNavigator';
import { EmptyState, ErrorBanner } from '../../../shared/components/Feedback';
import { formatDate, todayLocal, reportRanges } from '../../../shared/utils/dates';
import { StatCards } from '../../reports/components/StatCards';
import { slots, slotLabels } from '../../readings/schemas/readingSchema';
import type { FixedReportTab } from '../../reports/schemas/reportSchema';
import { useAssignedPatients, useAssignedReport } from '../hooks/useDoctorData';
import './doctor.css';
const tabs: [FixedReportTab, string][] = [
  ['daily', 'Daily'],
  ['monthToDate', 'Month to date'],
  ['monthly', 'Previous month'],
];
export default function DoctorPage() {
  const [selected, setSelected] = useState(''),
    [date, setDate] = useState(todayLocal),
    [tab, setTab] = useState<FixedReportTab>('daily'),
    [retry, setRetry] = useState(0),
    [reportRetry, setReportRetry] = useState(0);
  const { patients, loading, error } = useAssignedPatients(retry);
  const patient = patients.find((p) => p.id === selected) ?? patients[0];
  const {
    report,
    error: reportError,
    loading: reportLoading,
  } = useAssignedReport(patient?.id ?? '', date, reportRetry);
  const ranges = reportRanges(date);
  const range =
    tab === 'daily'
      ? formatDate(date)
      : tab === 'monthToDate'
        ? `${formatDate(ranges.monthStart)} – ${formatDate(date)}`
        : `${formatDate(ranges.previousStart)} – ${formatDate(ranges.previousEnd)}`;
  const stats = report?.[tab];
  return (
    <section className="page">
      <header className="page-heading">
        <div>
          <div className="eyebrow">
            <UsersRound size={15} /> Clinical workspace
          </div>
          <h1>Assigned patients</h1>
          <p className="muted">
            Review glucose reports only for patients assigned to your account.
          </p>
        </div>
      </header>
      <div className="content-card doctor-access">
        <ShieldCheck size={22} />
        <div>
          <strong>Read-only access</strong>
          <p className="muted small">
            Assignments are managed by the system. You cannot edit or remove patient readings.
          </p>
        </div>
      </div>
      {loading ? (
        <Skeleton height={96} />
      ) : error ? (
        <ErrorBanner>
          {error}{' '}
          <button className="text-button" onClick={() => setRetry((v) => v + 1)}>
            Retry
          </button>
        </ErrorBanner>
      ) : !patients.length ? (
        <div className="content-card">
          <EmptyState
            title="No assigned patients"
            description="The system must assign patients before their reports will appear."
          />
        </div>
      ) : (
        <>
          <section className="content-card">
            <div className="field">
              <label htmlFor="doctor-patient">Select assigned patient</label>
              <select
                id="doctor-patient"
                value={patient!.id}
                onChange={(e) => setSelected(e.target.value)}
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.email})
                  </option>
                ))}
              </select>
            </div>
          </section>
          <div className="section-bar doctor-controls">
            <DateNavigator date={date} onChange={setDate} />
            <div
              className="segmented glass doctor-tabs"
              role="group"
              aria-label="Patient report period"
            >
              {tabs.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={tab === id}
                  className={tab === id ? 'active' : ''}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="report-period">
            <span className="eyebrow">Selected report period</span>
            <h2>{range}</h2>
          </div>
          {reportError && (
            <ErrorBanner>
              {reportError}{' '}
              <Button
                type="button"
                variant="quiet"
                onClick={() => {
                  setRetry((v) => v + 1);
                  setReportRetry((v) => v + 1);
                }}
              >
                Refresh assignments
              </Button>
            </ErrorBanner>
          )}
          {reportLoading ? (
            <div className="stat-grid">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} height={130} />
              ))}
            </div>
          ) : (
            stats && (
              <>
                <StatCards stats={stats} />
                {stats.count === 0 ? (
                  <div className="content-card">
                    <EmptyState
                      title="No readings for this period"
                      description="The patient has not recorded any measurements for these dates."
                    />
                  </div>
                ) : (
                  tab === 'daily' && (
                    <div className="content-card panel">
                      <div className="panel-heading">
                        <h2>Patient daily readings</h2>
                        <span className="small muted">mg/dL</span>
                      </div>
                      {[...(report?.daily.readings ?? [])]
                        .sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot))
                        .map((r) => (
                          <div className="report-row" key={r.id}>
                            <span>{slotLabels[r.slot]}</span>
                            <strong>
                              {r.value} <small>mg/dL</small>
                            </strong>
                          </div>
                        ))}
                    </div>
                  )
                )}
              </>
            )
          )}
        </>
      )}
      <p className="footnote">Demo only. Statistics are descriptive and not diagnostic advice.</p>
    </section>
  );
}

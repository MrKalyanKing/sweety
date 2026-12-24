import type { ReportTab } from '../schemas/reportSchema';
import { useSpringIndicator } from '../../../shared/hooks/useSpringIndicator';
const tabs: [ReportTab, string][] = [
  ['daily', 'Daily'],
  ['monthToDate', 'Month to date'],
  ['monthly', 'Previous month'],
  ['custom', 'Custom range'],
];
export function ReportTabs({
  value,
  onChange,
}: {
  value: ReportTab;
  onChange: (tab: ReportTab) => void;
}) {
  const { container, indicator } = useSpringIndicator(value);
  return (
    <div
      ref={container}
      className="segmented glass report-tabs"
      role="group"
      aria-label="Report period"
    >
      <span ref={indicator} className="segment-indicator" aria-hidden="true" />
      {tabs.map(([id, label]) => (
        <button
          className={value === id ? 'active' : ''}
          key={id}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

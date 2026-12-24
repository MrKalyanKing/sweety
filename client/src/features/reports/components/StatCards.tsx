import { ArrowUpRight, ArrowDownRight, Activity, ClipboardList } from 'lucide-react';
import type { Stats } from '../schemas/reportSchema';
export function StatCards({ stats }: { stats: Stats }) {
  const data = [
    { label: 'Highest', value: stats.highest, icon: ArrowUpRight },
    { label: 'Lowest', value: stats.lowest, icon: ArrowDownRight },
    {
      label: 'Average',
      value: stats.average == null ? null : Number(stats.average).toFixed(1),
      icon: Activity,
    },
    { label: 'Readings', value: stats.count, icon: ClipboardList },
  ];
  return (
    <div className="stat-grid">
      {data.map(({ label, value, icon: Icon }) => (
        <article className="content-card stat-card" key={label}>
          <div className="stat-label">
            <Icon size={17} />
            {label}
          </div>
          <strong>{value ?? '—'}</strong>
          <span>{label === 'Readings' ? 'measurements' : 'mg/dL'}</span>
        </article>
      ))}
    </div>
  );
}

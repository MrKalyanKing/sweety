export function todayLocal(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: import.meta.env.VITE_APP_TIME_ZONE || 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return [part('year'), part('month'), part('day')].join('-');
}
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === value;
}
export function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(date + 'T00:00:00Z')
  );
}
export function stepDate(value: string, days: number) {
  const date = new Date(value + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function reportRanges(value: string) {
  const date = new Date(value + 'T00:00:00Z'),
    year = date.getUTCFullYear(),
    month = date.getUTCMonth();
  const previousStart = new Date(Date.UTC(year, month - 1, 1)),
    previousEnd = new Date(Date.UTC(year, month, 0));
  return {
    daily: value,
    monthStart: `${year}-${String(month + 1).padStart(2, '0')}-01`,
    previousStart: previousStart.toISOString().slice(0, 10),
    previousEnd: previousEnd.toISOString().slice(0, 10),
  };
}

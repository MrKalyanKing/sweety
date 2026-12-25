import { z } from 'zod';
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((s) => {
    const d = new Date(s + 'T00:00:00Z');
    return (
      !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s.slice(0, 4) !== '0000'
    );
  }, 'Invalid calendar date');
export function today(timeZone: string) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map((k) => p.find((v) => v.type === k)!.value).join('-');
}
export const formatISO = (d: Date) => d.toISOString().slice(0, 10);
export function reportRanges(date: string) {
  const first = date.slice(0, 7) + '-01';
  const prevEnd = new Date(first + 'T00:00:00Z');
  prevEnd.setUTCDate(0);
  return {
    first,
    previousFirst: formatISO(prevEnd).slice(0, 7) + '-01',
    previousLast: formatISO(prevEnd),
  };
}

import { stepDate, validDate } from './dates';
export const MIN_DATE = '0001-01-01';
export const monthStart = (date: string) => date.slice(0, 7) + '-01';
export function isSelectableCalendarDate(date: string, max: string) {
  return validDate(date) && date >= MIN_DATE && date <= max;
}
export function monthGrid(month: string): (string | null)[] {
  const first = monthStart(month);
  const day = new Date(first + 'T00:00:00Z').getUTCDay();
  return Array.from({ length: 42 }, (_, index) => {
    const value = stepDate(first, index - day);
    return isSelectableCalendarDate(value, '9999-12-31') ? value : null;
  });
}
export function shiftCalendarMonth(date: string, months: number, max: string) {
  const first = new Date(monthStart(date) + 'T00:00:00Z');
  first.setUTCMonth(first.getUTCMonth() + months);
  const year = first.getUTCFullYear(),
    month = first.getUTCMonth();
  if (year < 1) return MIN_DATE;
  if (year > 9999) return max;
  const next = new Date(first);
  next.setUTCMonth(month + 1, 0);
  const day = Math.min(Number(date.slice(8)), next.getUTCDate());
  first.setUTCDate(day);
  const candidate = first.toISOString().slice(0, 10);
  return candidate > max ? max : candidate;
}
export function keyboardCalendarDate(date: string, key: string, shift: boolean, max: string) {
  const weekday = new Date(date + 'T00:00:00Z').getUTCDay();
  let next: string;
  switch (key) {
    case 'ArrowLeft':
      next = stepDate(date, -1);
      break;
    case 'ArrowRight':
      next = stepDate(date, 1);
      break;
    case 'ArrowUp':
      next = stepDate(date, -7);
      break;
    case 'ArrowDown':
      next = stepDate(date, 7);
      break;
    case 'Home':
      next = stepDate(date, -weekday);
      break;
    case 'End':
      next = stepDate(date, 6 - weekday);
      break;
    case 'PageUp':
      return shiftCalendarMonth(date, shift ? -12 : -1, max);
    case 'PageDown':
      return shiftCalendarMonth(date, shift ? 12 : 1, max);
    default:
      return null;
  }
  return isSelectableCalendarDate(next, max) ? next : date;
}

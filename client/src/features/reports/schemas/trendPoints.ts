import { slots, type Reading } from '../../readings/schemas/readingSchema';

/**
 * Use chronological calendar days and known time-slot order. Fractional x
 * positions distinguish slots within a day, not estimated clock times.
 * Return exactly one point per recorded measurement; never fill empty dates.
 */
export function toTrendPoints(readings: Reading[]) {
  return [...readings]
    .sort((a, b) => a.date.localeCompare(b.date) || slots.indexOf(a.slot) - slots.indexOf(b.slot))
    .map((reading) => ({
      ...reading,
      x: Number(reading.date.slice(8)) + (slots.indexOf(reading.slot) + 1) / 5,
    }));
}

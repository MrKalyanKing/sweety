import type { Database } from '../../../database/db.js';
import { dateSchema } from '../../../shared/utils/dates.js';
import { recordMissingReadings } from '../models/reminder-model.js';

export function scheduledDate(epochMs: number, timeZone: string): string {
  const date = new Date(epochMs);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid reminder scheduling timestamp.');
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return dateSchema.parse(
    ['year', 'month', 'day'].map((k) => parts.find((v) => v.type === k)!.value).join('-')
  );
}

export async function runDailyReminder(db: Database, scheduledEpochMs: number, timeZone: string) {
  const evaluatedDate = scheduledDate(scheduledEpochMs, timeZone);
  // Count only: deliberately not logging emails, names, patient IDs or glucose.
  return { evaluatedDate, logged: await recordMissingReadings(db, evaluatedDate) };
}

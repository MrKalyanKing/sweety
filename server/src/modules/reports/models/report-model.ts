import type { Database } from '../../../database/db.js';
import { reportRanges } from '../../../shared/utils/dates.js';
import { slotOrder } from '../../readings/models/reading-model.js';
import type { Reading } from '../../readings/entities/reading.js';
import type { Report } from '../entities/report.js';
const stats =
  "json_build_object('highest',max(value),'lowest',min(value),'average',round(avg(value),1),'count',count(*)::int)";
export async function getReport(db: Database, userId: string, date: string) {
  const { first, previousFirst, previousLast } = reportRanges(date);
  // One bounded, patient-scoped query and one consistent snapshot for all ranges.
  const result = await db.query<Report>(
    `WITH bounded AS MATERIALIZED (
 SELECT id,reading_date,slot,value FROM readings
 WHERE user_id=$1 AND reading_date BETWEEN $4::date AND $2::date
 ), day_rows AS (SELECT * FROM bounded WHERE reading_date=$2::date)
 SELECT
 (SELECT ${stats}::jsonb || jsonb_build_object('readings',coalesce(json_agg(json_build_object('id',id,'date',to_char(reading_date,'YYYY-MM-DD'),'slot',slot,'value',value) ORDER BY ${slotOrder}),'[]'::json)) FROM day_rows) daily,
 (SELECT ${stats} FROM bounded WHERE reading_date BETWEEN $3::date AND $2::date) "monthToDate",
 (SELECT ${stats} FROM bounded WHERE reading_date BETWEEN $4::date AND $5::date) monthly`,
    [userId, date, first, previousFirst, previousLast]
  );
  return result.rows[0]!;
}

export async function getRangeReport(
  db: Database,
  userId: string,
  startDate: string,
  endDate: string
) {
  const result = await db.query<{ stats: import('../entities/report.js').Stats }>(
    `
 SELECT ${stats} AS stats FROM readings
 WHERE user_id=$1 AND reading_date BETWEEN $2::date AND $3::date
 `,
    [userId, startDate, endDate]
  );
  return { startDate, endDate, stats: result.rows[0]!.stats };
}

export async function getMonthTrend(db: Database, userId: string, date: string) {
  const startDate = date.slice(0, 7) + '-01';
  const end = new Date(startDate + 'T00:00:00Z');
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const endDate = end.toISOString().slice(0, 10);
  const result = await db.query<Reading>(
    `
 SELECT id,to_char(reading_date,'YYYY-MM-DD') AS date,slot,value FROM readings
 WHERE user_id=$1 AND reading_date BETWEEN $2::date AND $3::date
 ORDER BY reading_date, ${slotOrder}, id
 `,
    [userId, startDate, endDate]
  );
  return { startDate, endDate, readings: result.rows };
}

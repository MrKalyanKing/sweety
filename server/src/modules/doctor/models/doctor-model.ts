import type { Database } from '../../../database/db.js';
import { reportRanges } from '../../../shared/utils/dates.js';
import { slotOrder } from '../../readings/models/reading-model.js';
import type { Report } from '../../reports/entities/report.js';

export async function listAssigned(db: Database, doctorId: string) {
  return (
    await db.query<{ id: string; name: string; email: string }>(
      `
 SELECT p.id,p.name,p.email FROM doctor_patient_assignments a
 JOIN users d ON d.id=a.doctor_id AND d.role='doctor'
 JOIN users p ON p.id=a.patient_id AND p.role='patient'
 WHERE a.doctor_id=$1 ORDER BY p.name,p.id
 `,
      [doctorId]
    )
  ).rows;
}
const stats =
  "json_build_object('highest',max(value),'lowest',min(value),'average',round(avg(value),1),'count',count(*)::int)";
export async function assignedReport(
  db: Database,
  doctorId: string,
  patientId: string,
  date: string
) {
  const { first, previousFirst, previousLast } = reportRanges(date);
  // The assignment is enforced in the report query itself, with one statement
  // snapshot. An absent assignment returns no row, including after revocation.
  const result = await db.query<Report>(
    `
 WITH authorized AS MATERIALIZED (
   SELECT a.patient_id FROM doctor_patient_assignments a
   JOIN users d ON d.id=a.doctor_id AND d.role='doctor'
   JOIN users p ON p.id=a.patient_id AND p.role='patient'
   WHERE a.doctor_id=$1 AND a.patient_id=$2
 ), bounded AS MATERIALIZED (
   SELECT r.id,r.reading_date,r.slot,r.value FROM readings r
   JOIN authorized a ON a.patient_id=r.user_id
   WHERE r.reading_date BETWEEN $5::date AND $3::date
 ), day_rows AS (SELECT * FROM bounded WHERE reading_date=$3::date)
 SELECT
 (SELECT ${stats}::jsonb || jsonb_build_object('readings',coalesce(json_agg(json_build_object('id',id,'date',to_char(reading_date,'YYYY-MM-DD'),'slot',slot,'value',value) ORDER BY ${slotOrder}),'[]'::json)) FROM day_rows) daily,
 (SELECT ${stats} FROM bounded WHERE reading_date BETWEEN $4::date AND $3::date) "monthToDate",
 (SELECT ${stats} FROM bounded WHERE reading_date BETWEEN $5::date AND $6::date) monthly
 FROM authorized
 `,
    [doctorId, patientId, date, first, previousFirst, previousLast]
  );
  return result.rows[0];
}

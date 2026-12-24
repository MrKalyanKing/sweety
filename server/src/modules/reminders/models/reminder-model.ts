import type { Database } from '../../../database/db.js';

/**
 * One statement selects eligible patients and inserts only missing logs.
 * Concurrent workers rely on PostgreSQL's unique patient/date key, not on
 * check-then-insert timing in the Node process.
 */
export async function recordMissingReadings(db: Database, day: string): Promise<number> {
  const result = await db.query<{ logged: number }>(
    `
   WITH inserted AS (
    INSERT INTO daily_reminder_logs(user_id,reminder_date,reading_count)
      SELECT u.id,$1::date,count(r.id)::smallint
      FROM users u
      LEFT JOIN readings r ON r.user_id=u.id AND r.reading_date=$1::date
      WHERE u.role='patient'
      GROUP BY u.id
      HAVING count(r.id)<4
      ON CONFLICT(user_id,reminder_date) DO NOTHING
      RETURNING 1
   )
   SELECT count(*)::int AS logged FROM inserted
 `,
    [day]
  );
  return result.rows[0]!.logged;
}

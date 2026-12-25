import 'dotenv/config';
import { Pool } from 'pg';
import { readFile } from 'node:fs/promises';
const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!connectionString) throw new Error('MIGRATION_DATABASE_URL required for migrations');
const pool = new Pool({ connectionString, max: 1 });
try {
  for (const file of [
    '001_initial.sql',
    '002_daily_reminders.sql',
    '003_doctor.sql',
    '004_report_revisions.sql',
  ]) {
    await pool.query(await readFile(new URL('./migrations/' + file, import.meta.url), 'utf8'));
  }

  console.log('All schema migrations complete; apply role grants separately.');
} finally {
  await pool.end();
}

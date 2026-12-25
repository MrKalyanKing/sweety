import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { QueueEvents } from 'bullmq';
import { Redis } from 'ioredis';
import type { Database } from '../src/database/db.js';
import {
  scheduledDate,
  runDailyReminder,
} from '../src/modules/reminders/services/reminder-service.js';
import {
  createReminderQueue,
  createReminderWorker,
  scheduleDailyReminder,
  REMINDER_JOB,
  REMINDER_SCHEDULER,
} from '../src/jobs/reminder-queue.js';

const day = '2025-01-14',
  epoch = Date.parse(day + 'T18:00:00Z'),
  timeZone = 'Asia/Kolkata';
const daySlots = ['morning', 'after_breakfast', 'after_lunch', 'after_dinner'];
async function fixture() {
  const engine = new PGlite();
  await engine.waitReady;
  for (const f of ['001_initial.sql', '002_daily_reminders.sql', '003_doctor.sql'])
    await engine.exec(
      await readFile(new URL('../src/database/migrations/' + f, import.meta.url), 'utf8')
    );
  const db: Database = {
    query: async (sql, values) => {
      const r = await engine.query(sql, values as unknown[] | undefined);
      return { rows: r.rows as never[], rowCount: r.affectedRows ?? r.rows.length };
    },
  };
  async function user(role: 'patient' | 'doctor', count: number) {
    const id = randomUUID();
    await db.query('INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5)', [
      id,
      'Fictional ' + role,
      id + '@example.test',
      'not-login-enabled',
      role,
    ]);
    for (let n = 0; n < count; n++)
      await db.query(
        'INSERT INTO readings(id,user_id,reading_date,slot,value) VALUES($1,$2,$3,$4,$5)',
        [randomUUID(), id, day, daySlots[n], 100 + n]
      );
    return id;
  }
  const zero = await user('patient', 0),
    partial = await user('patient', 3),
    complete = await user('patient', 4),
    doctor = await user('doctor', 0);
  return { engine, db, zero, partial, complete, doctor };
}
test('reminder schedule derives the correct local date near UTC midnight', () => {
  assert.equal(scheduledDate(epoch, timeZone), day);
  assert.equal(scheduledDate(Date.parse('2025-01-14T18:31:00Z'), timeZone), '2025-01-15');
});
test('daily reminder SQL logs incomplete patients once per date and skips doctors', async () => {
  const f = await fixture();
  try {
    const result = await runDailyReminder(f.db, epoch, timeZone);
    assert.deepEqual(result, { evaluatedDate: day, logged: 2 });
    assert.deepEqual(await runDailyReminder(f.db, epoch, timeZone), {
      evaluatedDate: day,
      logged: 0,
    });
    const rows = await f.db.query<{ user_id: string; reading_count: number }>(
      'SELECT user_id,reading_count FROM daily_reminder_logs ORDER BY reading_count'
    );
    assert.deepEqual(rows.rows, [
      { user_id: f.zero, reading_count: 0 },
      { user_id: f.partial, reading_count: 3 },
    ]);
    assert(!rows.rows.some((r) => [f.complete, f.doctor].includes(r.user_id)));
    const [a, b] = await Promise.all([
      runDailyReminder(f.db, epoch + 86400000, timeZone),
      runDailyReminder(f.db, epoch + 86400000, timeZone),
    ]);
    assert.equal(a.logged + b.logged, 3);
  } finally {
    await f.engine.close();
  }
});
test(
  'real BullMQ scheduler, worker, retry and idempotency against isolated Redis queue',
  { skip: !process.env.REMINDER_TEST_REDIS_URL, timeout: 30000 },
  async () => {
    const f = await fixture(),
      redisUrl = process.env.REMINDER_TEST_REDIS_URL!;
    const config = { redisUrl, timeZone, hour: 23, minute: 45 },
      queueName = 'sweety-reminder-test-' + randomUUID();
    const { queue, connection: qc } = createReminderQueue(config, queueName);
    let transient = true;
    const flakyDb: Database = {
      query: async (sql, values) => {
        if (transient) {
          transient = false;
          throw Error('Synthetic transient database failure.');
        }
        return f.db.query(sql, values);
      },
    };
    const { worker, connection: wc } = createReminderWorker(flakyDb, config, queueName);
    const ec = new Redis(redisUrl, { maxRetriesPerRequest: null });
    const events = new QueueEvents(queueName, { connection: ec });
    worker.on('error', () => {});
    queue.on('error', () => {});
    events.on('error', () => {});
    try {
      await Promise.all([queue.waitUntilReady(), worker.waitUntilReady(), events.waitUntilReady()]);
      const schedule = await scheduleDailyReminder(queue, config);
      assert(schedule.id);
      const scheduled = await queue.getJobScheduler(REMINDER_SCHEDULER);
      assert.equal(scheduled?.tz, timeZone);
      assert.equal(scheduled?.pattern, '0 45 23 * * *');
      await scheduleDailyReminder(queue, config);
      assert.equal((await queue.getJobSchedulers()).length, 1);
      await queue.removeJobScheduler(REMINDER_SCHEDULER); // no real daily reminder on the test schedule
      const j = await queue.add(
        REMINDER_JOB,
        { timeZone },
        { timestamp: epoch, attempts: 3, backoff: { type: 'fixed', delay: 10 } }
      );
      assert.deepEqual(await j.waitUntilFinished(events, 10000), { evaluatedDate: day, logged: 2 });
      assert.equal((await queue.getJob(j.id!))!.attemptsMade, 2);
      const repeat = await queue.add(REMINDER_JOB, { timeZone }, { timestamp: epoch });
      assert.deepEqual(await repeat.waitUntilFinished(events, 10000), {
        evaluatedDate: day,
        logged: 0,
      });
      const rows = await f.db.query('SELECT count(*)::int AS count FROM daily_reminder_logs');
      assert.equal(rows.rows[0]!.count, 2);
    } finally {
      await worker.close();
      await queue.obliterate({ force: true }); // random test-only queue, never shared production keys
      await events.close();
      await queue.close();
      for (const c of [qc, wc, ec]) c.disconnect();
      await f.engine.close();
    }
  }
);

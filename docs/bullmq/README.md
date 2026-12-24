# Daily reminder jobs (BullMQ)

The worker runs separately from Express and uses Redis through BullMQ's standard open-source package. It evaluates how many readings each patient entered on a scheduled date and writes reminder records when the count is below four. It does not send actual emails, push notifications or messages.

## Setup

Start PostgreSQL and Redis, run migrations and grants, then set:

```dotenv
REDIS_URL=redis://127.0.0.1:6379/1
REMINDER_TIME_ZONE=Asia/Kolkata
REMINDER_HOUR=23
REMINDER_MINUTE=45
```

From `server/`, run:

```bash
npm run worker
```

The worker defaults to 23:45 in the application time zone. Stop it with Ctrl+C. Run `npm run build` followed by `npm run worker:start` to use the compiled worker.

## How it works

The queue's scheduler is upserted with the stable ID `daily-reminder`. Jobs run the `log-missing-readings` handler. The handler derives the intended date from the original job timing and time zone, rather than using the day on which a delayed retry happens.

The SQL selects patients with zero to three recorded slots and writes one row per patient/day into `daily_reminder_logs`. Doctors are excluded. A unique patient/date key and conflict handling prevent duplicate records on retry or overlapping executions. Failed jobs can be attempted three times, with exponential backoff. The console logs only aggregate counts and dates.

## Code and checks

- [Worker entry point](../../server/src/jobs/reminder-worker.ts), [queue and scheduler](../../server/src/jobs/reminder-queue.ts) and [configuration](../../server/src/jobs/reminder-config.ts).
- [Reminder module](../../server/src/modules/reminders) and [migration](../../server/src/database/migrations/002_daily_reminders.sql).
- [Live worker smoke test](../../scripts/reminders-live-smoke.mjs). For the queue test in the backend suite, use a disposable Redis via `REMINDER_TEST_REDIS_URL` as described in the [test matrix](../TEST_CASES.md).

If Redis or the worker is unavailable for days, the scheduler does not guarantee separate catch-up jobs for every missed calendar day. Production use would require monitoring, deliberate recovery behaviour, authenticated Redis and durable storage. No external notification channel is configured.

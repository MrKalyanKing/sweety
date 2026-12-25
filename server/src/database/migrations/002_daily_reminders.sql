BEGIN;
-- No glucose or other health values in reminder records. The unique patient/day
-- key makes retries, duplicate schedulers and concurrent workers harmless.
CREATE TABLE IF NOT EXISTS daily_reminder_logs (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 reminder_date date NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 reading_count smallint NOT NULL CHECK(reading_count BETWEEN 0 AND 3),
 PRIMARY KEY(user_id,reminder_date)
);
COMMIT;

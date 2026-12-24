BEGIN;
CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY,
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
 email text NOT NULL UNIQUE CHECK(email=lower(email)),
 password_hash text NOT NULL,
 role text NOT NULL DEFAULT 'patient' CHECK(role='patient'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS refresh_sessions (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS refresh_user_idx ON refresh_sessions(user_id);
CREATE INDEX IF NOT EXISTS refresh_expiry_idx ON refresh_sessions(expires_at);
CREATE TABLE IF NOT EXISTS readings (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 reading_date date NOT NULL,
 slot text NOT NULL CHECK(slot IN ('morning','after_breakfast','after_lunch','after_dinner')),
 value integer NOT NULL CHECK(value BETWEEN 40 AND 600),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT one_reading_per_slot UNIQUE(user_id, reading_date, slot)
);
COMMIT;

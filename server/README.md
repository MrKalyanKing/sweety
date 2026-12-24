# Sweety backend

Node.js 22+ / Express 5 / TypeScript / PostgreSQL 14+. API prefix: `/api`.
The backend is a modular MVC API. Controllers handle HTTP and cookies; services
enforce application policy; models own parameterised SQL; schemas validate
request input. PostgreSQL is the source of truth.

## Setup and run

1. Install dependencies: `npm ci`.
2. Start PostgreSQL locally or via the root Compose configuration. Create the
   database and the two logins described in `src/database/migrations/roles.example.sql`.
   Use different credentials for the app and migration owner, and never commit credentials.
3. Copy `.env.example` to `.env`; set both database URLs, the client origin,
   and independently generated JWT secrets (e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` twice).
   Set COOKIE_SECURE=true in HTTPS production. Run as the app user, not as the owner.
4. `npm run migrate` as the migration owner, then apply the grants from
   `roles.example.sql` in that database. The runner applies all numbered SQL migrations in order; rerun the role grants for existing databases after adding new tables.
5. Optional fictional data: `npm run seed`. Demo email `demo@example.test`,
   password `demo-only-12345` unless DEMO_PASSWORD is overridden. The seed is
   idempotent and blocked in production. Never seed real health data.
6. `npm run dev` listens on port 3000. `npm run build && npm start` for production.
   Health check: `GET /api/health` verifies the DB can be reached.

## API contract

Authentication responses (register/login/refresh) return
`{user:{id,name,email,role},accessToken}`. The refresh JWT lives in a scoped
HttpOnly cookie. Send `Authorization: Bearer <accessToken>` for protected API
calls; use credentials for auth requests. Access tokens expire in 15 minutes and
refresh tokens in 7 days, rotated on every successful refresh. A client should
deduplicate refresh requests within a tab and handle a rejected stale refresh
by re-authenticating; a browser sharing its cookie across several tabs can race.

| Method | Path | Body or parameters | Response |
|---|---|---|---|
| POST | /api/auth/register | name/email/password | 201 session + access |
| POST | /api/auth/login | email/password | 200 session + access |
| POST | /api/auth/refresh | refresh cookie | 200 rotated session + access |
| POST | /api/auth/logout | refresh cookie | 204 |
| GET | /api/auth/me | bearer | {user} |
| GET | /api/readings?date=YYYY-MM-DD | bearer | {readings:[...]} (unpaginated daily view) |
| GET | /api/readings?page=1&limit=20 | bearer | {readings:[...],pagination:{page,limit,total,totalPages}} |
| POST | /api/readings | date,slot,value | 201 reading |
| PATCH | /api/readings/:id | at least one of date,slot,value | reading |
| DELETE | /api/readings/:id | bearer | 204 |
| GET | /api/reports?date=YYYY-MM-DD | bearer | daily,monthToDate,monthly |
| GET | /api/reports/range?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD | patient bearer | {startDate,endDate,stats} |
| GET | /api/reports/trend?date=YYYY-MM-DD | patient bearer | {startDate,endDate,readings} |
| GET | /api/doctor/patients | doctor bearer | {patients} |
| GET | /api/doctor/patients/:patientId/reports?date=YYYY-MM-DD | doctor bearer, assigned patient | daily,monthToDate,monthly |

History uses server-side LIMIT/OFFSET, default page 1 and limit 20; maximum
page 100000 and limit 100. Optional date with pagination is supported.
Results are ordered newest date first and chronological time slot within each
day (ID final tie-break). Empty or beyond-end pages return an empty array with
patient-specific totals; an empty dataset has zero totalPages. Total and page
share one SQL statement/snapshot. Separate requests may shift if entries are
added or removed; there is no cross-request snapshot promise.

Reading: `{id,date,slot,value}`; allowed slots are `morning`,
`after_breakfast`, `after_lunch`, `after_dinner`. No client-supplied user ID.
Dates are date-only, not timestamps; the future-date check uses the configured
IANA timezone (default Asia/Kolkata). Empty report stats: null highest/lowest/average,
zero count, empty daily readings. Aggregate average rounded to one decimal
in PostgreSQL (JSON number; the UI can format as one decimal).

Error body: `{message,fieldErrors?}`. Validation produces 400, unauthenticated
401, origin policy 403, missing or foreign-owned readings 404, duplicate
email/slot 409, rate limiting 429.

## Data safety decisions

- UUID identity; unique normalized email; bcrypt cost 12 with byte-length guard.
  No plaintext credentials or reusable refresh token contents in PostgreSQL.
- The JWT access/refresh keys and audiences are separate. Refresh sessions
  store SHA-256 token hashes. One atomic conditional UPDATE changes the hash:
  PostgreSQL row-level locking ensures a concurrent replay cannot win a second
  refresh. Register uses one atomic data-modifying CTE. Logout revokes the
  current refresh session and clears its cookie; an issued access token remains
  valid for its brief remaining lifetime. The API checks patient role on tokens
  and ownership in every data statement; a foreign ID yields 404.
- SameSite=Strict, scoped HttpOnly refresh cookies, origin/Fetch Metadata checks
  and exact configured CORS origin. Production HTTPS is required. Helmet,
  request size limits, auth and API throttles, no-store responses and safe
  error messages. Rate-limit state is in-memory: for multiple production
  replicas, use a shared Redis store and explicitly configure trusted proxies.
- The unique (user_id, reading_date, slot) constraint and four permitted slots
  make a fifth distinct slot impossible. An identical create replay returns
  409 instead of inserting duplicates. Idempotency-Key storage was deliberately
  omitted: the domain key already prevents duplicate effects; a production
  caller requiring replay of the original response can add scoped request keys.
- UUID, foreign keys, slot enum check and integer value bounds enforced by the
  database, even if UI code is bypassed. The date future rule uses application
  timezone and is enforced server-side. Bounded pool with connection/idle
  timeouts; SQL reports use a range on the patient-date unique index, one
  statement and SQL aggregates rather than fetching every record separately.
- Separate migration/app database roles; the app cannot create/drop tables.
  No DB row-level security policy: ownership is enforced by API query scoping;
  an app with direct credentials must be treated as trusted service code.
  The brief does not require full HIPAA/compliance certification. No real data.

The optional custom report route is `GET /api/reports/range?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` (bearer auth). It returns `{startDate,endDate,stats:{highest,lowest,average,count}}` calculated in one parameterised SQL query using inclusive dates and the authenticated patient ID. Invalid, reversed, or future dates are rejected. The original report route is unchanged.

## Tests

`npm test` executes HTTP integration tests through the Express entry point and real
PostgreSQL SQL using an isolated in-memory PGlite (Postgres WASM) engine.
The suite covers auth, hash storage, JWT expiration/rotation, origin rejection,
patient isolation, input validation, slot duplicates, reading CRUD,
report math/date boundaries, pagination boundaries, strict query validation and history isolation, inclusive custom ranges, and invalid range rejection. This verifies SQL semantics and concurrent
HTTP requests on the embedded engine. It does not exercise a remote networked
PostgreSQL instance, actual pool contention, simultaneous multi-connection row
locks, role grants or production HTTPS. If a local PostgreSQL server is
available, validate those independently before calling the app production-ready.

Additional project verification: the root `scripts/live-smoke.mjs` was run successfully against a disposable networked PostgreSQL 17.12 with actual pooled connections and the limited application role. See `../docs/VERIFICATION.md` for details and limitations.

## Optional daily reminder queue (free BullMQ + self-hosted Redis)

After applying schema migrations and role grants, start PostgreSQL and Redis,
then run `npm run worker` in a separate terminal. For a built backend use
`npm run build && npm run worker:start`. The worker is separate from the
HTTP server, so REST APIs work even when the job processor is stopped.
No hosted service, subscription or externally delivered notification is needed.

| Setting | Default |
|---|---|
| REDIS_URL | redis://127.0.0.1:6379 |
| REMINDER_TIME_ZONE | APP_TIME_ZONE (default Asia/Kolkata) |
| REMINDER_HOUR | 23 (0–23) |
| REMINDER_MINUTE | 45 (0–59) |

BullMQ upserts a single scheduler named `daily-reminder` for the configured
daily wall-clock time. The scheduled date is evaluated in the configured IANA
timezone, using the original job scheduling timestamp rather than the retry
execution time. The processor inserts a database log for every patient whose
selected day's reading count is below four, including patients with zero
readings; doctor accounts are excluded. A (user_id, reminder_date) primary key
and ON CONFLICT DO NOTHING make retries and duplicate workers safe. A log
contains date and number of recorded readings only; console/queue completion
metadata contain just date and number of new logs, never patient IDs, names,
email addresses, tokens or glucose readings. Logs do not send emails, texts
or push notifications.

Failed jobs retry up to three attempts with exponential backoff. Successful
and failed BullMQ metadata have bounded retention; PostgreSQL reminder logs
remain until explicitly cleaned up. Worker shutdown drains current work
before disconnecting. BullMQ repeat scheduling does not promise a separate
job for every missed calendar day when the worker/Redis is down for days.
For production persistence, configure durable Redis, no eviction of queue
keys, authentication/access controls, backups and appropriate data retention.

To verify the model and time-zone logic, run `npm test`. For an actual BullMQ
scheduler/worker integration test against a local isolated Redis database, run:

```sh
REMINDER_TEST_REDIS_URL=redis://127.0.0.1:6379/2 npm test
```

PowerShell:
`$env:REMINDER_TEST_REDIS_URL='redis://127.0.0.1:6379/2'; npm test`

The integration suite creates a uniquely named temporary queue, verifies
scheduler upsert, actual Worker processing, retry and idempotency, then removes
only that queue. It uses disposable embedded PostgreSQL for test tables,
not production patient data. The real Redis test skips if that environment
variable is absent. Use a dedicated local test Redis only.

## Feature notes

See [authentication](../docs/authentication/README.md), [readings](../docs/readings/README.md), [reports](../docs/reports/README.md), [Redis](../docs/redis/README.md), [BullMQ](../docs/bullmq/README.md), [doctor access](../docs/doctor/README.md) and [database security](../docs/database/README.md). Current results are in the [verification notes](../docs/VERIFICATION.md).

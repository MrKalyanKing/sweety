# Sweety — Blood Glucose Tracker

Private assessment working project for the Kenpath Junior Full Stack Developer position. Built with React/Vite/TypeScript, Node.js/Express/TypeScript and PostgreSQL. Read [requirements and architecture](docs/REQUIREMENTS.md) first. The source is unpublished and intended for Kalyan's review, understanding, validation and revisions before any employer submission.

- `client/`: React frontend
- `server/`: Express API and PostgreSQL schema
- `docs/`: requirements, technical walkthrough and verification notes

The assessment is due 25 December 2026. No real patient data should be entered into this demonstration.

## Features

- Four-slot daily journal and the required daily, month-to-date and previous-month reports, plus a custom inclusive date-range report.
- Custom theme-aware calendar, database-backed paginated history and a Recharts monthly line chart built only from stored readings.
- Optional Redis report cache with atomic database revision invalidation and a standalone free BullMQ worker for daily reminder logs.
- System-provisioned doctors can view their assigned patients' reports, read-only. See [doctor provisioning and authorisation](docs/DOCTOR.md).

## Local setup

See the individual client/server READMEs for exact commands and environment variables. Install Node.js/npm and PostgreSQL. Run the database migrations and seed before starting the backend, then the Vite client. Copy each `.env.example` to `.env` and replace demo credentials/secret placeholders with locally generated secrets. Never commit `.env` files. Backend defaults to port 3000 and Vite forwards `/api` to it.

## Notes: assumptions, decisions and limitations

These are the assumptions made where the brief did not specify a behaviour, and the known limits of this implementation.

### Assumptions

| Topic | Assumption / design decision |
|---|---|
| Input and units | A patient manually enters a whole-number measurement in mg/dL from their meter. No device integration, conversion, clinical interpretation, or medical recommendation is implied. |
| Calendar dates | Store a PostgreSQL DATE without time-of-day. Today is evaluated in the same configurable IANA timezone on client and server (Asia/Kolkata by default). Future readings are invalid. All four slots are labels rather than enforced clock-time windows. |
| Patient identity | Public sign-up always creates a patient. Doctors are provisioned by the system owner and can read only explicitly assigned patients’ reports. Assignments are checked in the same report SQL statement; there is no public doctor signup or admin portal. |
| Duplicate readings | A date and slot uniquely identify a patient's measurement. Duplicate attempts return HTTP 409, including concurrent requests. Four valid slots make a fifth distinct record impossible. A user must edit an existing record instead of overwriting it automatically. |
| Reports | Daily is the selected date; month-to-date is the first day through the selected date; monthly is the whole preceding calendar month, not a rolling 30-day period. The extra custom-range tab accepts inclusive start/end dates. Average is the arithmetic mean of recorded values, rounded to one decimal; missing slots are excluded, not treated as zero. No data returns null statistics and count 0. |
| Pagination | History defaults to page 1/20 records and returns complete patient-scoped count metadata. Date-only journal calls stay unpaginated because the domain allows at most four readings. Historical ordering is date descending, slot chronological, then stable ID. Offset pagination is enough for this small assessment. |
| Authentication | Short-lived JWT access tokens stay in memory; rotating refresh tokens are sent in HttpOnly cookies and represented by hashes in the database. Logout revokes the refresh session; a previously issued access token may persist until its short expiry. |
| Database permissions | A migration owner performs DDL and doctor provisioning/assignments; the application role has limited CRUD rights and cannot insert a doctor role or edit assignments. Resource ownership is enforced on every API query. Native PostgreSQL row-level security is not implemented. |
| Monthly chart | Daily and month-to-date tabs show the selected calendar month’s trend; previous-month shows the whole previous month. The chart connects actual measurements in slot order (no invented readings or clock times). All measured values are also available in an accessible table. |
| Redis caching | Optional server-side Redis keys include patient identity, report scope and a durable revision. A PostgreSQL trigger advances the revision in the same transaction as any reading mutation. Old cache keys become unreachable immediately and expire after the configured TTL; the API queries PostgreSQL on Redis failure. The browser always receives no-store. Doctor report access is checked live and bypasses the cache. Redis is local and synthetic data only; production would require separate secured storage, TLS, ACLs, operational retention and cache encryption/privacy review. |
| Daily reminders | The free BullMQ worker runs independently, scheduled at 23:45 in the configured timezone by default. It records one persistent reminder per patient/day when fewer than four slots are recorded. Retries and overlapping runs cannot insert duplicate logs. No emails or real notifications are sent; only aggregate counts are written to stdout. |
| Concurrency and idempotency | Unique constraints and atomic SQL writes protect duplicates and refresh rotation. Row locking is performed by PostgreSQL where writes need it, not added indiscriminately. An identical repeated create gets a conflict rather than replaying its original response; persistent idempotency keys were intentionally not added. |
| Design | The web UI is inspired by Apple Liquid Glass, not an exact native renderer. It uses 50% translucent material, a damped-spring indicator, approximate optical bevel effects when supported and accessible fallbacks. Full WebGPU/WASM compositing and a measured FPS benchmark were not attempted. |

### With more time

- Extend doctor access with a secure administrative assignment workflow, consent and audit policies. Add more chart views or real user notification delivery only if requirements call for it.
- Add cross-tab session coordination, immediate access-token revocation if required, shared rate-limit storage for multiple servers, keyset pagination for larger histories, broader accessibility and load testing, and deployment-specific HTTPS/security validation.
- The optional PostgreSQL Docker configuration is provided; Docker itself was unavailable in the verification environment. Equivalent migrations, grants, seed, and pooled networked PostgreSQL were tested independently. Test Docker Compose on the target machine.
- The application is a demonstration using synthetic data, not a clinically validated or production-ready product. Real deployment requires privacy/security review and operational safeguards.

This is an AI-assisted implementation for review and understanding. The project has not been published or submitted. Refer to [requirements and architecture](docs/REQUIREMENTS.md) and [verification notes](docs/VERIFICATION.md) for technical details and test evidence.

### Quick start (Windows PowerShell)

From the extracted `sweety` folder, install Node.js 22+ and either local PostgreSQL 14+ or Docker Desktop. For optional Docker PostgreSQL setup:

```powershell
Copy-Item .env.example .env
# Edit root .env and choose unique passwords for these local roles.
docker compose up -d postgres
cd server
Copy-Item .env.example .env
# Set DATABASE_URL to sweety_app and MIGRATION_DATABASE_URL to sweety_owner,
# using the passwords and port you set in the root .env.
# Generate separate values for JWT_ACCESS_SECRET and JWT_REFRESH_SECRET:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm ci
npm run migrate
npm run seed
npm run dev
```

In another PowerShell window from the project root:

```powershell
cd client
Copy-Item .env.example .env
npm ci
npm run dev
```

Open `http://localhost:5173`. Seeded example login: `demo@example.test` / `demo-only-12345` (fictional development demo only). Register your own fictional test user if you prefer. Both client/server use `Asia/Kolkata` calendar dates by default; set `VITE_APP_TIME_ZONE` and `APP_TIME_ZONE` consistently if you choose a different policy. For native PostgreSQL instead of Compose, follow `server/README.md` to create the roles/database, migrate and grant privileges. Docker setup is optional and must be tested in an installed Docker environment.

### Optional Redis and BullMQ (free local software)

The patient API runs without Redis if `REDIS_URL` is unset. For both bonuses, add Redis to the same local Compose stack:

```powershell
docker compose up -d postgres redis
```

Set `REDIS_URL=redis://127.0.0.1:6379/1` in `server/.env` (or your chosen local Redis port); `REPORT_CACHE_TTL_SECONDS=60`. Restart the API. Start the independent background worker in another terminal from `server/`:

```powershell
npm run worker
```

The worker uses standard, MIT-licensed BullMQ; no BullMQ Pro or hosted Redis account is needed. It stores a persistent reminder log in PostgreSQL; configure `REMINDER_TIME_ZONE`, `REMINDER_HOUR`, and `REMINDER_MINUTE` in the server env, default 23:45 Asia/Kolkata. Existing Docker volumes do not rerun init scripts. Run `npm run migrate` and reapply `server/src/database/migrations/roles.example.sql` using the owner when upgrading an existing database. Do not expose Redis or PostgreSQL publicly. Compose starts infrastructure, not the app processes; the API, frontend and worker run separately.

### Doctor demo login

The owner connection in `server/.env` must be available when running the seed. Sign in as `demo-doctor@example.test` with `demo-only-12345`. This fictional doctor can view `demo@example.test` only. A separate unassigned patient exists to test access denial. Follow [doctor provisioning](docs/DOCTOR.md) for the owner-only assignment operation.

### Tests and builds

Backend: 15 automated tests including the actual BullMQ/Redis queue test (set `REMINDER_TEST_REDIS_URL` to a disposable local Redis to enable it). Frontend: 16 unit tests and 10 rendered React Testing Library reading-form tests (jsdom + user-event; only the service boundary is mocked). The separate localhost smoke tests exercise networked PostgreSQL, real Redis, actual BullMQ and browser interaction. See [test-case matrix](docs/TEST_CASES.md).

```powershell
cd server
npm test
npm run build
cd ../client
npm test
npm run build
```

With a disposable local stack running, run the root `node scripts/live-smoke.mjs`, `node scripts/redis-cache-smoke.mjs`, `node scripts/reminders-live-smoke.mjs`, `node scripts/browser-smoke.mjs` and `node scripts/doctor-browser-smoke.mjs` as described in the [test-case matrix](docs/TEST_CASES.md). Do not run it against any real or shared database. See [verification notes](docs/VERIFICATION.md) for the results from the current build.

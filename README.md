# Sweety | Blood glucose tracker

Sweety is a small full-stack application for recording daily glucose values and checking trends over time. Patients can register, enter readings in four daily slots, update or remove entries, and view reports. Doctors use a separate read-only workspace to view the reports of patients assigned to them.

Built for the Kenpath assessment using React, Vite, TypeScript, Express and PostgreSQL. Redis and BullMQ run locally as optional services. Use fictional data only; Sweety is not a diagnostic or clinical decision-making tool.

## Project structure

```text
client/     React application, feature modules and shared components
server/     Express API, PostgreSQL migrations, seed and worker
docs/       Feature notes, screenshots and test results
scripts/    Live integration and browser checks
infra/      Local database initialisation
```

Inside each backend module, routes define the API, controllers handle HTTP, services apply business rules, schemas validate inputs and models contain SQL. The frontend keeps related pages, components, hooks, services and schemas together in feature folders. A shared Axios instance handles API requests. See the [frontend README](client/README.md) and [backend README](server/README.md).

## Feature documentation

| Feature | What's covered |
| --- | --- |
| [Authentication](docs/authentication/README.md) | Registration, role-based login, session rotation and auth API |
| [Readings and history](docs/readings/README.md) | Daily journal, branded calendar, reading validation, CRUD and pagination |
| [Reports and charts](docs/reports/README.md) | Fixed report periods, custom range, SQL statistics and monthly trend |
| [Redis report cache](docs/redis/README.md) | Setup, versioned cache keys, TTL and fallback |
| [Daily reminders](docs/bullmq/README.md) | BullMQ scheduling, retry handling and idempotent database logs |
| [Doctor workspace](docs/doctor/README.md) | Assigned-patient reports and access rules |
| [Database and security](docs/database/README.md) | Schema, constraints, restricted DB accounts and HTTP protection |

The [requirements and architecture notes](docs/REQUIREMENTS.md) map the original brief to the implementation.

## Local setup (Windows PowerShell)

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

Open `http://localhost:5173`. Seeded example login: `demo@example.test` / `demo-only-12345` (fictional development demo only). Register your own fictional test user if you prefer. Both client/server use `Asia/Kolkata` calendar dates by default; set `VITE_APP_TIME_ZONE` and `APP_TIME_ZONE` consistently if you choose a different policy. For native PostgreSQL instead of Compose, follow the [backend setup](server/README.md) to create the roles/database, migrate and grant privileges. Docker setup is optional. The Compose configuration passed validation; starting containers still needs a working Docker Engine.

### Optional Redis and BullMQ (free local software)

The patient API runs without Redis if `REDIS_URL` is unset. For both bonuses, add Redis to the same local Compose stack:

```powershell
docker compose up -d postgres redis
```

Set `REDIS_URL=redis://127.0.0.1:6379/1` and `REPORT_CACHE_TTL_SECONDS=60` in `server/.env`. Use your chosen local Redis port if different. Restart the API. Start the independent background worker in another terminal from `server/`:

```powershell
npm run worker
```

The worker uses standard, MIT-licensed BullMQ; no BullMQ Pro or hosted Redis account is needed. It stores a persistent reminder log in PostgreSQL; configure `REMINDER_TIME_ZONE`, `REMINDER_HOUR`, and `REMINDER_MINUTE` in the server env, default 23:45 Asia/Kolkata. Existing Docker volumes do not rerun init scripts. Run `npm run migrate` and reapply the [database grants](server/src/database/migrations/roles.example.sql) using the owner when upgrading an existing database. Do not expose Redis or PostgreSQL publicly. Compose starts infrastructure, not the app processes; the API, frontend and worker run separately.

### Doctor demo login

The owner connection in `server/.env` must be available when running the seed. Sign in as `demo-doctor@example.test` with `demo-only-12345`. This fictional doctor can view `demo@example.test` only. A separate unassigned patient exists to test access denial. Follow [doctor provisioning](docs/DOCTOR.md) for the owner-only assignment operation.

## Screenshots

These are browser captures from the 24 December verification run, with fictional data, not design mock-ups. Dimensions below identify viewport widths rather than physical hardware.

### Laptop / desktop view (1440 px wide)

**Sign in**

![Login, laptop viewport](docs/screenshots/01-login.png)

**Daily glucose journal**

![Journal, laptop viewport](docs/screenshots/02-journal.png)

**Calendar**

![Custom calendar, laptop viewport](docs/screenshots/05-calendar.png)

**Reading history**

![Paginated history, laptop viewport](docs/screenshots/06-history.png)

**Reports**

![Daily report, laptop viewport](docs/screenshots/03-reports.png)

**Custom range**

![Custom range, laptop viewport](docs/screenshots/07-custom-range.png)

**Monthly chart**

![Monthly trend chart, laptop viewport](docs/screenshots/08-monthly-chart.png)

**Doctor workspace**

![Doctor workspace, laptop viewport](docs/screenshots/doctor-desktop.png)

### Tablet view (768 px wide)

![Monthly chart, tablet viewport](docs/screenshots/09-tablet-chart.png)

### Mobile view (390 px wide)

**Glucose report**

![Reports, mobile viewport](docs/screenshots/04-mobile-reports.png)

**Monthly chart**

![Chart, mobile viewport](docs/screenshots/10-mobile-chart.png)

**Doctor workspace**

![Doctor workspace, mobile viewport](docs/screenshots/doctor-mobile.png)

## Tests and results

Run the suite from each package directory:

```powershell
cd server
npm test
npm run build
cd ../client
npm test
npm run build
```

The backend suite includes isolated PostgreSQL-compatible integration tests. For the BullMQ queue test, set `REMINDER_TEST_REDIS_URL` to a disposable local Redis instance; it skips when unset. The frontend suite includes unit tests and React Testing Library tests for the real reading form with a mocked HTTP service. The project also has separate live PostgreSQL, Redis, BullMQ and browser checks. Run them against a disposable database and Redis only.

Final review (24 December): 15 backend and 26 frontend tests passed, with zero failures. The real-service checks also passed for PostgreSQL, Redis (including outage/recovery) and BullMQ, and both Chromium browser smoke tests passed.

Read the [test-case matrix](docs/TEST_CASES.md) for scope and expected outcomes, and the [verification notes](docs/VERIFICATION.md) for actual results and evidence. Docker Compose starts the database services only. The [Compose configuration checks](docs/test-evidence/2026-12-24-docker-compose.txt) passed, but container startup was blocked because Docker Engine was unavailable. A networked PostgreSQL and Redis were used independently for the runtime tests.

## Notes: assumptions and improvements

- The four reading slots are labels, not enforced clock times. Values are entered manually in mg/dL. Dates are stored without time of day; the default application time zone is Asia/Kolkata.
- Statistics ignore empty slots. Previous month means the entire preceding calendar month, not a rolling 30-day period.
- The chart displays recorded readings only. The glass treatment is a web-native Apple-inspired design, not Apple's renderer or a measured refresh-rate claim.
- Doctor provisioning and assignment happen under an owner login. There is no public doctor registration, consent workflow or administrative screen.
- Redis is disposable and cache failures fall back to the database. The reminder worker stores logs for incomplete daily records but does not deliver notifications.
- PostgreSQL permissions and application query filters enforce role and data isolation. Native PostgreSQL row-level security is not implemented.
- Short-lived access tokens may remain valid until expiry after logout. Cross-tab refresh coordination, shared rate limits, keyset pagination for large datasets and immediate revocation are useful future improvements.
- For production use, strengthen network security, audit and consent policy, privacy/retention controls, testing and operational monitoring. Use real patient data only in a properly evaluated clinical system.

This implementation was prepared with AI assistance. The code and decisions are documented for review and the technical walkthrough. The development milestones were originally saved as project archives; Git history imports those actual snapshots on 24 December. The commit dates reflect the import, not the original development timestamps.

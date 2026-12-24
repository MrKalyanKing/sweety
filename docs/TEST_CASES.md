# Sweety test cases and results — 23 December 2026

Every test uses fictional users and measurements. Separate automated unit/component tests, PostgreSQL integration tests, queue integration tests and actual desktop/mobile browser tests were executed; a mocked service test is not counted as a live network test.

## Backend automated tests (15/15 passed with Redis enabled)

| ID | Scenario | Expected result | Result |
|---|---|---|---|
| B01 | Calendar date parsing and January/leap-year rollover | Invalid dates rejected; correct date intervals | Pass |
| B02 | Registration, password hash, normalized duplicate email, login | bcrypt hash only; duplicate 409; correct login and wrong password denial | Pass |
| B03 | Concurrent refresh rotation, origin security and logout | Exactly one old-token rotation; malicious origin and reuse denied | Pass |
| B04 | Missing, expired, wrong-type and valid JWT | Unauthenticated requests rejected; valid access accepted | Pass |
| B05 | Bounds, integer, slot, future/invalid calendar date and spoofed user ID | Invalid inputs rejected with clear 400 errors | Pass |
| B06 | Concurrent duplicate, list/edit own, denied foreign access | One insert, one 409; other patient cannot view or mutate | Pass |
| B07 | Daily/MTD/prior month stats, slot order and isolation | Correct max/min/count/rounded mean; empty patient has no data | Pass |
| B08 | Four valid slots, fifth duplicate, deletion | Four allowed; extra rejected; deleted ID then 404 | Pass |
| B09 | Paginated history, stable ordering, filtered and empty pages | Correct totals, limits and no duplicate rows across pages | Pass |
| B10 | Malformed, oversized and unauthed pagination | Reject invalid/unknown/unsafe values; 401 without token | Pass |
| B11 | Custom date range, endpoints, empty and invalid ranges | Both bounds inclusive; same-day works; future/reversed/malformed rejected | Pass |
| B12 | Doctor login/refresh, assignment, revocation, role and signup spoof | Assigned-only reports, revocation immediately denied, no self-promotion, no patient mutations by doctor | Pass |
| B13 | Reminder time-zone rollover | Correct intended local calendar day | Pass |
| B14 | Reminder SQL: zero/three/four readings, doctor, concurrent rerun | Only incomplete patients, one row per patient/day | Pass |
| B15 | Real BullMQ plus local Redis, scheduler, worker, injected first failure and retry | Single recurring scheduler; retry succeeds; replay logs zero new records | Pass |

The backend automated suite uses PGlite for SQL semantics; B15 also connects to real Redis 7.2.8. Live smoke below uses real networked PostgreSQL 17.12 with migration/application roles.

## Frontend automated tests (26/26 passed)

| ID | Scenario | Expected result | Result |
|---|---|---|---|
| F01–F02 | Auth validation | Invalid credentials rejected; correct shape accepted | Pass (2) |
| F03–F06 | Schema: required, numeric limits, slot/date and duplicate constraints | Correct local errors and valid readings accepted | Pass (4) |
| F07–F09 | Calendar date formatting, leap and reporting periods | Correct timezone/date arithmetic | Pass (3) |
| F10–F14 | Calendar grid, valid bounds, month/year movement, future selection and keyboard motion | Correct date and roving navigation math | Pass (5) |
| F15 | Damped spring integration | Settles toward target; stable numeric integration | Pass (1) |
| F16 | Monthly trend projection | Chronologically ordered measured points only | Pass (1) |
| F17 | Reading form blank input (React Testing Library) | Error; no request | Pass |
| F18 | Reading form 39 | Lower bound error, no request | Pass |
| F19 | Reading form 601 | Upper bound error, no request | Pass |
| F20 | Reading form decimal | Whole-number error | Pass |
| F21 | Reading form occupied date/slot | Duplicate message, no request | Pass |
| F22 | Reading form valid create | Correct numeric payload and completion callback | Pass |
| F23 | Reading form existing record edit | Prefilled, preserves ID, submits changed value | Pass |
| F24 | API error then retry | Visible failure, preserves draft, successful retry | Pass |
| F25 | Cancel form | No mutation request | Pass |
| F26 | Pending submission | Buttons disabled; second request prevented | Pass |

RTL tests render actual React components in jsdom and use user-event; only the API service boundary is mocked. Native-dialog behaviour, chart geometry and CSS responsiveness are covered in real browser smoke checks.

## Real services and browser checks

| Area | Execution evidence | Result |
|---|---|---|
| PostgreSQL 17.12 | Actual migrations/grants, seed, pg pool, concurrent duplicate and refresh, isolation, validation, report and pagination ranges | Pass |
| Monthly trend API | Chronological actual values across month, date bounds, no other patient's rows | Pass |
| Redis 7.2.8 | First report populated expiring cache; repeat API read hit Redis; browser no-store | Pass |
| Cache invalidation | Create, patch and delete advanced durable revision and returned new stats, without serving old cached version | Pass |
| Cache isolation | Distinct patient-scoped key and no cross-patient data reuse | Pass |
| BullMQ + real Redis + real PostgreSQL | Scheduler metadata and idempotent scheduling; actual worker executed and persisted only incomplete patient logs; doctors excluded; replay inserted zero rows | Pass |
| Patient browser | Login, daily/MTD/previous/custom reports, add/edit/delete and error rendering, browser refresh, signout and protected routes | Pass |
| Custom calendar | Keyboard motion, future-month disabled, Escape focus return, nested editor dialog remains open | Pass |
| History | Real database-backed next/previous pages and page size; no duplicate page entries | Pass |
| Chart | Actual Recharts line rendered; selected/previous month and date controls; desktop/tablet/mobile responsive widths | Pass |
| Doctor workspace | Login into assigned-patient portal; select shows assigned demo only; no editing action; three report tabs; patient route redirects back; responsive layout and logout | Pass |
| Responsive browser | Representative 320, 375, 390, 768, 1024 and 1440 CSS-pixel widths exercised for charts and doctor portal; no horizontal overflow in the tested views | Pass |
| Browser runtime | No uncaught page exceptions across patient and doctor smoke paths | Pass |

## Reproduction commands

Use an empty disposable local database and Redis instance only. Start them, migrate, apply database roles, seed, then start API and Vite in separate terminals. Install dependencies using `npm ci` in server/client. In PowerShell (Redis integration test URL must be local):

```powershell
cd server
$env:REMINDER_TEST_REDIS_URL = "redis://127.0.0.1:6379/2"
npm test
npm run build
cd ../client
npm test
npm run build
cd ..
npm ci
npx playwright-core install chromium
$env:REDIS_URL = "redis://127.0.0.1:6379/1"
node scripts/live-smoke.mjs
node scripts/redis-cache-smoke.mjs
# For this standalone worker smoke script, set DATABASE_URL/JWT secrets to the disposable server config.
node scripts/reminders-live-smoke.mjs
node scripts/browser-smoke.mjs
node scripts/doctor-browser-smoke.mjs
```

The Redis smoke script checks the optional API cache (ensure it uses the same Redis URL). Live scripts generate synthetic test records; they must not run against a shared or production instance. Use `PLAYWRIGHT_CHROMIUM_PATH` if pointing at an installed Chromium binary. Screenshots are under `docs/screenshots/`. No medical diagnoses, paid services, or notifications to real patients were used. Physical device testing, full production deployment and concurrent production-scale load tests remain outside the demonstrated scope.

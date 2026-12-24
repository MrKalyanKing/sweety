# Verification record — 22–23 December 2026

## Tested results

| Area | Actual verification | Result |
|---|---|---|
| Backend | `npm run build` (TypeScript) | Passed |
| Backend | `npm test` — 15 automated tests with PGlite + real Redis/BullMQ (one queue test opt-in) | 15/15 passed |
| Frontend | `npm run build` (TypeScript + Vite production bundle) | Passed |
| Frontend | `npm test` — 16 unit tests (validation, calendar math, keyboard date navigation, damped spring, monthly trend), 10 rendered component tests with React Testing Library + user-event | 26/26 passed |
| Real PostgreSQL | Disposable local PostgreSQL 17.12 via temporary embedded server binary; actual `pg` network pool, migrations, grants and seed | Passed |
| Real PostgreSQL permissions | Runtime user attempted CREATE TABLE and was denied (SQLSTATE 42501) | Passed |
| Real HTTP API | Concurrent duplicate creates returned 201 + 409; one record persisted | Passed |
| Real HTTP API | Isolation: independent patient cannot see, edit or delete another's record | Passed |
| Real HTTP API | Daily, month-to-date, prior-month aggregates and range boundaries | Passed |
| Real HTTP API | Out-of-range/fractional/future-date validation | Passed |
| Real HTTP API | Custom date range: inclusive cross-month totals, patient isolation and invalid date rejection | Passed |
| Real HTTP API | Paginated history with total count, ordered non-overlapping pages, invalid bounds and patient isolation | Passed |
| Real HTTP API | Monthly trend, chronological real readings, patient isolation | Passed |
| Real Redis | Cache hit, TTL, revision invalidation on create/edit/delete, patient key isolation, browser no-store | Passed |
| Real BullMQ/Redis + PostgreSQL | Daily scheduler and worker execution, less-than-four rule, doctor exclusion, idempotent log | Passed |
| Doctor role | Owner-controlled assignment, signup spoof rejection, role guard, unassigned and revoked denial | Passed |
| Real HTTP API | Concurrent refresh rotation produced one success and one rejection; subsequent logout/reuse rejected | Passed |
| Browser | Real localhost Vite + Express + PostgreSQL: seeded login and journal, validation, create/edit/delete, three reports, refresh on reload, sign-out, protected route | Passed |
| Browser | Custom calendar keyboard navigation, future-month block, focus return and nested dialog Esc; history page-size and forward/back controls | Passed |
| Browser | Custom date range selection, same-day report totals, responsive tab layout | Passed |
| Browser | Actual Recharts monthly trend and doctor role workspace; responsive widths 320/375/390/768/1024/1440; patient route protection | Passed |
| Browser | No uncaught JS page exceptions in tested flows | Passed |

The reading-form component suite uses jsdom and simulates user input with the actual React form, validators and event handlers; only the API service boundary is mocked. It covers blank input, lower/upper bounds, decimals, duplicates, valid creation, editing, API failure and retry, cancellation and pending-request protection. Real HTTP and browser smoke tests separately exercise the actual network/database and custom calendar.

The live HTTP test is `scripts/live-smoke.mjs`. The browser smoke test is `scripts/browser-smoke.mjs`, using Playwright for the local test application (not external sites). Existing test run used an isolated PostgreSQL server and headless Chromium packaged for the cloud environment. No employer system, public hosting, or real medical data was involved.

### Reproduce browser checks on your computer

Start disposable local PostgreSQL, migrate and seed, then start backend on localhost:3000 and frontend on localhost:5173. From project root:

```sh
npm ci
npx playwright-core install chromium
npm run test:api
npm run test:browser
```

Alternatively set `PLAYWRIGHT_CHROMIUM_PATH` to a locally installed compatible Chromium executable. The smoke tests create fictional accounts and modify only seeded demo data; do not point them at a production or shared database. Use the default demo credentials and an untouched `demo@example.test` user with the three seeded daily readings for browser verification. The tests save screenshots under `docs/screenshots/`.

## Screenshots (real local app with synthetic seed data)

- `01-login.png`: login page.
- `02-journal.png`: date selector and the four reading slots.
- `03-reports.png`: report statistics based on real API results after CRUD.
- `04-mobile-reports.png`: responsive report view with synthetic readings.
- `05-calendar.png`: the new custom, theme-aware calendar.
- `06-history.png`: paginated reading history, six synthetic records and five per page.
- `07-custom-range.png`: additional custom date-range report and clipboard count icon.
- `08-monthly-chart.png`, `09-tablet-chart.png`, `10-mobile-chart.png`: actual monthly line chart rendered at desktop, tablet and mobile widths.
- `doctor-desktop.png`, `doctor-mobile.png`: assigned-patient doctor report portal.
- `backend-test-evidence.png`: rendered actual test-output excerpt for Redis, BullMQ and doctor access. Full recorded check lines: `integration-test-results.txt` and `reminder-test-results.txt`.

The new palette proposal remains pending approval; screenshots retain the existing colours.

## Intentional trade-offs and remaining checks

- The UI is **Apple Liquid Glass-inspired, not a pixel-perfect native Apple or full Liquid Rust WebGPU renderer**. It includes 50%-opacity glass material, a static Snell-law-inspired bevel displacement map in compatible browsers, a numerically integrated damped spring on the segmented control that stops at rest and respects reduced motion, and CSS fallbacks. The full Rust/WASM WebGPU library requires an actual rendered content texture and more complex compositing of live DOM. No GPU/FPS benchmark or native visual-equivalence claim was made. This is the main remaining design difference from the original showcase.
- Idempotency-Key persistence was not added: the four-slot constraint and 409 conflict handling already prevent duplicate data effects. A future system promising identical response replay would add scoped request keys and expiry.
- The refresh JWT is rotated atomically; access JWTs remain valid until their short expiry after logout. Concurrent refreshes across browser tabs may cause a stale refresh rejection; the frontend coordinates concurrent refresh requests within one tab. Production could add cross-tab coordination or a session-revocation strategy. The doctor role is separately provisioned and its live assignment checks prevent unassigned access; role/token revocation beyond these checks remains a production consideration.
- Do not expose the demo database publicly. Optional Docker Compose configuration was prepared, syntax shell-checked, and equivalent SQL was exercised against real PostgreSQL; Docker itself was not installed in the test environment. Verify Compose on your machine. Multi-replica rate limiting, full load testing, native Postgres production deployment, HTTPS/cookie behavior in a deployed environment, and clinical security/privacy compliance remain out of scope.
- The mandatory scope and requested extras (custom calendar and custom range) are complete and tested. Pagination, charts, React Testing Library, Redis caching, BullMQ and doctor bonuses are implemented; the optional infrastructure-only Compose setup is provided, but Docker itself was unavailable for execution. See [test-case matrix](TEST_CASES.md). The project should be reviewed by Kalyan independently before publication and submission; do not represent AI-assisted work as solely independently authored.

## Submission status

No public GitHub repository has been created and no employer submission or reply has been sent. Review the source and tests, make any necessary changes, and decide on legitimate incremental commits. If publishing the final repo, confirm no secrets, real data or private company source are included. Supply the repo, README, `.env.example`, demo seed and screenshot(s) or a brief recording as requested by the employer.

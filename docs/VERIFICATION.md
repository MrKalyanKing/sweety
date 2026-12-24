# Verification

## Final review — 24 December 2026

The source was formatted for readability before the final test run. Authentication and request-state identifiers were clarified, and short comments were added for the concurrency safeguards. The API contract, database schema, dependencies and UI colour palette were not changed.

| Check | Result | Command output |
| --- | --- | --- |
| Backend TypeScript build | Passed | [Live services log](test-evidence/2026-12-24-live-services.txt) |
| Backend automated suite with real Redis enabled | 15 passed, 0 failed, 0 skipped | [Backend test log](test-evidence/2026-12-24-backend-tests.txt) |
| Frontend TypeScript/Vite build | Passed | [Frontend test log](test-evidence/2026-12-24-client-tests.txt) |
| Frontend automated suite | 26 passed, 0 failed | [Frontend test log](test-evidence/2026-12-24-client-tests.txt) |
| Networked PostgreSQL 17.12 | Migrations, restricted application role, seed and HTTP smoke checks passed | [Live services log](test-evidence/2026-12-24-live-services.txt) |
| Redis 7.2.8 report cache | Hit, expiry, isolation, invalidation, outage fallback and recovery passed | [Live services log](test-evidence/2026-12-24-live-services.txt) |
| Actual BullMQ 6.9.0 worker and Redis + PostgreSQL | Scheduler, queue processing, retry, patient filtering, persistent logs and replay passed | [Backend log](test-evidence/2026-12-24-backend-tests.txt), [live services log](test-evidence/2026-12-24-live-services.txt) |
| Docker Compose configuration (v5.8.1) | Passed; container startup blocked by unavailable Docker Engine | [Compose command output](test-evidence/2026-12-24-docker-compose.txt) |
| Chromium patient and doctor browser smoke tests | Both passed, including representative responsive views | [Browser log](test-evidence/2026-12-24-browser-tests.txt) |

The automated total is 41 tests (15 backend and 26 frontend). The backend suite uses PGlite for the SQL tests, including the job retry case with real Redis. Separate live smoke tests use an actual networked PostgreSQL database, Redis and the BullMQ worker. These checks are additional to the 41 automated cases.

## Final Git-readiness rerun

Both builds passed again. The default backend suite passed 14 tests and skipped the Redis-dependent queue test because a test Redis URL was not set. All 26 frontend tests passed. The earlier full Redis-enabled run above remains the evidence for the 15th backend test. [Rerun output](test-evidence/2026-12-24-final-git-check.txt).

## What the live checks show

- **PostgreSQL:** real migrations and grants, seed and health check; concurrent duplicate creates returned one success and one conflict; a patient could not access another patient's readings; date ranges and averages matched the expected results; refresh rotation allowed only one request to succeed.
- **Redis:** the first report populated a cache key with a TTL. The next request increased Redis's own hit counter. Creating, editing and deleting readings changed the revision so the API returned new statistics. Separate patients had separate cache entries; browser responses were marked `no-store`.
- **Redis outage:** a cached average of 101 was warmed, Redis was stopped, and a reading was updated to 131. The API returned HTTP 200 with 131 while Redis was down. After restart it still returned 131; another request increased the Redis hit counter. PostgreSQL remained the source of truth. See the [safe outage reproduction steps](test-evidence/2026-12-24-redis-outage-reproduction.md).
- **BullMQ:** the scheduler was registered twice and remained a single scheduler. An actual worker processed the queued reminder job against PostgreSQL. Patients with zero or three readings qualified; a patient with four readings and doctor accounts did not. Replaying the job inserted no additional rows. The separate queue integration test deliberately fails the first processing attempt and verifies retry.
- **Doctor access:** automated tests verified role guards, assignments, unassigned access denial, immediate denial after assignment revocation and prevention of patient self-promotion.

All test data is fictional. The log files contain the command output and pass/exit information from the disposable local environment. Local workspace paths may be shortened for sharing; no test output or pass/fail counts have been altered.

## Browser checks and screenshots

The initial local browser verification on 23 December exercised login, journal CRUD, report periods and custom range, keyboard calendar navigation, pagination, charts, doctor-only navigation and sign-out. It also checked representative 320, 375, 390, 768, 1024 and 1440 px widths for horizontal overflow in the chart and doctor layouts. There were no uncaught page exceptions in those flows.

The 24 December browser rerun passed all patient and doctor smoke checks. All 12 app captures were refreshed from that run. The [browser output](test-evidence/2026-12-24-browser-tests.txt) records each check and both successful exit codes.

The screenshot gallery in the [project README](../README.md#screenshots) contains actual running-app captures with fictional data. Device headings refer to browser viewport widths, not physical hardware. The older backend test-results image is a rendered excerpt of earlier actual output; the text logs above are the evidence from the latest execution.

## Run the checks locally

Follow the [setup guide](../README.md#local-setup-windows-powershell) to start a disposable database, apply migrations/grants and seed it. The [test cases](TEST_CASES.md) contain the commands, expected results and limits. With Redis stopped, the core HTTP API should still work; a worker requires Redis to run.

## Limits of this verification

- The official Docker Compose CLI validated the configuration, images, local port bindings, read-only mounts and init script syntax. The actual `up -d --wait` command failed because the Docker Engine was unavailable. Container health and volume persistence remain unverified. The PostgreSQL, Redis and BullMQ runtime checks above were run separately. [Actual output](test-evidence/2026-12-24-docker-compose.txt).
- The browser checks use Chromium viewport emulation. Physical devices, all browser engines and production load were not tested.
- The interface is Apple Liquid Glass-inspired; it uses a spring animation and optical bevel effect with fallbacks, not a full native Apple or Liquid Rust renderer. There is no measured FPS claim.
- The reminder worker writes logs only. There is no external notification delivery, no clinical decision support, and no production privacy or compliance claim.
- The application role is limited, but PostgreSQL native row-level security is not implemented. Cross-tab refresh coordination and immediate access token revocation remain possible improvements.

# Sweety — Engineering and requirements walkthrough

**Kenpath Junior Full Stack Developer – JavaScript & AI assessment**  
Submission deadline: Friday, 25 December 2026 (the email does not give a precise hour).  
This is a private, AI-assisted working project for Kalyan's review. It must not be published or submitted until he reviews the code, validates its behavior, and approves the submission. Do not claim that AI-generated code was independently authored; be transparent about assistance if asked.

## 1. What the employer actually asks for

Sweety helps an authenticated patient record blood-glucose measurements in mg/dL and review daily and monthly summaries. It is a software demonstration, not a medical decision-making tool. Use fictional data only; no medical recommendations or claims of clinical accuracy.

Required stack: Node.js + Express, PostgreSQL, React. TypeScript, Vite, modular structure and the security measures below are engineering choices for this implementation. Prioritize correctly functioning features, meaningful tests and straightforward setup over elaborate extras.

| Requirement | Acceptance criterion |
|---|---|
| Account creation | A new patient registers with name, email and password. Duplicate email is rejected. Password is bcrypt-hashed. |
| Login | Valid credentials return authenticated identity and a short-lived access token; invalid login fails without disclosing which credential is wrong. |
| Isolation | Reading list, mutation and all report calculations always use identity obtained from validated credentials, not a body or URL patient ID supplied by the client. |
| Create reading | Patient selects date and one of four slots, supplies an integer glucose value from 40–600 mg/dL inclusive. UI shows validation errors. |
| Read/update/delete | Patient can view their readings, edit one and delete it. Updates cannot create conflicts across slots or dates. Other users' reading IDs cannot be read or changed. |
| Daily limit | Each patient has at most one reading per slot on a date and at most four readings on that date. A database unique constraint guarantees this under concurrent creates. |
| Date validation | Future dates rejected by server. Dates are stored as calendar dates—not UTC instants. The configured IANA timezone (Asia/Kolkata by default) determines today and report periods. |
| Daily report | Selected date only; all recorded slots are included in the list. Highest, lowest, average rounded to one decimal, and count. |
| Month-to-date | First day of selected month up to and including selected date. |
| Monthly report | Entire calendar month before the selected date's month, not rolling 30 days. |
| Empty report | Count zero and absent/null stats rather than misleading zeros. Friendly empty UI. |
| Submission deliverables | Public GitHub repository with meaningful incremental commits; README install/DB/run/test guide; .env.example; demo seed; screenshot(s) or 2–3 minute recording; assumptions and improvements. Public publishing is not performed automatically. |

The four valid slots are `morning` (fasting), `after_breakfast`, `after_lunch`, `after_dinner`. A reading belongs to precisely one patient, one date, one slot. No unit conversion is requested. Example: if a date has values 80, 95, 125, 140, highest is 140, lowest 80, count 4 and average 110.0. An omitted slot is not a missing zero reading.

**Date calculation example:** selected date 15 Oct 2026 → daily: 15 Oct; MTD: 1–15 Oct inclusive; previous month: 1–30 Sep. For January, previous month is December of the preceding year; February leap years must work. The implementation uses parameterised inclusive calendar-date range predicates (`BETWEEN`) in a single bounded report query. This preserves the requested dates without time-of-day conversion.

## 2. Project architecture

- `client/`: React + Vite + TypeScript with separate authentication, readings and reports feature modules. Components, pages, hooks, services and schemas organized by feature; shared UI components and a global Axios instance. Direct file imports (no barrel `index.ts`). Lazy route chunks and Suspense/loading states. Only use memoization for a reason, not on every component.
- `server/`: Node.js + Express + TypeScript, modular MVC. Domain modules for authentication, readings and reports; route/controller/service/persistence/validation responsibilities remain separated. Shared pool, middleware, validated config and errors outside feature modules.
- `docs/`: requirements, walkthrough and evidence of testing. Separate migrations/seed script creates real PostgreSQL data. `.env.example` never contains real secrets.

### Request lifecycle

1. React form performs immediate, user-friendly validation; converts valid measurements to integers.
2. Feature service invokes the globally configured Axios instance and attaches the in-memory access token. A cookie-based refresh flow handles expiry.
3. Express verifies origin (for cookie-changing operations), request shape and authentication; middleware enforces access requirements. The handler derives identity from verified token claims.
4. Controller invokes a service; service enforces ownership, business rules and semantic dates. Parameterized SQL limits all data access to the verified patient.
5. PostgreSQL performs the final constraints and transactional operations. SQL query parameters are not interpolated strings.
6. Server returns JSON with stable fields or a clear error. React displays returned data; never hard-codes report values or hides failed API responses. After a successful mutation, fetch the selected date's real readings and stats or invalidate the relevant cached result.

### API contract

Base path `/api`; local development uses Vite's `/api` proxy. All protected endpoints accept `Authorization: Bearer <accessToken>`. Refresh token resides in a restricted `HttpOnly` cookie, sent credentialed to the same-origin API. Error responses include `message`, with optional field errors.

| Method and path | Purpose |
|---|---|
| POST /auth/register | Register name, email, password; return user and access token |
| POST /auth/login | Authenticate; user and access token |
| POST /auth/refresh | Rotate refresh credential; user and new access token |
| POST /auth/logout | Revoke session; clear cookie; no content |
| GET /auth/me | Get authenticated user |
| GET /readings?date=YYYY-MM-DD | List only that patient's date readings |
| GET /readings?page=1&limit=20 | Patient-scoped reading history with pagination metadata |
| POST /readings | Create `{date, slot, value}` |
| PATCH /readings/:id | Edit own reading |
| DELETE /readings/:id | Delete own reading |
| GET /reports?date=YYYY-MM-DD | Daily, month-to-date, previous month summaries |
| GET /reports/range?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD | Additional custom-range summary with inclusive dates |
| GET /reports/trend?date=YYYY-MM-DD | Actual chronological readings for selected calendar month |
| GET /doctor/patients | Doctor-only assigned patients list |
| GET /doctor/patients/:patientId/reports?date=YYYY-MM-DD | Read-only assigned-patient report |

### Custom report period (additional user-requested feature)

The original assessment specifies three fixed periods; the fourth Custom range tab is an independent enhancement. It has two branded calendar pickers and an Apply range button. Both endpoints are calendar dates; start must be on or before end and neither may be in the future. The frontend validates before sending, and the backend independently validates the authenticated request using its configured timezone. The SQL aggregate uses patient ID plus inclusive BETWEEN dates; only the four statistics and the selected bounds are returned. Empty periods use null statistics and count zero. The default is the equivalent day one calendar month earlier (clamped to the last valid day) through the selected date.

### History pagination (bonus)

The dedicated Reading History section keeps the existing four-slot daily journal intact and uses the service endpoint rather than slicing an entire downloaded dataset. Requests use validated positive integer page/limit values (defaults 1/20; maximum limit 100 and page 100000). PostgreSQL selects the authenticated patient's records with stable newest-date/chronological-slot order using parameterized LIMIT/OFFSET and returns `{readings,pagination:{page,limit,total,totalPages}}` from a single statement. The date-only endpoint retains its original shape. The frontend aborts superseded requests, shows loading, error and empty states, offers page-size selection and refreshes history after creates, edits or deletes. If deletion makes a page invalid, it returns to the last available page. Selecting a date in history opens that date in the journal. Offset pagination is adequate for the assignment; very large or rapidly changing datasets could use keyset pagination.

### PostgreSQL design and concurrency

`users`: normalized unique email, name, bcrypt password hash, role, creation time. `readings`: signed-in patient foreign key, calendar-date, slot, integer glucose value, immutable identifier, audit timestamps. A check constraint bounds the integer value; a constrained slot enumeration and unique `(user_id, date, slot)` make more than four records per user-day impossible. The index serves user/date queries. Refresh sessions store hashed/token identifiers rather than raw refresh tokens. Database permissions should give the runtime app only needed CRUD rights; migration/owner account performs DDL. The pool is shared, bounded, with appropriate connection/idle timeouts and graceful shutdown.

A duplicate create race is not fixed by doing a prior SELECT alone: two requests can both see no record. The unique database index necessarily serializes that conflict. Return a stable conflict error and refresh the UI. Extra row locks are unnecessary for ordinary single-statement reading CRUD. For concurrent refresh-token rotation, use an atomic conditional UPDATE on the refresh-session hash. PostgreSQL takes the row lock while writing; exactly one overlapping rotation using the old hash succeeds. Register likewise creates the user and session in one atomic data-modifying SQL statement. Multi-statement workflows should use explicit transactions where necessary. A scoped idempotency key can be considered for retry-safe creates but should not introduce complexity when the unique constraint plus clear conflict handling is enough. Explain trade-offs honestly rather than claiming exactly-once semantics.

### Optional bonuses

- **Monthly trend:** React Recharts line connects actual readings in date and slot order, with a tooltip and expandable data table; no interpolated measurements are stored or used in report statistics. Monthly trend endpoint selects only authenticated patient rows for the selected complete calendar month.
- **Redis:** optional server-side cache, patient and report scope in hashed keys plus a durable PostgreSQL revision. The revision trigger increments transactionally after INSERT/UPDATE/DELETE, so a new request uses a new key even if a Redis invalidation command was never dispatched. Old keys are inaccessible to new lookups and TTL-expire (60 seconds by default). It also covers direct DB writes; on failure, query PostgreSQL. The doctor report bypasses cache and checks assignment live. No-store prevents browser caching. Demo local Redis is not a production clinical cache.
- **BullMQ:** daily repeatable worker, configurable timezone/hour/minute (defaults 23:45 Asia/Kolkata). SQL identifies patients with 0–3 measurements and creates persistent logs with a unique patient/date key. No duplicate rows on retry or overlap, excludes doctors, no external notifications or values in console output. Real Redis/BullMQ and actual PostgreSQL tested. 
- **Doctor:** owner-managed assignments use compound foreign keys with enforced role discriminators and SELECT-only assignment grants for the app. Existing patient CRUD remains patient-only. Separate portal reads only assigned reports.

## 3. Security decisions

- Never trust frontend-submitted user/role/ownership data. Recheck every protected operation, validate fields server-side, enforce constraints in SQL. This is a practical zero-trust approach, not a claim of certified enterprise Zero Trust architecture.
- Passwords hashed with bcrypt. Short-lived JWT access token, rotating JWT refresh tokens, revocation and restricted cookie settings; keep access in memory and do not store raw tokens or password in the database or logs. Retry failed auth refresh at most once and coordinate concurrent requests, avoiding refresh loops.
- Explicit same-origin behavior or a narrowly allowed development origin, CSRF protections for cookie-authenticated mutations, security headers, rate limits and safe errors. HTTPS is required in a real deployment; local demo omits Secure cookie only as an explicit development configuration.
- No third-party analytics or live patient data. Never log passwords, bearer/refresh tokens, sensitive glucose data, or secrets. Only dummy seed data. Real-world deployment needs clinical privacy/security review, stronger operational controls, retention policies and compliance evaluation.
- Role checks enforce patient and doctor authorization. Doctor provisioning and assignment writes are owner-only. The doctor report query checks the active assignment and both roles within the same statement as aggregation; the doctor can never edit readings or call patient-only routes. See [doctor provisioning](DOCTOR.md).

## 4. Design and accessibility

Use a purposeful, Apple-inspired visual hierarchy rather than filling every surface with translucent effects. Aim about 50% transparency on interactive glass, with high readable contrast and stable content surfaces. The provided [Liquid Rust showcase](https://al1h3n.github.io/liquid-rust-showcase/www/) and its [renderer](https://github.com/al1h3n/liquid-rust) demonstrate real optical refraction, per-channel dispersion, spring simulation, cached blur, idle render stopping and WebGPU/WASM. Apple's [materials guidance](https://developer.apple.com/design/human-interface-guidelines/materials) separates floating navigation/controls from content. Any incorporated source must keep MIT/Apache-2.0 notices. An accessible CSS fallback is appropriate when the renderer cannot run; it must not be presented as Apple's native effect or a measured visual match. Use responsive layouts, focus outlines, legible form controls, reduced-motion preference, and skeleton loading through react-loading-skeleton. Use a reusable custom, theme-aware calendar in place of browser-native date controls; future dates are disabled and keyboard interaction is supported. No invented claims of measured FPS without a benchmark.

## 5. Testing and walkthrough checklist

- Happy-path registration, login, authenticated refresh/logout, invalid credentials, expired/revoked tokens.
- Unknown/other patient IDs and tampered role claims cannot access another patient's data.
- Validate dates (including future and invalid calendar dates), blank value, fractions, 39 and 601, invalid slots. Values 40 and 600 valid.
- Duplicate slot same day blocked, also under concurrent API requests. Separate dates/patients can reuse slot. Conflicting edits blocked. Deletion and editing update summaries.
- Daily, MTD, prior calendar-month queries match expected boundary arithmetic; empty report, one reading, leap year, January rollover, average decimal rounding.
- Build frontend and backend, and run available automated tests. Prefer actual PostgreSQL integration tests to in-memory mocks. If DB runtime unavailable, clearly state what was and was not exercised.
- UI smoke test at desktop and mobile widths with real API when possible; check keyboard/focus, load/errors, no fake reports. Confirm the demo seed and setup on a clean environment.

## 6. Morning review and next steps

Read the root README then module files and test outputs. Run the demo, understand the request flow, and make your own review changes. Review and disclose the AI assistance appropriately; the employer may ask you to explain and independently modify the project. The assessment requires a GitHub repo with meaningful commits and a screenshot or video. Publishing and employer email are separate, unapproved external actions. Do not use any company source code, credentials or data for the assessment. Confirm the compensation range before investing more interview time or taking on extra bonus scope.

# Database and security

PostgreSQL is the source of truth. The API uses a bounded pg pool and parameterised SQL through feature-level models. Database constraints are used even when the frontend or API already validates the same fields.

## Schema

| Table | Purpose |
| --- | --- |
| users | Normalised email, role and bcrypt password hash |
| refresh_sessions | Hash of the active refresh token and session state |
| readings | Patient, calendar date, slot and integer glucose value |
| daily_reminder_logs | Persistent reminder record per patient and date |
| doctor_patient_assignments | Explicit link between a doctor and a patient |
| report_revisions | Version of each patient's report data for Redis invalidation |

Start with the [migration SQL](../../server/src/database/migrations). The unique reading key covers patient/date/slot; a constrained slot and integer value range prevent invalid data even if a caller bypasses the UI. The refresh session rotation performs an atomic conditional update. The report revision trigger runs in the same transaction as the reading write. PostgreSQL handles the necessary locking; no application-level lock is added to ordinary CRUD.

## Database accounts

The migration owner creates tables and manages doctor provisioning and assignments. The server uses a separate restricted application login. The latter cannot set a doctor role on registration or update the assignment table. Run grants after migrations, not before; see [roles.example.sql](../../server/src/database/migrations/roles.example.sql) and the [backend setup](../../server/README.md).

Authorisation is enforced at query level by the API. PostgreSQL native row-level security is not implemented. This distinction matters: someone with direct database credentials is not restricted by an application query filter.

## HTTP and configuration

- Zod validates inputs. JWT signatures, audience, expiry and role are checked on protected requests.
- Credential-changing requests validate origin; CORS accepts the configured client origin. Helmet, request size limits and rate limiting are configured in middleware.
- Access tokens remain in client memory, refresh cookies are HttpOnly and refresh hashes remain in the database. Do not log credentials or readings.
- Store independent random secrets in a local `.env`, never in source control. Use HTTPS and Secure cookies in production. Use an appropriate database role and network restrictions.

[Configuration](../../server/src/config/env.ts) validates settings on startup. See [middleware](../../server/src/middleware) and [authentication](../authentication/README.md).

This is a local assessment project, not a certified clinical system. Rate limits are in-memory; multi-instance operation, audit policy, consent, privacy review, backup/retention controls and immediate session revocation require additional work. Do not enter real patient details.

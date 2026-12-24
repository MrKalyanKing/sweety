# Redis report cache

The API can run without Redis. It is used only for patient report responses, not as the source of glucose readings or authentication decisions.

## Setup

Start Redis locally or from the project root with `docker compose up -d redis`.

In `server/.env`:

```dotenv
REDIS_URL=redis://127.0.0.1:6379/1
REPORT_CACHE_TTL_SECONDS=60
```

Restart the server. TTL accepts values between 10 and 300 seconds; the default is 60 seconds. Leave `REDIS_URL` unset to disable caching.

## How a request is handled

1. Look up the patient's current report revision in PostgreSQL.
2. Build a cache key using the SHA-256 digests of patient ID and report scope, together with that revision.
3. Return a matching cached response if present; otherwise calculate from PostgreSQL and write it to Redis with an expiry.
4. A reading insert, update or delete advances the revision through a PostgreSQL trigger in the same transaction. Subsequent lookups use the new revision even if Redis was unavailable at the time of the write. Old keys are left to expire.

The cache covers the fixed, custom range and trend endpoints. Different patients and date scopes use separate keys. If a Redis command fails, the API falls back to PostgreSQL. Doctor requests bypass this cache so an assignment change cannot leave a stale authorisation decision. Responses also carry no-store headers to avoid browser caching.

## Code and checks

- [Cache implementation](../../server/src/shared/cache/report-cache.ts).
- [Report service](../../server/src/modules/reports/services/report-service.ts).
- [Revision trigger](../../server/src/database/migrations/004_report_revisions.sql).
- [Live Redis smoke test](../../scripts/redis-cache-smoke.mjs), with the disposable local setup in the [test matrix](../TEST_CASES.md). See [verification notes](../VERIFICATION.md) for recorded results.

For a real clinical deployment, hashing keys is not enough to protect report contents. Redis would need network isolation, authentication, TLS, restricted access and suitable privacy/retention controls. This project uses fictional data only.

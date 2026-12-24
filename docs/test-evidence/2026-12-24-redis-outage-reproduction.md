# Redis outage and recovery check

The check on 24 December 2026 used a disposable, loopback-only PostgreSQL database and Redis 7.2.8 process. All accounts and glucose values were synthetic. The API was built from the current server code and started with `REDIS_URL` pointing to Redis on an isolated port. The terminal output is included in [the live-services log](2026-12-24-live-services.txt).

## Reproduce

Use an isolated local setup only. Do not stop an already-running Redis service or connect this demonstration to real patient data.

1. Run a separate Redis instance in its own terminal, e.g. `redis-server --bind 127.0.0.1 --port 16377 --save "" --appendonly no`. Set the API's `REDIS_URL=redis://127.0.0.1:16377/1` and start the API against a disposable PostgreSQL database with migrations and limited role grants applied.
2. Register a fictional patient. With its access token (keep it private), use `POST /api/readings` to create a morning reading of 101 for a past date, such as 12 October 2026. Call `GET /api/reports?date=2026-10-12` and check that the average is 101.
3. Stop **only the Redis process started in step 1**. Keep the API and PostgreSQL running. Use `PATCH /api/readings/:id` to change the reading to 131, then call the same report endpoint. Expected: HTTP 200 and average 131, not the old 101.
4. Restart the same disposable Redis instance. Wait for the API cache client to reconnect, then call the report endpoint twice. The average should remain 131. Inspect `redis-cli -p 16377 INFO stats` before and after the second request: `keyspace_hits` should increase.

Observed: Redis PING returned PONG before and after restart, write and report requests succeeded while Redis was stopped, and the recovered cache returned the current PostgreSQL result with a confirmed repeat cache hit. The process was stopped by its own child-process handle and restarted without persistence; a shared or production Redis instance was never touched. This checks temporary unavailability and reconnection, not Redis persistence or failover.

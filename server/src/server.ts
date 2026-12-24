import { getConfig } from './config/env.js';
import { createDatabase } from './database/db.js';
import { createApp } from './app.js';
import { createReportCache } from './shared/cache/report-cache.js';
const config = getConfig();
const db = createDatabase(config);
db.on('error', () => console.error('Idle database connection failed.'));
try {
  await db.query('SELECT 1');
} catch {
  await db.end();
  throw new Error('Database connection unavailable. Check configuration and migrations.');
}
const cache = createReportCache(db, config.REDIS_URL, config.REPORT_CACHE_TTL_SECONDS);
const server = createApp(db, config, cache).listen(config.PORT, () =>
  console.log('Sweety API listening on port ' + config.PORT)
);
let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  server.close(() => {
    cache?.close();
    void db.end().then(() => process.exit(0));
  });
};
process.once('SIGTERM', stop);
process.once('SIGINT', stop);

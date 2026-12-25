import { createHash } from 'node:crypto';
import { Redis } from 'ioredis';
import type { Database } from '../../database/db.js';

export interface ReportCache {
  getOrLoad<T>(patientId: string, scope: string, load: () => Promise<T>): Promise<T>;
  close(): void;
}
export function createReportCache(
  db: Database,
  url: string | undefined,
  ttlSeconds = 60
): ReportCache | undefined {
  if (!url) return undefined;
  const redis = new Redis(url, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 0,
    connectTimeout: 1000,
    commandTimeout: 300,
    retryStrategy: (attempt) => Math.min(2000, attempt * 200),
  });
  // Keep optional cache outages from turning into unhandled errors or PHI logs.
  redis.on('error', () => {});
  void redis.connect().catch(() => {});
  const digest = (text: string) => createHash('sha256').update(text).digest('hex');
  return {
    async getOrLoad<T>(patientId: string, scope: string, load: () => Promise<T>): Promise<T> {
      if (redis.status !== 'ready') return load();
      let key: string;
      try {
        const result = await db.query<{ revision: string }>(
          `SELECT COALESCE((SELECT revision::text FROM report_revisions WHERE user_id=$1),'0') revision`,
          [patientId]
        );
        key =
          'sweety:report:v1:' +
          digest(patientId) +
          ':' +
          result.rows[0]!.revision +
          ':' +
          digest(scope);
        const cached = await redis.get(key);
        if (cached !== null) return JSON.parse(cached) as T;
      } catch {
        return load();
      }
      const value = await load();
      // A concurrent write can only make this generation obsolete, never current.
      // Expire old generations; response caching in the browser remains disabled.
      try {
        await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      } catch {
        /* durable DB remains authoritative */
      }
      return value;
    },
    close() {
      redis.disconnect();
    },
  };
}

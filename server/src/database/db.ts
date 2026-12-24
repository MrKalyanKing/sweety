import { Pool } from 'pg';
import type { Config } from '../config/env.js';
export interface Database {
  query<T extends Record<string, unknown>>(
    sql: string,
    values?: unknown[]
  ): Promise<{ rows: T[]; rowCount: number | null }>;
}
export function createDatabase(c: Config) {
  return new Pool({
    connectionString: c.DATABASE_URL,
    max: c.DB_POOL_MAX,
    connectionTimeoutMillis: c.DB_CONNECT_TIMEOUT_MS,
    idleTimeoutMillis: c.DB_IDLE_TIMEOUT_MS,
  });
}

import 'dotenv/config';
import { z } from 'zod';
const schema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.string().min(1),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
    APP_TIME_ZONE: z.string().default('Asia/Kolkata'),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
    DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(100).default(5000),
    DB_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30000),
    REDIS_URL: z
      .string()
      .url()
      .refine((v) => /^rediss?:\/\//.test(v), 'Redis URL must use redis:// or rediss://')
      .optional(),
    REPORT_CACHE_TTL_SECONDS: z.coerce.number().int().min(10).max(300).optional(),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
  })
  .superRefine((e, c) => {
    if (e.JWT_ACCESS_SECRET === e.JWT_REFRESH_SECRET)
      c.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'Use independent secrets',
      });
    if (e.NODE_ENV === 'production' && !e.COOKIE_SECURE)
      c.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'HTTPS cookie required in production',
      });
    try {
      new Intl.DateTimeFormat('en', { timeZone: e.APP_TIME_ZONE });
    } catch {
      c.addIssue({ code: 'custom', path: ['APP_TIME_ZONE'], message: 'Invalid IANA timezone' });
    }
  });
export type Config = z.infer<typeof schema>;
export const getConfig = (env: NodeJS.ProcessEnv = process.env): Config => schema.parse(env);

import 'dotenv/config';
import { z } from 'zod';
const workerSchema = z
  .object({
    REDIS_URL: z
      .string()
      .url()
      .default('redis://127.0.0.1:6379')
      .refine(
        (s) => ['redis:', 'rediss:'].includes(new URL(s).protocol),
        'Expected redis:// or rediss:// URL'
      ),
    REMINDER_TIME_ZONE: z.string().optional(),
    APP_TIME_ZONE: z.string().default('Asia/Kolkata'),
    REMINDER_HOUR: z.coerce.number().int().min(0).max(23).default(23),
    REMINDER_MINUTE: z.coerce.number().int().min(0).max(59).default(45),
  })
  .transform((c) => ({
    redisUrl: c.REDIS_URL,
    timeZone: c.REMINDER_TIME_ZONE ?? c.APP_TIME_ZONE,
    hour: c.REMINDER_HOUR,
    minute: c.REMINDER_MINUTE,
  }))
  .superRefine((c, ctx) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: c.timeZone });
    } catch {
      ctx.addIssue({
        code: 'custom',
        message: 'Invalid reminder IANA timezone',
        path: ['REMINDER_TIME_ZONE'],
      });
    }
  });
export type ReminderConfig = z.infer<typeof workerSchema>;
export const getReminderConfig = (env: NodeJS.ProcessEnv = process.env) => workerSchema.parse(env);

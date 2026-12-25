import { Queue, Worker, type Job } from 'bullmq';
import { Redis } from 'ioredis';
import type { Database } from '../database/db.js';
import type { ReminderConfig } from './reminder-config.js';
import { runDailyReminder } from '../modules/reminders/services/reminder-service.js';

export const REMINDER_QUEUE = 'sweety-daily-reminders';
export const REMINDER_SCHEDULER = 'daily-reminder';
export const REMINDER_JOB = 'log-missing-readings';
export interface ReminderJobData {
  timeZone: string;
}
export interface ReminderJobResult {
  evaluatedDate: string;
  logged: number;
}

export async function processReminder(db: Database, job: Job<ReminderJobData, ReminderJobResult>) {
  if (job.name !== REMINDER_JOB) throw new Error('Unknown reminder job.');
  // The original job options persist across retries. timestamp + scheduled
  // delay identifies the intended delivery day even when a worker resumes late.
  const intendedTime = (job.opts.timestamp ?? job.timestamp) + (job.opts.delay ?? 0);
  return runDailyReminder(db, intendedTime, job.data.timeZone);
}

export function createReminderWorker(
  db: Database,
  config: ReminderConfig,
  queueName = REMINDER_QUEUE
) {
  const connection = new Redis(config.redisUrl, {
    maxRetriesPerRequest: null,
    connectTimeout: 5000,
  });
  const worker = new Worker<ReminderJobData, ReminderJobResult>(
    queueName,
    (job) => processReminder(db, job),
    { connection, concurrency: 1 }
  );
  return { worker, connection };
}

export function createReminderQueue(config: ReminderConfig, queueName = REMINDER_QUEUE) {
  const connection = new Redis(config.redisUrl, {
    maxRetriesPerRequest: 2,
    connectTimeout: 5000,
    enableOfflineQueue: false,
  });
  const queue = new Queue<ReminderJobData, ReminderJobResult>(queueName, { connection });
  return { queue, connection };
}

export async function scheduleDailyReminder(
  queue: Queue<ReminderJobData, ReminderJobResult>,
  config: ReminderConfig
) {
  return queue.upsertJobScheduler(
    REMINDER_SCHEDULER,
    {
      pattern: `0 ${config.minute} ${config.hour} * * *`,
      tz: config.timeZone,
    },
    {
      name: REMINDER_JOB,
      data: { timeZone: config.timeZone },
      opts: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 10_000 },
        removeOnComplete: { age: 7 * 24 * 60 * 60, count: 30 },
        removeOnFail: { age: 30 * 24 * 60 * 60, count: 30 },
      },
    }
  );
}

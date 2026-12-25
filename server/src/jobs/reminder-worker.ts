import { getConfig } from '../config/env.js';
import { createDatabase } from '../database/db.js';
import { getReminderConfig } from './reminder-config.js';
import {
  createReminderQueue,
  createReminderWorker,
  scheduleDailyReminder,
} from './reminder-queue.js';

const db = createDatabase(getConfig()),
  config = getReminderConfig();
const { queue, connection: queueConnection } = createReminderQueue(config);
const { worker, connection: workerConnection } = createReminderWorker(db, config);
let stopping = false;
async function stop(exitCode: number) {
  if (stopping) return;
  stopping = true;
  try {
    await worker.close(); // drain any running write before disconnecting
    await queue.close();
    await db.end();
  } catch {
    console.error('Reminder shutdown error.');
    exitCode = 1;
  } finally {
    workerConnection.disconnect();
    queueConnection.disconnect();
    process.exitCode = exitCode;
  }
}
process.once('SIGINT', () => void stop(0));
process.once('SIGTERM', () => void stop(0));
worker.on('completed', (_job, result) =>
  console.log('Daily reminder logs created:', result.logged, 'date:', result.evaluatedDate)
);
worker.on('failed', () =>
  console.error('Daily reminder job failed; BullMQ manages configured retries.')
);
worker.on('error', () => console.error('Reminder worker connection error.'));
queue.on('error', () => console.error('Reminder queue connection error.'));
queueConnection.on('error', () => {});
workerConnection.on('error', () => {});
db.on('error', () => console.error('Idle reminder database connection failed.'));
try {
  await db.query('SELECT 1');
  await queue.waitUntilReady();
  await scheduleDailyReminder(queue, config);
  await worker.waitUntilReady();
  console.log('Daily reminder worker ready at configured local time.');
} catch {
  console.error('Reminder worker startup failed. Check PostgreSQL and Redis configuration.');
  await stop(1);
}

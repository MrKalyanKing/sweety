// Disposable local service only. Creates fictional users, runs a unique BullMQ queue, checks actual PostgreSQL logs.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {getConfig} from '../server/dist/config/env.js';
import {createDatabase} from '../server/dist/database/db.js';
import {createReminderWorker,createReminderQueue,scheduleDailyReminder,REMINDER_JOB,REMINDER_SCHEDULER} from '../server/dist/jobs/reminder-queue.js';
const require=createRequire(new URL('../server/package.json',import.meta.url));
const {QueueEvents}=require('bullmq'),{Redis}=require('ioredis');
const cfg=getConfig(),redisUrl=process.env.REDIS_URL;
if(!redisUrl||!['localhost','127.0.0.1'].includes(new URL(redisUrl).hostname)||!['localhost','127.0.0.1'].includes(new URL(cfg.DATABASE_URL).hostname))throw new Error('Use a disposable localhost database and Redis');
const db=createDatabase(cfg),day='2026-10-11',epoch=Date.parse(day+'T17:00:00Z');
const config={redisUrl,timeZone:'Asia/Kolkata',hour:23,minute:45};
const name='sweety-live-reminder-'+randomUUID();
const {queue,connection:qc}=createReminderQueue(config,name);
const {worker,connection:wc}=createReminderWorker(db,config,name);
const ec=new Redis(redisUrl,{maxRetriesPerRequest:null}),events=new QueueEvents(name,{connection:ec});
worker.on('error',()=>{});queue.on('error',()=>{});events.on('error',()=>{});
try{
 const users=[];
 for(const count of [0,3,4]){
  const id=randomUUID();users.push(id);
  await db.query('INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4)',[id,'Reminder demo',id+'@example.test','not-login-enabled']);
  for(const slot of ['morning','after_breakfast','after_lunch','after_dinner'].slice(0,count))
   await db.query('INSERT INTO readings(id,user_id,reading_date,slot,value) VALUES($1,$2,$3,$4,100)',[randomUUID(),id,day,slot]);
 }
 await Promise.all([queue.waitUntilReady(),worker.waitUntilReady(),events.waitUntilReady()]);
 await scheduleDailyReminder(queue,config);
 assert.equal((await queue.getJobScheduler(REMINDER_SCHEDULER))?.pattern,'0 45 23 * * *');
 assert.equal((await queue.getJobScheduler(REMINDER_SCHEDULER))?.tz,'Asia/Kolkata');
 await scheduleDailyReminder(queue,config);assert.equal((await queue.getJobSchedulers()).length,1);
 await queue.removeJobScheduler(REMINDER_SCHEDULER);
 const j=await queue.add(REMINDER_JOB,{timeZone:config.timeZone},{timestamp:epoch,attempts:3});
 await j.waitUntilFinished(events,10000);
 const result=await db.query('SELECT user_id,reading_count FROM daily_reminder_logs WHERE reminder_date=$1 AND user_id=ANY($2::uuid[]) ORDER BY reading_count',[day,users]);
 assert.deepEqual(result.rows,[{user_id:users[0],reading_count:0},{user_id:users[1],reading_count:3}]);
 const replay=await queue.add(REMINDER_JOB,{timeZone:config.timeZone},{timestamp:epoch});
 assert.deepEqual(await replay.waitUntilFinished(events,10000),{evaluatedDate:day,logged:0});
 const n=await db.query("SELECT count(*)::int AS count FROM daily_reminder_logs l JOIN users u ON u.id=l.user_id WHERE u.role='doctor'");
 assert.equal(n.rows[0].count,0);
 console.log('PASS real Redis + BullMQ scheduler, worker and PostgreSQL reminder log: fewer than four only, doctors excluded, replay idempotent');
}finally{
 await worker.close();await queue.obliterate({force:true});await events.close();await queue.close();
 for(const c of [wc,qc,ec])c.disconnect();await db.end();
}

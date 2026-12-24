import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { getConfig } from '../config/env.js';
import { createDatabase } from './db.js';
import { today,reportRanges } from '../shared/utils/dates.js';
const config=getConfig();
const db=createDatabase(config);
const demoEmail='demo@example.test',demoPassword=process.env.DEMO_PASSWORD??'demo-only-12345';
if(config.NODE_ENV==='production'){await db.end();throw new Error('Demo seeding is prohibited in production.');}
try{
 const id=(await db.query('INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING id',[randomUUID(),'Demo Patient',demoEmail,await bcrypt.hash(demoPassword,12)])).rows[0]?.id ??
 (await db.query('SELECT id FROM users WHERE email=$1',[demoEmail])).rows[0]?.id;
 const date=today(config.APP_TIME_ZONE),prev=reportRanges(date).previousLast;
 for(const [d,slot,value] of [[date,'morning',98],[date,'after_breakfast',123],[date,'after_lunch',137],[prev,'after_dinner',141]]){
 await db.query('INSERT INTO readings(id,user_id,reading_date,slot,value) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,reading_date,slot) DO NOTHING',[randomUUID(),id,d,slot,value]);}
 console.log('Seeded fictional demo data for '+demoEmail);
}finally{await db.end();}

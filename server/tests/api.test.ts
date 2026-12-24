import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { Database } from '../src/database/db.js';
import type { Config } from '../src/config/env.js';
import { dateSchema,reportRanges } from '../src/shared/utils/dates.js';
import jwt from 'jsonwebtoken';

const config:Config={PORT:3000,NODE_ENV:'test',DATABASE_URL:'unused',JWT_ACCESS_SECRET:'test-access-secret-not-real-1234567',JWT_REFRESH_SECRET:'test-refresh-secret-not-real-987654',CLIENT_ORIGIN:'http://localhost:5173',APP_TIME_ZONE:'Asia/Kolkata',DB_POOL_MAX:4,DB_CONNECT_TIMEOUT_MS:5000,DB_IDLE_TIMEOUT_MS:30000,COOKIE_SECURE:false};
let engine:PGlite,app:ReturnType<typeof createApp>, token:string, tokenB:string, initialCookie:string, readingId:string;
const day='2025-01-15';
const bearer=(t:string)=>'Bearer '+t;
before(async()=>{
 engine=new PGlite();await engine.waitReady;
 await engine.exec(await readFile(new URL('../src/database/migrations/001_initial.sql',import.meta.url),'utf8'));
 const db:Database = {query:async(sql,values)=>{
 const result=await engine.query(sql,values as unknown[]|undefined);
 return {rows:result.rows as never[],rowCount:result.affectedRows??result.rows.length};
 }};
 app=createApp(db,config);
});
after(async()=>{await engine.close();});
test('date parsing and report window handle leap dates and year rollover',()=>{
 assert(dateSchema.safeParse('2024-02-29').success);assert(!dateSchema.safeParse('2025-02-29').success);
 assert.deepEqual(reportRanges(day),{first:'2025-01-01',previousFirst:'2024-12-01',previousLast:'2024-12-31'});
});
test('register; bcrypt storage; duplicate normalized email rejected; valid login',async()=>{
 const reg=await request(app).post('/api/auth/register').send({name:'A',email:'A@example.test',password:'demo-pass-1'});
 assert.equal(reg.status,201,JSON.stringify(reg.body));token=reg.body.accessToken;
 assert.equal(reg.body.user.email,'a@example.test');assert(!reg.body.refreshToken);
 initialCookie=reg.header['set-cookie']![0]!.split(';')[0]!;
 assert.match(reg.header['set-cookie']![0]!,/HttpOnly/i);
 const stored=await engine.query<{password_hash:string}>('SELECT password_hash FROM users');
 assert.match(stored.rows[0]!.password_hash,/^\$2[ab]\$/);
 assert.notEqual(stored.rows[0]!.password_hash,'demo-pass-1');
 assert.equal((await request(app).post('/api/auth/register').send({name:'x',email:'a@example.test',password:'demo-pass-2'})).status,409);
 const login=await request(app).post('/api/auth/login').send({email:'a@example.test',password:'demo-pass-1'});assert.equal(login.status,200);
 assert.equal((await request(app).post('/api/auth/login').send({email:'a@example.test',password:'wrong-pass'})).status,401);
 assert.equal((await request(app).post('/api/auth/login').send({email:'unknown@example.test',password:'wrong-pass'})).status,401);
 const b=await request(app).post('/api/auth/register').send({name:'B',email:'b@example.test',password:'demo-pass-2'});
 assert.equal(b.status,201);tokenB=b.body.accessToken;
});
test('refresh cookie rotates atomically, old token rejected and logout revokes session',async()=>{
 const [a,b]=await Promise.all([request(app).post('/api/auth/refresh').set('Cookie',initialCookie),request(app).post('/api/auth/refresh').set('Cookie',initialCookie)]);
 assert.deepEqual([a.status,b.status].sort(),[200,401]);
 const success=a.status===200?a:b;const refreshed=success.header['set-cookie']![0]!.split(';')[0]!;
 assert.notEqual(refreshed,initialCookie);
 assert.equal((await request(app).post('/api/auth/refresh').set('Cookie',refreshed).set('Origin','https://other.test')).status,403);
 assert.equal((await request(app).post('/api/auth/logout').set('Cookie',refreshed)).status,204);
 assert.equal((await request(app).post('/api/auth/refresh').set('Cookie',refreshed)).status,401);
});
test('protected API rejects missing, expired and wrong-type tokens',async()=>{
 assert.equal((await request(app).get('/api/readings').query({date:day})).status,401);
 const user=jwt.decode(token) as jwt.JwtPayload;
 const expired=jwt.sign({type:'access',role:'patient'},config.JWT_ACCESS_SECRET,{subject:user.sub,issuer:'sweety',audience:'sweety-api',expiresIn:-1});
 assert.equal((await request(app).get('/api/auth/me').set('Authorization',bearer(expired))).status,401);
 const refreshToken=initialCookie.split('=')[1]!;
 assert.equal((await request(app).get('/api/auth/me').set('Authorization',bearer(refreshToken))).status,401);
 assert.equal((await request(app).get('/api/auth/me').set('Authorization',bearer(token))).status,200);
});
test('validates reading bounds, integer, slot, date and forbidden userId',async()=>{
 for(const invalid of [{value:39},{value:601},{value:123.5},{value:'100'},{date:'2025-02-30'},{date:'2999-01-01'},{slot:'night'},{userId:'spoof'}]){
 const r=await request(app).post('/api/readings').set('Authorization',bearer(token)).send({date:day,slot:'morning',value:100,...invalid});
 assert.equal(r.status,400,JSON.stringify(invalid));assert(r.body.message);
 }
});
test('concurrent duplicate readings rejected; list and edit owned reading only',async()=>{
 const req=()=>request(app).post('/api/readings').set('Authorization',bearer(token)).send({date:day,slot:'morning',value:100});
 const [a,b]=await Promise.all([req(),req()]);assert.deepEqual([a.status,b.status].sort(),[201,409]);readingId=(a.status===201?a:b).body.id;
 const own=await request(app).get('/api/readings').query({date:day}).set('Authorization',bearer(token));assert.equal(own.body.readings.length,1);
 const foreign=await request(app).get('/api/readings').query({date:day}).set('Authorization',bearer(tokenB));assert.deepEqual(foreign.body.readings,[]);
 assert.equal((await request(app).patch('/api/readings/'+readingId).set('Authorization',bearer(tokenB)).send({value:150})).status,404);
 assert.equal((await request(app).delete('/api/readings/'+readingId).set('Authorization',bearer(tokenB))).status,404);
 const edit=await request(app).patch('/api/readings/'+readingId).set('Authorization',bearer(token)).send({value:120});assert.equal(edit.body.value,120);
});
test('reports provide precise ranges, aggregate statistics, slot order and isolation',async()=>{
 for(const [date,slot,value] of [[day,'after_breakfast',101],['2025-01-01','morning',140],['2025-01-16','morning',600],['2024-12-01','morning',40],['2024-12-31','after_dinner',80],['2024-11-30','morning',500]]){
 const r=await request(app).post('/api/readings').set('Authorization',bearer(token)).send({date,slot,value});assert.equal(r.status,201,JSON.stringify(r.body));}
 const r=await request(app).get('/api/reports').query({date:day}).set('Authorization',bearer(token));assert.equal(r.status,200,JSON.stringify(r.body));
 const {daily,monthToDate,monthly}=r.body;assert.equal(daily.count,2);assert.equal(daily.highest,120);assert.equal(daily.lowest,101);assert.equal(daily.average,110.5);assert.deepEqual(daily.readings.map((x:{slot:string})=>x.slot),['morning','after_breakfast']);
 assert.deepEqual(monthToDate,{highest:140,lowest:101,average:120.3,count:3});assert.deepEqual(monthly,{highest:80,lowest:40,average:60,count:2});
 const empty=await request(app).get('/api/reports').query({date:day}).set('Authorization',bearer(tokenB));assert.equal(empty.status,200);assert.deepEqual(empty.body.daily,{highest:null,lowest:null,average:null,count:0,readings:[]});
});
test('all four slots allowed and backend database constraint rejects a fifth duplicate',async()=>{
 for(const slot of ['after_lunch','after_dinner'])assert.equal((await request(app).post('/api/readings').set('Authorization',bearer(token)).send({date:day,slot,value:180})).status,201);
 const r=await request(app).get('/api/readings').query({date:day}).set('Authorization',bearer(token));assert.equal(r.body.readings.length,4);
 assert.equal((await request(app).post('/api/readings').set('Authorization',bearer(token)).send({date:day,slot:'after_dinner',value:60})).status,409);
 assert.equal((await request(app).delete('/api/readings/'+readingId).set('Authorization',bearer(token))).status,204);
 assert.equal((await request(app).delete('/api/readings/'+readingId).set('Authorization',bearer(token))).status,404);
});

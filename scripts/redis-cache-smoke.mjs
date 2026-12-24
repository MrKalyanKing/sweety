// Disposable localhost instances only. Creates fictitious data and checks Redis cache keys for that user only.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../server/package.json',import.meta.url));
const {Redis}=require('ioredis');
const redisURL=process.env.REDIS_URL;
if(!redisURL||!['127.0.0.1','localhost'].includes(new URL(redisURL).hostname))throw new Error('Provide a disposable localhost REDIS_URL');
const base=process.env.SMOKE_BASE_URL??'http://localhost:3000/api';
if(!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api$/.test(base))throw new Error('Use a disposable localhost API');
const redis=new Redis(redisURL,{maxRetriesPerRequest:0});
const digest=s=>createHash('sha256').update(s).digest('hex');
const request=async(path,method='GET',data,token)=>{
 const headers={Origin:'http://localhost:5173'};
 if(data)headers['Content-Type']='application/json';if(token)headers.Authorization='Bearer '+token;
 const r=await fetch(base+path,{method,headers,body:data?JSON.stringify(data):undefined});
 return {status:r.status,cacheControl:r.headers.get('cache-control'),body:r.status===204?null:await r.json()};
};
try{
 const email='cache-smoke-'+randomUUID()+'@example.test';
 const reg=await request('/auth/register','POST',{name:'Cache Demo',email,password:'demo-only-cache-pass'});assert.equal(reg.status,201);
 const t=reg.body.accessToken,id=reg.body.user.id,prefix='sweety:report:v1:'+digest(id)+':';
 const date='2026-10-10',path='/reports?date='+date,scope=digest('fixed:'+date);
 const keys=async()=>{let cursor='0',out=[];do{const [next,matching]=await redis.scan(cursor,'MATCH',prefix+'*','COUNT',100);cursor=next;out.push(...matching);}while(cursor!=='0');return out;};
 const hits=async()=>Number((await redis.info('stats')).match(/keyspace_hits:(\d+)/)[1]);
 let report=await request(path,'GET',undefined,t);assert.equal(report.status,200);assert.equal(report.body.daily.count,0);assert.equal(report.cacheControl,'no-store');
 assert.ok((await keys()).includes(prefix+'0:'+scope),'First request creates Redis entry');
 const before=await hits();report=await request(path,'GET',undefined,t);assert.equal(report.status,200);assert.ok(await hits()>before,'Repeat API call hits Redis');
 assert.ok(await redis.ttl(prefix+'0:'+scope)>0);
 console.log('PASS real Redis cache entry, expiry, repeat hit, browser no-store');
 const create=await request('/readings','POST',{date,slot:'morning',value:99},t);assert.equal(create.status,201);
 const rid=create.body.id;
 report=await request(path,'GET',undefined,t);assert.equal(report.body.daily.average,99);assert.equal(report.body.daily.count,1);
 assert.ok((await keys()).includes(prefix+'1:'+scope),'Create bumps version and caches fresh result');
 const edit=await request('/readings/'+rid,'PATCH',{value:125},t);assert.equal(edit.status,200);
 report=await request(path,'GET',undefined,t);assert.equal(report.body.daily.average,125);assert.ok((await keys()).includes(prefix+'2:'+scope));
 const del=await request('/readings/'+rid,'DELETE',undefined,t);assert.equal(del.status,204);
 report=await request(path,'GET',undefined,t);assert.equal(report.body.daily.count,0);assert.ok((await keys()).includes(prefix+'3:'+scope));
 console.log('PASS transactional cache invalidation after create, update and delete');
 const b=await request('/auth/register','POST',{name:'Another Demo',email:'cache-b-'+randomUUID()+'@example.test',password:'demo-only-cache-pass'});
 assert.equal(b.status,201);const r=await request(path,'GET',undefined,b.body.accessToken);assert.equal(r.body.daily.count,0);
 assert.ok(await redis.exists('sweety:report:v1:'+digest(b.body.user.id)+':0:'+scope));
 console.log('PASS patient-specific cache key, no cross-user reuse');
}finally{redis.disconnect();}

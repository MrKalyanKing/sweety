// Run against a disposable local instance only; creates fictional accounts and readings.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const base=process.env.SMOKE_BASE_URL??'http://localhost:3000/api';
if(!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api$/.test(base))throw new Error('Use a disposable localhost API only');
const origin=process.env.SMOKE_CLIENT_ORIGIN??'http://localhost:5173';
const request=async(path,{method='GET',data,token,cookie}={})=>{
 const headers={Origin:origin};if(data!==undefined)headers['Content-Type']='application/json';if(token)headers.Authorization=`Bearer ${token}`;if(cookie)headers.Cookie=cookie;
 const res=await fetch(base+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)});
 return {status:res.status,body:res.status===204?null:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
};
function check(name,fn){return fn().then(()=>console.log(`PASS ${name}`))}
const date='2026-10-15',prior='2026-09-30';
const a=await request('/auth/register',{method:'POST',data:{name:'Smoke Patient A',email:`smoke-a-${randomUUID()}@example.test`,password:'demo-only-pass-123'}});
const b=await request('/auth/register',{method:'POST',data:{name:'Smoke Patient B',email:`smoke-b-${randomUUID()}@example.test`,password:'demo-only-pass-123'}});
assert.equal(a.status,201);assert.equal(b.status,201);assert.ok(a.cookie);assert.ok(a.body.accessToken);
const t=a.body.accessToken,u=b.body.accessToken;
console.log('PASS real PostgreSQL registration');
const payload={date,slot:'morning',value:80};
let duplicate;
await check('concurrent duplicate creation (two HTTP requests)',async()=>{
 const rr=await Promise.all([request('/readings',{method:'POST',data:payload,token:t}),request('/readings',{method:'POST',data:payload,token:t})]);
 assert.deepEqual(rr.map(r=>r.status).sort(),[201,409]);duplicate=rr.find(r=>r.status===201).body;
});
await check('patient isolation on list, edit and delete',async()=>{
 const view=await request(`/readings?date=${date}`,{token:u});assert.deepEqual(view.body.readings,[]);
 const edit=await request(`/readings/${duplicate.id}`,{method:'PATCH',data:{value:100},token:u});assert.equal(edit.status,404);
 const del=await request(`/readings/${duplicate.id}`,{method:'DELETE',token:u});assert.equal(del.status,404);
});
await check('valid data and report period boundaries',async()=>{
 for(const [d,slot,value] of [[date,'after_breakfast',95],[date,'after_lunch',125],[date,'after_dinner',140],[prior,'morning',90],['2026-09-01','after_lunch',110],['2026-10-01','morning',70],['2026-10-16','morning',600]]){
   const r=await request('/readings',{method:'POST',data:{date:d,slot,value},token:t});assert.equal(r.status,201,JSON.stringify(r));
 }
 const r=await request(`/reports?date=${date}`,{token:t});assert.equal(r.status,200);assert.deepEqual([r.body.daily.highest,r.body.daily.lowest,r.body.daily.average,r.body.daily.count],[140,80,110,4]);assert.deepEqual([r.body.monthToDate.highest,r.body.monthToDate.lowest,r.body.monthToDate.average,r.body.monthToDate.count],[140,70,102,5]);assert.deepEqual([r.body.monthly.highest,r.body.monthly.lowest,r.body.monthly.average,r.body.monthly.count],[110,90,100,2]);assert.equal(r.body.daily.readings.length,4);
});
await check('paginated reading history and patient isolation',async()=>{
 const first=await request('/readings?page=1&limit=3',{token:t});
 const second=await request('/readings?page=2&limit=3',{token:t});
 assert.equal(first.status,200);assert.equal(second.status,200);
 assert.deepEqual(first.body.pagination,{page:1,limit:3,total:8,totalPages:3});
 assert.equal(first.body.readings.length,3);assert.equal(second.body.readings.length,3);
 assert.equal(new Set([...first.body.readings,...second.body.readings].map(r=>r.id)).size,6);
 assert.equal(first.body.readings[0].date,'2026-10-16');
 const empty=await request('/readings?page=1&limit=3',{token:u});
 assert.deepEqual(empty.body.pagination,{page:1,limit:3,total:0,totalPages:0});assert.deepEqual(empty.body.readings,[]);
 assert.equal((await request('/readings?page=0&limit=1000',{token:t})).status,400);
});
await check('monthly trend uses real chronological readings and patient isolation',async()=>{
 const x=await request('/reports/trend?date=2026-10-15',{token:t});assert.equal(x.status,200);
 assert.equal(x.body.startDate,'2026-10-01');assert.equal(x.body.endDate,'2026-10-31');
 assert.deepEqual(x.body.readings.map(r=>[r.date,r.slot,r.value]),[['2026-10-01','morning',70],[date,'morning',80],[date,'after_breakfast',95],[date,'after_lunch',125],[date,'after_dinner',140],['2026-10-16','morning',600]]);
 const y=await request('/reports/trend?date=2026-10-15',{token:u});assert.deepEqual(y.body.readings,[]);
});
await check('custom report date range and isolation',async()=>{
 const route='/reports/range?startDate=2026-09-30&endDate=2026-10-15';
 const r=await request(route,{token:t});assert.equal(r.status,200);
 assert.deepEqual(r.body.stats,{highest:140,lowest:70,average:100,count:6});
 const empty=await request(route,{token:u});assert.deepEqual(empty.body.stats,{highest:null,lowest:null,average:null,count:0});
 assert.equal((await request('/reports/range?startDate=2026-10-15&endDate=2026-09-30',{token:t})).status,400);
});
await check('validation boundaries',async()=>{for(const v of [39,601,4.5])assert.equal((await request('/readings',{method:'POST',data:{date:'2026-10-12',slot:'morning',value:v},token:t})).status,400);assert.equal((await request('/readings',{method:'POST',data:{date:'2099-10-01',slot:'morning',value:110},token:t})).status,400);});
await check('atomic refresh rotation under overlap',async()=>{const rs=await Promise.all([request('/auth/refresh',{method:'POST',cookie:a.cookie}),request('/auth/refresh',{method:'POST',cookie:a.cookie})]);assert.deepEqual(rs.map(x=>x.status).sort(),[200,401]);const newCookie=rs.find(x=>x.status===200).cookie;assert.equal((await request('/auth/logout',{method:'POST',cookie:newCookie})).status,204);assert.equal((await request('/auth/refresh',{method:'POST',cookie:newCookie})).status,401);});
console.log('All live HTTP checks passed.');

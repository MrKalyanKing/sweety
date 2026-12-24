import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { Database } from '../src/database/db.js';
import type { Config } from '../src/config/env.js';
import { dateSchema, reportRanges } from '../src/shared/utils/dates.js';
import jwt from 'jsonwebtoken';

const config: Config = {
  PORT: 3000,
  NODE_ENV: 'test',
  DATABASE_URL: 'unused',
  JWT_ACCESS_SECRET: 'test-access-secret-not-real-1234567',
  JWT_REFRESH_SECRET: 'test-refresh-secret-not-real-987654',
  CLIENT_ORIGIN: 'http://localhost:5173',
  APP_TIME_ZONE: 'Asia/Kolkata',
  DB_POOL_MAX: 4,
  DB_CONNECT_TIMEOUT_MS: 5000,
  DB_IDLE_TIMEOUT_MS: 30000,
  COOKIE_SECURE: false,
};
let engine: PGlite,
  app: ReturnType<typeof createApp>,
  token: string,
  tokenB: string,
  initialCookie: string,
  readingId: string;
const day = '2025-01-15';
const bearer = (t: string) => 'Bearer ' + t;
before(async () => {
  engine = new PGlite();
  await engine.waitReady;
  await engine.exec(
    await readFile(new URL('../src/database/migrations/001_initial.sql', import.meta.url), 'utf8')
  );
  const db: Database = {
    query: async (sql, values) => {
      const result = await engine.query(sql, values as unknown[] | undefined);
      return { rows: result.rows as never[], rowCount: result.affectedRows ?? result.rows.length };
    },
  };
  app = createApp(db, config);
});
after(async () => {
  await engine.close();
});
test('date parsing and report window handle leap dates and year rollover', () => {
  assert(dateSchema.safeParse('2024-02-29').success);
  assert(!dateSchema.safeParse('2025-02-29').success);
  assert.deepEqual(reportRanges(day), {
    first: '2025-01-01',
    previousFirst: '2024-12-01',
    previousLast: '2024-12-31',
  });
});
test('register; bcrypt storage; duplicate normalized email rejected; valid login', async () => {
  const reg = await request(app)
    .post('/api/auth/register')
    .send({ name: 'A', email: 'A@example.test', password: 'demo-pass-1' });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  token = reg.body.accessToken;
  assert.equal(reg.body.user.email, 'a@example.test');
  assert(!reg.body.refreshToken);
  initialCookie = reg.header['set-cookie']![0]!.split(';')[0]!;
  assert.match(reg.header['set-cookie']![0]!, /HttpOnly/i);
  const stored = await engine.query<{ password_hash: string }>('SELECT password_hash FROM users');
  assert.match(stored.rows[0]!.password_hash, /^\$2[ab]\$/);
  assert.notEqual(stored.rows[0]!.password_hash, 'demo-pass-1');
  assert.equal(
    (
      await request(app)
        .post('/api/auth/register')
        .send({ name: 'x', email: 'a@example.test', password: 'demo-pass-2' })
    ).status,
    409
  );
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'a@example.test', password: 'demo-pass-1' });
  assert.equal(login.status, 200);
  assert.equal(
    (
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'a@example.test', password: 'wrong-pass' })
    ).status,
    401
  );
  assert.equal(
    (
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'unknown@example.test', password: 'wrong-pass' })
    ).status,
    401
  );
  const b = await request(app)
    .post('/api/auth/register')
    .send({ name: 'B', email: 'b@example.test', password: 'demo-pass-2' });
  assert.equal(b.status, 201);
  tokenB = b.body.accessToken;
});
test('refresh cookie rotates atomically, old token rejected and logout revokes session', async () => {
  const [a, b] = await Promise.all([
    request(app).post('/api/auth/refresh').set('Cookie', initialCookie),
    request(app).post('/api/auth/refresh').set('Cookie', initialCookie),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 401]);
  const success = a.status === 200 ? a : b;
  const refreshed = success.header['set-cookie']![0]!.split(';')[0]!;
  assert.notEqual(refreshed, initialCookie);
  assert.equal(
    (
      await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', refreshed)
        .set('Origin', 'https://other.test')
    ).status,
    403
  );
  assert.equal((await request(app).post('/api/auth/logout').set('Cookie', refreshed)).status, 204);
  assert.equal((await request(app).post('/api/auth/refresh').set('Cookie', refreshed)).status, 401);
});
test('protected API rejects missing, expired and wrong-type tokens', async () => {
  assert.equal((await request(app).get('/api/readings').query({ date: day })).status, 401);
  const user = jwt.decode(token) as jwt.JwtPayload;
  const expired = jwt.sign({ type: 'access', role: 'patient' }, config.JWT_ACCESS_SECRET, {
    subject: user.sub,
    issuer: 'sweety',
    audience: 'sweety-api',
    expiresIn: -1,
  });
  assert.equal(
    (await request(app).get('/api/auth/me').set('Authorization', bearer(expired))).status,
    401
  );
  const refreshToken = initialCookie.split('=')[1]!;
  assert.equal(
    (await request(app).get('/api/auth/me').set('Authorization', bearer(refreshToken))).status,
    401
  );
  assert.equal(
    (await request(app).get('/api/auth/me').set('Authorization', bearer(token))).status,
    200
  );
});
test('validates reading bounds, integer, slot, date and forbidden userId', async () => {
  for (const invalid of [
    { value: 39 },
    { value: 601 },
    { value: 123.5 },
    { value: '100' },
    { date: '2025-02-30' },
    { date: '2999-01-01' },
    { slot: 'night' },
    { userId: 'spoof' },
  ]) {
    const r = await request(app)
      .post('/api/readings')
      .set('Authorization', bearer(token))
      .send({ date: day, slot: 'morning', value: 100, ...invalid });
    assert.equal(r.status, 400, JSON.stringify(invalid));
    assert(r.body.message);
  }
});
test('concurrent duplicate readings rejected; list and edit owned reading only', async () => {
  const req = () =>
    request(app)
      .post('/api/readings')
      .set('Authorization', bearer(token))
      .send({ date: day, slot: 'morning', value: 100 });
  const [a, b] = await Promise.all([req(), req()]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  readingId = (a.status === 201 ? a : b).body.id;
  const own = await request(app)
    .get('/api/readings')
    .query({ date: day })
    .set('Authorization', bearer(token));
  assert.equal(own.body.readings.length, 1);
  const foreign = await request(app)
    .get('/api/readings')
    .query({ date: day })
    .set('Authorization', bearer(tokenB));
  assert.deepEqual(foreign.body.readings, []);
  assert.equal(
    (
      await request(app)
        .patch('/api/readings/' + readingId)
        .set('Authorization', bearer(tokenB))
        .send({ value: 150 })
    ).status,
    404
  );
  assert.equal(
    (
      await request(app)
        .delete('/api/readings/' + readingId)
        .set('Authorization', bearer(tokenB))
    ).status,
    404
  );
  const edit = await request(app)
    .patch('/api/readings/' + readingId)
    .set('Authorization', bearer(token))
    .send({ value: 120 });
  assert.equal(edit.body.value, 120);
});
test('reports provide precise ranges, aggregate statistics, slot order and isolation', async () => {
  for (const [date, slot, value] of [
    [day, 'after_breakfast', 101],
    ['2025-01-01', 'morning', 140],
    ['2025-01-16', 'morning', 600],
    ['2024-12-01', 'morning', 40],
    ['2024-12-31', 'after_dinner', 80],
    ['2024-11-30', 'morning', 500],
  ]) {
    const r = await request(app)
      .post('/api/readings')
      .set('Authorization', bearer(token))
      .send({ date, slot, value });
    assert.equal(r.status, 201, JSON.stringify(r.body));
  }
  const r = await request(app)
    .get('/api/reports')
    .query({ date: day })
    .set('Authorization', bearer(token));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const { daily, monthToDate, monthly } = r.body;
  assert.equal(daily.count, 2);
  assert.equal(daily.highest, 120);
  assert.equal(daily.lowest, 101);
  assert.equal(daily.average, 110.5);
  assert.deepEqual(
    daily.readings.map((x: { slot: string }) => x.slot),
    ['morning', 'after_breakfast']
  );
  assert.deepEqual(monthToDate, { highest: 140, lowest: 101, average: 120.3, count: 3 });
  assert.deepEqual(monthly, { highest: 80, lowest: 40, average: 60, count: 2 });
  const empty = await request(app)
    .get('/api/reports')
    .query({ date: day })
    .set('Authorization', bearer(tokenB));
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.daily, {
    highest: null,
    lowest: null,
    average: null,
    count: 0,
    readings: [],
  });
});
test('all four slots allowed and backend database constraint rejects a fifth duplicate', async () => {
  for (const slot of ['after_lunch', 'after_dinner'])
    assert.equal(
      (
        await request(app)
          .post('/api/readings')
          .set('Authorization', bearer(token))
          .send({ date: day, slot, value: 180 })
      ).status,
      201
    );
  const r = await request(app)
    .get('/api/readings')
    .query({ date: day })
    .set('Authorization', bearer(token));
  assert.equal(r.body.readings.length, 4);
  assert.equal(
    (
      await request(app)
        .post('/api/readings')
        .set('Authorization', bearer(token))
        .send({ date: day, slot: 'after_dinner', value: 60 })
    ).status,
    409
  );
  assert.equal(
    (
      await request(app)
        .delete('/api/readings/' + readingId)
        .set('Authorization', bearer(token))
    ).status,
    204
  );
  assert.equal(
    (
      await request(app)
        .delete('/api/readings/' + readingId)
        .set('Authorization', bearer(token))
    ).status,
    404
  );
});

test('history pagination uses stable order, exact patient-only total and pages', async () => {
  const rows = [
    { date: '2025-02-02', slot: 'after_dinner', value: 100 },
    { date: '2025-02-02', slot: 'morning', value: 110 },
    { date: '2025-02-02', slot: 'after_breakfast', value: 120 },
    { date: '2025-01-15', slot: 'after_lunch', value: 130 },
    { date: '2025-01-12', slot: 'morning', value: 140 },
  ];
  for (const input of rows) {
    const added = await request(app)
      .post('/api/readings')
      .set('Authorization', bearer(tokenB))
      .send(input);
    assert.equal(added.status, 201, JSON.stringify(added.body));
  }
  const get = (query: Record<string, string | number>) =>
    request(app).get('/api/readings').set('Authorization', bearer(tokenB)).query(query);
  const first = await get({ page: 1, limit: 2 });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.deepEqual(first.body.pagination, { page: 1, limit: 2, total: 5, totalPages: 3 });
  const brief = (r: { date: string; slot: string; value: number }) => [r.date, r.slot, r.value];
  assert.deepEqual(first.body.readings.map(brief), [
    ['2025-02-02', 'morning', 110],
    ['2025-02-02', 'after_breakfast', 120],
  ]);
  const second = await get({ page: 2, limit: 2 });
  assert.deepEqual(second.body.readings.map(brief), [
    ['2025-02-02', 'after_dinner', 100],
    ['2025-01-15', 'after_lunch', 130],
  ]);
  const third = await get({ page: 3, limit: 2 });
  assert.deepEqual(third.body.readings.map(brief), [['2025-01-12', 'morning', 140]]);
  const beyond = await get({ page: 4, limit: 2 });
  assert.deepEqual(beyond.body, {
    readings: [],
    pagination: { page: 4, limit: 2, total: 5, totalPages: 3 },
  });
  const defaults = await get({});
  assert.deepEqual(defaults.body.pagination, { page: 1, limit: 20, total: 5, totalPages: 1 });
  assert.equal(defaults.body.readings.length, 5);
  const justLimit = await get({ limit: 2 });
  assert.deepEqual(justLimit.body.pagination, { page: 1, limit: 2, total: 5, totalPages: 3 });
  const justPage = await get({ page: 2 });
  assert.deepEqual(justPage.body.pagination, { page: 2, limit: 20, total: 5, totalPages: 1 });
  const daily = await get({ date: '2025-02-02' });
  assert.equal(daily.body.pagination, undefined);
  assert.equal(daily.body.readings.length, 3);
  const filtered = await get({ date: '2025-02-02', page: 2, limit: 2 });
  assert.deepEqual(filtered.body.pagination, { page: 2, limit: 2, total: 3, totalPages: 2 });
  assert.deepEqual(filtered.body.readings.map(brief), [['2025-02-02', 'after_dinner', 100]]);
  const empty = await get({ date: '2025-02-01', page: 1, limit: 20 });
  assert.deepEqual(empty.body, {
    readings: [],
    pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
  });
});
test('pagination rejects malformed, unsafe and oversized parameters; remains authenticated', async () => {
  const email = 'pagination-empty@example.test';
  const reg = await request(app)
    .post('/api/auth/register')
    .send({ name: 'C', email, password: 'demo-pass-3' });
  assert.equal(reg.status, 201);
  const t = reg.body.accessToken;
  const empty = await request(app)
    .get('/api/readings?page=1&limit=20')
    .set('Authorization', bearer(t));
  assert.deepEqual(empty.body, {
    readings: [],
    pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
  });
  for (const q of [
    'page=0',
    'page=-1',
    'page=1.5',
    'page=1e2',
    'page=100001',
    'page=9999999999999999999999999999',
    'page=abc',
    'page=',
    'page=1&page=2',
    'limit=0',
    'limit=101',
    'limit=-1',
    'limit=1.1',
    'limit=1%3BDROP%20TABLE%20readings',
    'limit=',
    'date=invalid&page=1',
    'unknown=1',
    'userId=spoof',
  ]) {
    const r = await request(app)
      .get('/api/readings?' + q)
      .set('Authorization', bearer(t));
    assert.equal(r.status, 400, q);
    assert(r.body.message, q);
  }
  const unauthorized = await request(app).get('/api/readings?page=1&limit=20');
  assert.equal(unauthorized.status, 401);
});

test('custom date range includes both endpoints, excludes other patients and handles empty results', async () => {
  const get = (token: string, startDate: string, endDate: string) =>
    request(app)
      .get('/api/reports/range')
      .query({ startDate, endDate })
      .set('Authorization', bearer(token));
  const range = await get(token, '2024-12-31', '2025-01-01');
  assert.equal(range.status, 200, JSON.stringify(range.body));
  assert.deepEqual(range.body, {
    startDate: '2024-12-31',
    endDate: '2025-01-01',
    stats: { highest: 140, lowest: 80, average: 110, count: 2 },
  });
  const single = await get(token, '2024-12-31', '2024-12-31');
  assert.deepEqual(single.body.stats, { highest: 80, lowest: 80, average: 80, count: 1 });
  const empty = await get(tokenB, '2024-12-31', '2025-01-01');
  assert.deepEqual(empty.body.stats, { highest: null, lowest: null, average: null, count: 0 });
  for (const [start, end] of [
    ['2025-01-01', '2024-12-31'],
    ['2025-02-30', '2025-03-01'],
    ['2999-01-01', '2999-01-02'],
    ['0000-01-01', '2025-01-01'],
  ]) {
    assert.equal((await get(token, start!, end!)).status, 400);
  }
  assert.equal(
    (
      await request(app)
        .get('/api/reports/range')
        .query({ startDate: '2025-01-01' })
        .set('Authorization', bearer(token))
    ).status,
    400
  );
  assert.equal(
    (await request(app).get('/api/reports/range?startDate=2025-01-01&endDate=2025-01-02')).status,
    401
  );
});

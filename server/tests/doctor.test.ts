import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { getConfig } from '../src/config/env.js';
import type { Database } from '../src/database/db.js';
const config = getConfig({
  NODE_ENV: 'test',
  DATABASE_URL: 'unused',
  JWT_ACCESS_SECRET: 'test-doctor-access-secret-1234567',
  JWT_REFRESH_SECRET: 'test-doctor-refresh-secret-987654',
  CLIENT_ORIGIN: 'http://localhost:5173',
  APP_TIME_ZONE: 'Asia/Kolkata',
});
let engine: PGlite, app: ReturnType<typeof createApp>;
const doctor = randomUUID(),
  patient = randomUUID(),
  unassigned = randomUUID();
const day = '2025-01-15',
  password = 'demo-only-password';
before(async () => {
  engine = new PGlite();
  await engine.waitReady;
  for (const file of ['001_initial.sql', '003_doctor.sql'])
    await engine.exec(
      await readFile(new URL('../src/database/migrations/' + file, import.meta.url), 'utf8')
    );
  const hash = await bcrypt.hash(password, 4);
  for (const [id, name, email, role] of [
    [doctor, 'Doctor Demo', 'doctor@example.test', 'doctor'],
    [patient, 'Patient Demo', 'assigned@example.test', 'patient'],
    [unassigned, 'Unassigned Demo', 'unassigned@example.test', 'patient'],
  ]) {
    await engine.query(
      'INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5)',
      [id, name, email, hash, role]
    );
  }
  await engine.query('INSERT INTO doctor_patient_assignments(doctor_id,patient_id) VALUES($1,$2)', [
    doctor,
    patient,
  ]);
  for (const [id, value] of [
    [patient, 100],
    [unassigned, 200],
  ]) {
    await engine.query(
      "INSERT INTO readings(id,user_id,reading_date,slot,value) VALUES($1,$2,$3,'morning',$4)",
      [randomUUID(), id, day, value]
    );
  }
  const db: Database = {
    query: async (sql, values) => {
      const r = await engine.query(sql, values);
      return { rows: r.rows as never[], rowCount: r.affectedRows ?? r.rows.length };
    },
  };
  app = createApp(db, config);
});
after(async () => {
  await engine.close();
});
test('doctor login, role guard, patient assignments and live revocation', async () => {
  const d = await request(app)
    .post('/api/auth/login')
    .send({ email: 'doctor@example.test', password });
  assert.equal(d.status, 200, JSON.stringify(d.body));
  assert.equal(d.body.user.role, 'doctor');
  const p = await request(app)
    .post('/api/auth/login')
    .send({ email: 'assigned@example.test', password });
  const bearer = 'Bearer ' + d.body.accessToken,
    patientBearer = 'Bearer ' + p.body.accessToken;
  assert.equal(
    (await request(app).get('/api/auth/me').set('Authorization', bearer)).body.user.role,
    'doctor'
  );
  const cookie = d.header['set-cookie']![0]!.split(';')[0]!;
  const refreshed = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
  assert.equal(refreshed.status, 200);
  assert.equal(refreshed.body.user.role, 'doctor');
  const list = await request(app).get('/api/doctor/patients').set('Authorization', bearer);
  assert.deepEqual(list.body.patients, [
    { id: patient, name: 'Patient Demo', email: 'assigned@example.test' },
  ]);
  const report = (id: string) =>
    request(app)
      .get('/api/doctor/patients/' + id + '/reports')
      .query({ date: day })
      .set('Authorization', bearer);
  const own = await report(patient);
  assert.equal(own.status, 200, JSON.stringify(own.body));
  assert.equal(own.body.daily.highest, 100);
  assert.equal(own.body.daily.count, 1);
  assert.equal((await report(unassigned)).status, 404);
  assert.equal((await report(randomUUID())).status, 404);
  assert.equal(
    (await request(app).get('/api/doctor/patients').set('Authorization', patientBearer)).status,
    403
  );
  assert.equal((await request(app).get('/api/readings').set('Authorization', bearer)).status, 403);
  assert.equal(
    (
      await request(app)
        .post('/api/readings')
        .set('Authorization', bearer)
        .send({ date: day, slot: 'after_lunch', value: 111 })
    ).status,
    403
  );
  assert.equal(
    (await request(app).get('/api/reports').query({ date: day }).set('Authorization', bearer))
      .status,
    403
  );
  assert.equal(
    (
      await request(app)
        .post('/api/auth/register')
        .send({ name: 'Spoof', email: 'spoof@example.test', password, role: 'doctor' })
    ).status,
    400
  );
  await assert.rejects(
    engine.query('INSERT INTO doctor_patient_assignments(doctor_id,patient_id) VALUES($1,$2)', [
      patient,
      unassigned,
    ])
  );
  await engine.query(
    'DELETE FROM doctor_patient_assignments WHERE doctor_id=$1 AND patient_id=$2',
    [doctor, patient]
  );
  assert.equal((await report(patient)).status, 404);
  assert.deepEqual(
    (await request(app).get('/api/doctor/patients').set('Authorization', bearer)).body,
    { patients: [] }
  );
});

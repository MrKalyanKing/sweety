import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { Pool } from 'pg';
import { getConfig } from '../config/env.js';
import { createDatabase } from './db.js';
import { today, reportRanges } from '../shared/utils/dates.js';
const config = getConfig();
const db = createDatabase(config);
const demoEmail = 'demo@example.test',
  demoPassword = process.env.DEMO_PASSWORD ?? 'demo-only-12345';
if (config.NODE_ENV === 'production') {
  await db.end();
  throw new Error('Demo seeding is prohibited in production.');
}
try {
  const id =
    (
      await db.query(
        'INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING id',
        [randomUUID(), 'Demo Patient', demoEmail, await bcrypt.hash(demoPassword, 12)]
      )
    ).rows[0]?.id ??
    (await db.query('SELECT id FROM users WHERE email=$1', [demoEmail])).rows[0]?.id;
  const date = today(config.APP_TIME_ZONE),
    prev = reportRanges(date).previousLast;
  const earlier: [[string, string, number], ...Array<[string, string, number]>] = [
    [prev.slice(0, 7) + '-03', 'morning', 104],
    [prev.slice(0, 7) + '-10', 'after_breakfast', 126],
    [prev.slice(0, 7) + '-18', 'after_lunch', 115],
  ];
  for (const [day, slot, value] of [
    [1, 'morning', 109],
    [5, 'after_breakfast', 139],
    [10, 'morning', 100],
    [15, 'after_lunch', 130],
  ] as const) {
    if (day < Number(date.slice(8)) - 1)
      earlier.push([date.slice(0, 7) + '-' + String(day).padStart(2, '0'), slot, value]);
  }
  for (const [d, slot, value] of [
    [date, 'morning', 98],
    [date, 'after_breakfast', 123],
    [date, 'after_lunch', 137],
    [prev, 'after_dinner', 141],
    ...earlier,
  ]) {
    await db.query(
      'INSERT INTO readings(id,user_id,reading_date,slot,value) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,reading_date,slot) DO NOTHING',
      [randomUUID(), id, d, slot, value]
    );
  }
  console.log('Seeded fictional demo data for ' + demoEmail);
  // Assignments are owner-managed; runtime app credentials cannot create them.
  const ownerUrl = process.env.MIGRATION_DATABASE_URL;
  if (!ownerUrl) {
    console.log('Doctor demo seed skipped: set MIGRATION_DATABASE_URL and rerun seed.');
  } else {
    const owner = new Pool({ connectionString: ownerUrl, max: 1 });
    try {
      const passwordHash = await bcrypt.hash(demoPassword, 12);
      for (const [name, email, role] of [
        ['Demo Doctor', 'demo-doctor@example.test', 'doctor'],
        ['Unassigned Demo Patient', 'demo-unassigned@example.test', 'patient'],
      ]) {
        await owner.query(
          'INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING',
          [randomUUID(), name, email, passwordHash, role]
        );
      }
      const doctor = (
        await owner.query("SELECT id FROM users WHERE email=$1 AND role='doctor'", [
          'demo-doctor@example.test',
        ])
      ).rows[0];
      const unassigned = (
        await owner.query("SELECT id FROM users WHERE email=$1 AND role='patient'", [
          'demo-unassigned@example.test',
        ])
      ).rows[0];
      if (!doctor || !unassigned) throw new Error('Existing demo account has unexpected role.');
      await owner.query(
        'INSERT INTO doctor_patient_assignments(doctor_id,patient_id) VALUES($1,$2) ON CONFLICT DO NOTHING',
        [doctor.id, id]
      );
      await owner.query(
        'INSERT INTO readings(id,user_id,reading_date,slot,value) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,reading_date,slot) DO NOTHING',
        [randomUUID(), unassigned.id, date, 'morning', 180]
      );
      console.log('Seeded fictional doctor and assigned demo patient.');
    } finally {
      await owner.end();
    }
  }
} finally {
  await db.end();
}

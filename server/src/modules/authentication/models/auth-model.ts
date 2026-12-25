import type { Database } from '../../../database/db.js';
import type { User, UserWithPassword } from '../entities/user.js';
export const findByEmail = async (db: Database, email: string) =>
  (
    await db.query<UserWithPassword>(
      'SELECT id,name,email,role,password_hash FROM users WHERE email=$1',
      [email]
    )
  ).rows[0];
export const findUser = async (db: Database, id: string) =>
  (await db.query<User>('SELECT id,name,email,role FROM users WHERE id=$1', [id])).rows[0];
export async function registerWithSession(
  db: Database,
  user: User,
  passwordHash: string,
  sid: string,
  hash: string,
  expires: Date
) {
  // A single statement is atomic, including both related records.
  return (
    await db.query<User>(
      `WITH new_user AS (
 INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4) RETURNING id,name,email,role
 ), session AS (
 INSERT INTO refresh_sessions(id,user_id,token_hash,expires_at) SELECT $5,id,$6,$7 FROM new_user RETURNING user_id
 ) SELECT n.* FROM new_user n JOIN session s ON n.id=s.user_id`,
      [user.id, user.name, user.email, passwordHash, sid, hash, expires]
    )
  ).rows[0]!;
}
export async function createSession(
  db: Database,
  id: string,
  userId: string,
  hash: string,
  expires: Date
) {
  await db.query(
    'INSERT INTO refresh_sessions(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,$4)',
    [id, userId, hash, expires]
  );
}
export async function rotateSession(
  db: Database,
  sid: string,
  userId: string,
  oldHash: string,
  newHash: string,
  expires: Date
) {
  // PostgreSQL locks the matched row during UPDATE, so only one concurrent request
  // containing the previous token can succeed, without a SELECT/UPDATE race.
  return (
    (
      await db.query(
        `UPDATE refresh_sessions SET token_hash=$1, expires_at=$2
 WHERE id=$3 AND user_id=$4 AND token_hash=$5 AND expires_at>now() RETURNING id`,
        [newHash, expires, sid, userId, oldHash]
      )
    ).rows.length === 1
  );
}
export async function revokeSession(db: Database, id: string, hash: string) {
  await db.query('DELETE FROM refresh_sessions WHERE id=$1 AND token_hash=$2', [id, hash]);
}

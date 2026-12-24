import 'dotenv/config';
import { Pool } from 'pg';
import { readFile } from 'node:fs/promises';
const connectionString=process.env.MIGRATION_DATABASE_URL;
if(!connectionString) throw new Error('MIGRATION_DATABASE_URL required for migrations');
const pool=new Pool({connectionString,max:1});
try {
 await pool.query(await readFile(new URL('./migrations/001_initial.sql',import.meta.url),'utf8'));
 console.log('Core schema migration complete; apply role grants separately.');
} finally { await pool.end(); }

import type { Database } from '../../../database/db.js';
import type { Reading,ReadingInput } from '../entities/reading.js';
const selection="id,to_char(reading_date,'YYYY-MM-DD') AS date,slot,value";
export const slotOrder="CASE slot WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2 WHEN 'after_lunch' THEN 3 WHEN 'after_dinner' THEN 4 END";
export const list=async(db:Database,userId:string,date:string)=>
 (await db.query<Reading>(`SELECT ${selection} FROM readings WHERE user_id=$1 AND reading_date=$2 ORDER BY ${slotOrder}`,[userId,date])).rows;
export const create=async(db:Database,id:string,userId:string,input:ReadingInput)=>
 (await db.query<Reading>(`INSERT INTO readings(id,user_id,reading_date,slot,value)
 VALUES($1,$2,$3,$4,$5) RETURNING ${selection}`,[id,userId,input.date,input.slot,input.value])).rows[0]!;
export const update=async(db:Database,id:string,userId:string,input:Partial<ReadingInput>)=>
 (await db.query<Reading>(`UPDATE readings SET reading_date=coalesce($3::date,reading_date),slot=coalesce($4,slot),value=coalesce($5::int,value),updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING ${selection}`,[id,userId,input.date??null,input.slot??null,input.value??null])).rows[0];
export const remove=async(db:Database,id:string,userId:string)=>
 (await db.query('DELETE FROM readings WHERE id=$1 AND user_id=$2 RETURNING id',[id,userId])).rows.length===1;

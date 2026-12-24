import type { Database } from '../../../database/db.js';
import { getReport } from '../models/report-model.js';
export const reportService=(db:Database)=>({get:(userId:string,date:string)=>getReport(db,userId,date)});

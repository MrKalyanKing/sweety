import type { Database } from '../../../database/db.js';
import { getReport,getRangeReport } from '../models/report-model.js';
export const reportService=(db:Database)=>({get:(userId:string,date:string)=>getReport(db,userId,date),range:(userId:string,startDate:string,endDate:string)=>getRangeReport(db,userId,startDate,endDate)});

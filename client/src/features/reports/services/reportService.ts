import {api} from '../../../lib/axios';
import type {Reports} from '../schemas/reportSchema';
export const reportService={get:(date:string,signal?:AbortSignal)=>api.get<Reports>('/reports',{params:{date},signal}).then(r=>r.data)};

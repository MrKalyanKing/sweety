import { api } from '../../../lib/axios';
import type { Reading,ReadingInput } from '../schemas/readingSchema';
export const readingService={
 list:(date:string,signal?:AbortSignal)=>api.get<{readings:Reading[]}>('/readings',{params:{date},signal}).then(r=>r.data.readings),
 create:(input:ReadingInput)=>api.post<Reading>('/readings',input).then(r=>r.data),
 update:(id:string,input:ReadingInput)=>api.patch<Reading>(`/readings/${id}`,input).then(r=>r.data),
 delete:(id:string)=>api.delete(`/readings/${id}`)
};

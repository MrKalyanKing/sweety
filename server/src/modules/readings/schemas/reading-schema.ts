import { z } from 'zod';
import { dateSchema,today } from '../../../shared/utils/dates.js';
import { slots } from '../entities/reading.js';
export const readingSchema=(timezone:string)=>z.object({
 date:dateSchema.refine(d=>d<=today(timezone),'Date cannot be in the future.'),
 slot:z.enum(slots),
 value:z.number({required_error:'Please enter a glucose value.',invalid_type_error:'Glucose value must be a number.'}).int('Value must be a whole number.').min(40,'Value must be between 40 and 600 mg/dL.').max(600,'Value must be between 40 and 600 mg/dL.')
}).strict();
export const readingQuerySchema=z.object({date:dateSchema}).strict();
export const readingIdSchema=z.object({id:z.string().uuid('Invalid reading identifier.')}).strict();

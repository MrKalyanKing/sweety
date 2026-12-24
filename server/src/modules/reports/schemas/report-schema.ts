import { z } from 'zod';
import { dateSchema } from '../../../shared/utils/dates.js';
export const reportQuerySchema=z.object({date:dateSchema}).strict();

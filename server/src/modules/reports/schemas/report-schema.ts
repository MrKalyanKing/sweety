import { z } from 'zod';
import { dateSchema, today } from '../../../shared/utils/dates.js';
export const reportQuerySchema = z.object({ date: dateSchema }).strict();

export const reportRangeSchema = (timeZone: string) =>
  z
    .object({ startDate: dateSchema, endDate: dateSchema })
    .strict()
    .superRefine(({ startDate, endDate }, ctx) => {
      if (startDate > endDate)
        ctx.addIssue({
          code: 'custom',
          path: ['endDate'],
          message: 'End date must be on or after start date.',
        });
      if (endDate > today(timeZone) || startDate > today(timeZone))
        ctx.addIssue({
          code: 'custom',
          path: ['endDate'],
          message: 'Report dates cannot be in the future.',
        });
    });

import { z } from 'zod';
import { dateSchema, today } from '../../../shared/utils/dates.js';
import { slots } from '../entities/reading.js';
export const readingSchema = (timezone: string) =>
  z
    .object({
      date: dateSchema.refine((d) => d <= today(timezone), 'Date cannot be in the future.'),
      slot: z.enum(slots),
      value: z
        .number({
          required_error: 'Please enter a glucose value.',
          invalid_type_error: 'Glucose value must be a number.',
        })
        .int('Value must be a whole number.')
        .min(40, 'Value must be between 40 and 600 mg/dL.')
        .max(600, 'Value must be between 40 and 600 mg/dL.'),
    })
    .strict();
// Coercion of arbitrary JS values (e.g. arrays, spaces, hex or exponents)
// would silently accept malformed query strings. Parse only positive integers.
const positiveQueryInteger = (name: string, max: number) =>
  z
    .string()
    .regex(/^[1-9]\d*$/, `${name} must be a positive integer.`)
    .transform(Number)
    .pipe(z.number().int().min(1).max(max, `${name} must not exceed ${max}.`));
export const readingQuerySchema = z
  .object({
    date: dateSchema.optional(),
    page: positiveQueryInteger('Page', 100000).optional(),
    limit: positiveQueryInteger('Limit', 100).optional(),
  })
  .strict();
export const readingIdSchema = z
  .object({ id: z.string().uuid('Invalid reading identifier.') })
  .strict();

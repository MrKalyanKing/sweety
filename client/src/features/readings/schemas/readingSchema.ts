import { z } from 'zod';
import { todayLocal, validDate } from '../../../shared/utils/dates';
export const slots = ['morning', 'after_breakfast', 'after_lunch', 'after_dinner'] as const;
export const slotLabels: Record<Slot, string> = {
  morning: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};
export type Slot = (typeof slots)[number];
export const dateSchema = z
  .string()
  .refine(validDate, 'Choose a valid date.')
  .refine((v) => v <= todayLocal(), 'Date cannot be in the future.');
export const readingSchema = z.object({
  date: dateSchema,
  slot: z.enum(slots),
  value: z
    .number({ invalid_type_error: 'Please enter a glucose value.' })
    .int('Value must be a whole number.')
    .min(40, 'Value must be between 40 and 600 mg/dL.')
    .max(600, 'Value must be between 40 and 600 mg/dL.'),
});
export type ReadingInput = z.infer<typeof readingSchema>;
export type Reading = { id: string } & ReadingInput;
export type ReadingPage = {
  readings: Reading[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};
export function validateReading(
  date: string,
  slot: Slot,
  value: string,
  existing: Reading[],
  editId?: string
) {
  if (!value.trim()) return { error: 'Please enter a glucose value.' } as const;
  const result = readingSchema.safeParse({ date, slot, value: Number(value) });
  if (!result.success) return { error: result.error.issues[0].message } as const;
  if (existing.some((item) => item.date === date && item.slot === slot && item.id !== editId))
    return { error: `You already have an ${slotLabels[slot]} reading for this date.` } as const;
  if (existing.filter((item) => item.date === date && item.id !== editId).length >= 4)
    return { error: 'You can add only 4 readings per day.' } as const;
  return { data: result.data } as const;
}

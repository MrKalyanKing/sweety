import { describe, it, expect } from 'vitest';
import { validateReading, type Reading } from './readingSchema';
import { todayLocal, stepDate } from '../../../shared/utils/dates';
const date = '2024-02-29';
const existing: Reading[] = [{ id: 'a', date, slot: 'morning', value: 100 }];
describe('reading contract', () => {
  it('accepts inclusive bounds', () => {
    expect(validateReading(date, 'after_lunch', '40', [])).toHaveProperty('data.value', 40);
    expect(validateReading(date, 'after_lunch', '600', [])).toHaveProperty('data.value', 600);
  });
  it('rejects missing or non-integer/out-of-range values', () => {
    for (const v of ['', ' ', '3', '601', '100.5', 'abc'])
      expect(validateReading(date, 'morning', v, [])).toHaveProperty('error');
  });
  it('rejects invalid or future dates', () => {
    expect(validateReading('2024-02-30', 'morning', '100', [])).toHaveProperty('error');
    expect(validateReading(stepDate(todayLocal(), 1), 'morning', '100', [])).toHaveProperty(
      'error'
    );
  });
  it('blocks duplicates but permits editing own slot', () => {
    expect(validateReading(date, 'morning', '100', existing)).toHaveProperty('error');
    expect(validateReading(date, 'morning', '100', existing, 'a')).toHaveProperty(
      'data.value',
      100
    );
  });
});

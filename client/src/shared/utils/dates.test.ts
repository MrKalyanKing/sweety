import { describe, it, expect } from 'vitest';
import { validDate, stepDate, reportRanges } from './dates';
describe('calendar utilities', () => {
  it('rejects rollover dates', () => {
    expect(validDate('2024-02-29')).toBe(true);
    expect(validDate('2025-02-29')).toBe(false);
  });
  it('steps across month/year boundaries', () => {
    expect(stepDate('2026-01-01', -1)).toBe('2025-12-31');
  });
  it('calculates report ranges across year boundary and leap month', () => {
    expect(reportRanges('2026-01-15')).toEqual({
      daily: '2026-01-15',
      monthStart: '2026-01-01',
      previousStart: '2025-12-01',
      previousEnd: '2025-12-31',
    });
    expect(reportRanges('2024-03-10').previousEnd).toBe('2024-02-29');
  });
});

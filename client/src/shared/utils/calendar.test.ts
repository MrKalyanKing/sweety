import { describe, expect, it } from 'vitest';
import {
  isSelectableCalendarDate,
  keyboardCalendarDate,
  monthGrid,
  shiftCalendarMonth,
} from './calendar';
describe('custom branded calendar', () => {
  it('contains six complete weeks and leap-day on February', () => {
    const grid = monthGrid('2024-02-01');
    expect(grid).toHaveLength(42);
    expect(grid).toContain('2024-02-29');
    expect(grid[0]).toBe('2024-01-28');
  });
  it('moves across year boundaries and clamps end-of-month', () => {
    expect(shiftCalendarMonth('2026-01-31', -1, '2026-12-23')).toBe('2025-12-31');
    expect(shiftCalendarMonth('2024-01-31', 1, '2026-12-23')).toBe('2024-02-29');
    expect(shiftCalendarMonth('2024-02-29', 12, '2026-12-23')).toBe('2025-02-28');
  });
  it('does not select future dates, invalid dates, or ISO year zero', () => {
    expect(isSelectableCalendarDate('2026-12-24', '2026-12-23')).toBe(false);
    expect(isSelectableCalendarDate('2025-02-29', '2026-12-23')).toBe(false);
    expect(isSelectableCalendarDate('0000-01-01', '2026-12-23')).toBe(false);
  });
  it('supports day/week arrows, Home/End, and month/year paging', () => {
    const max = '2026-12-23';
    expect(keyboardCalendarDate('2025-12-31', 'ArrowRight', false, max)).toBe('2026-01-01');
    expect(keyboardCalendarDate('2026-12-20', 'ArrowDown', false, max)).toBe('2026-12-20');
    expect(keyboardCalendarDate('2026-12-22', 'Home', false, max)).toBe('2026-12-20');
    expect(keyboardCalendarDate('2026-12-22', 'PageUp', true, max)).toBe('2025-12-22');
    expect(keyboardCalendarDate(max, 'PageDown', false, max)).toBe(max);
  });
  it('preserves valid low year values and grid placeholders', () => {
    expect(shiftCalendarMonth('0001-01-01', -1, '2026-12-23')).toBe('0001-01-01');
    expect(monthGrid('0001-01-01')[0]).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import type { Reading } from '../../readings/schemas/readingSchema';
import { toTrendPoints } from './trendPoints';
describe('monthly chart point projection', () => {
  it('sorts date + slot, leaves gaps, and preserves exactly each recorded value', () => {
    const readings: Reading[] = [
      { id: 'three', date: '2024-12-10', slot: 'after_lunch', value: 140 },
      { id: 'two', date: '2024-12-05', slot: 'after_dinner', value: 121 },
      { id: 'one', date: '2024-12-05', slot: 'morning', value: 102 },
    ];
    const points = toTrendPoints(readings);
    expect(points.map((p) => p.id)).toEqual(['one', 'two', 'three']);
    expect(points.map((p) => p.value)).toEqual([102, 121, 140]);
    expect(points[0].x).toBeLessThan(points[1].x);
    expect(points[2].x - points[1].x).toBeGreaterThan(4);
    expect(readings.map((r) => r.id)).toEqual(['three', 'two', 'one']);
    expect(toTrendPoints([])).toEqual([]);
  });
});

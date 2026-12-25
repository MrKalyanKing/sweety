import type { Reading } from '../../readings/entities/reading.js';
export interface Stats {
  highest: number | null;
  lowest: number | null;
  average: number | null;
  count: number;
}
export interface Report extends Record<string, unknown> {
  daily: Stats & { readings: Reading[] };
  monthToDate: Stats;
  monthly: Stats;
}

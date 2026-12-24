import type { Reading } from '../../readings/schemas/readingSchema';
export type Stats = {
  highest: number | null;
  lowest: number | null;
  average: number | null;
  count: number;
};
export type Reports = {
  daily: Stats & { readings: Reading[] };
  monthToDate: Stats;
  monthly: Stats;
};
export type FixedReportTab = 'daily' | 'monthToDate' | 'monthly';
export type ReportTab = FixedReportTab | 'custom';
export type ReportRange = { startDate: string; endDate: string };
export type CustomReport = ReportRange & { stats: Stats };

import type { Reading } from '../../readings/schemas/readingSchema';
export type MonthlyTrend = { startDate: string; endDate: string; readings: Reading[] };

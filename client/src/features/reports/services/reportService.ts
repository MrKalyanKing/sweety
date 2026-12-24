import { api } from '../../../lib/axios';
import type { Reports, ReportRange, CustomReport } from '../schemas/reportSchema';
import type { MonthlyTrend } from '../schemas/trendSchema';
export const reportService = {
  get: (date: string, signal?: AbortSignal) =>
    api.get<Reports>('/reports', { params: { date }, signal }).then((r) => r.data),
  trend: (date: string, signal?: AbortSignal) =>
    api.get<MonthlyTrend>('/reports/trend', { params: { date }, signal }).then((r) => r.data),
  range: (range: ReportRange, signal?: AbortSignal) =>
    api.get<CustomReport>('/reports/range', { params: range, signal }).then((r) => r.data),
};

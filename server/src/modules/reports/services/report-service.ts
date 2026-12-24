import type { Database } from '../../../database/db.js';
import type { ReportCache } from '../../../shared/cache/report-cache.js';
import { getReport, getRangeReport, getMonthTrend } from '../models/report-model.js';
export function reportService(db: Database, cache?: ReportCache) {
  const getOrLoad = <T>(userId: string, key: string, load: () => Promise<T>) =>
    cache ? cache.getOrLoad(userId, key, load) : load();
  return {
    get: (userId: string, date: string) =>
      getOrLoad(userId, 'fixed:' + date, () => getReport(db, userId, date)),
    range: (userId: string, startDate: string, endDate: string) =>
      getOrLoad(userId, 'range:' + startDate + ':' + endDate, () =>
        getRangeReport(db, userId, startDate, endDate)
      ),
    trend: (userId: string, date: string) =>
      getOrLoad(userId, 'trend:' + date.slice(0, 7), () => getMonthTrend(db, userId, date)),
  };
}

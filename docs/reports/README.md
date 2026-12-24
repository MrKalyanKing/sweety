# Reports and charts

All values come from stored readings for the authenticated patient. PostgreSQL performs the aggregates rather than downloading all the records for React to calculate. The three fixed periods are returned in one SQL statement and share the same database snapshot.

## Reporting periods

For a selected date of 15 October 2026:

| View | Inclusive dates |
| --- | --- |
| Daily | 15 October |
| Month to date | 1–15 October |
| Previous month | 1–30 September |
| Custom range | Start and end selected by the patient |

Each summary has the highest, lowest, arithmetic mean (rounded to one decimal) and count. Missing readings are excluded rather than counted as zero. With four readings of 80, 95, 125 and 140, the average is 110.0 and the count is 4. The daily response includes the readings, ordered by slot. An empty period returns null statistics, count zero and (for daily) an empty reading list. Only the custom range validates that both bounds are at or before today; the fixed and trend API queries validate calendar-date format.

## API

- `GET /api/reports?date=YYYY-MM-DD` returns `daily`, `monthToDate` and `monthly`.
- `GET /api/reports/range?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` returns `{ startDate, endDate, stats }`. Reversed and future ranges return HTTP 400.
- `GET /api/reports/trend?date=YYYY-MM-DD` returns `{ startDate, endDate, readings }` for the entire selected calendar month.

The Recharts line chart plots actual stored readings in date/slot order and provides a tooltip and expandable data table. Daily and Month to date display the selected full calendar month's trend; Previous month displays the preceding calendar month. The chart does not estimate missing readings or clock times; the custom range is a summary without a chart. Report data is not a diagnosis.

## Code to look at

- [Reports feature](../../client/src/features/reports): report tabs, chart, range form and hooks.
- [Report SQL](../../server/src/modules/reports/models/report-model.ts): bounded aggregation, inclusive ranges and trend rows.
- [Date helpers](../../server/src/shared/utils/dates.ts): month boundaries, including year changes.
- [Redis cache](../redis/README.md): optional server-side caching.

![Daily report on laptop/desktop](../screenshots/03-reports.png)

![Custom date range](../screenshots/07-custom-range.png)

![Monthly chart](../screenshots/08-monthly-chart.png)

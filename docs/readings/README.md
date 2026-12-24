# Glucose readings and history

Patients enter values manually from a glucose meter. Each record has a calendar date, a slot and a whole-number value in mg/dL. The application does not connect to a meter or provide medical advice.

There are four slots: morning fasting (`morning`), after breakfast (`after_breakfast`), after lunch (`after_lunch`) and after dinner (`after_dinner`). The range is 40–600 inclusive. Future dates are not accepted. Dates are stored as PostgreSQL DATE; today follows the configured application time zone.

## Journal and pagination

The daily journal shows all four slots. The custom calendar disables future dates; it supports month navigation, keyboard operation and a Today shortcut. It is shared with the reading editor and reports rather than using a browser-native date picker.

The reading history makes a paginated API request instead of fetching every reading and slicing the array in React. The database sorts by date descending, then slot order and ID. Count and page results are calculated within one statement. The UI refreshes after create, edit or delete and returns to the last available page if the current one becomes invalid.

| Method | Endpoint | Request/response |
| --- | --- | --- |
| GET | `/api/readings?date=2026-10-15` | `{ readings }` for the selected day |
| GET | `/api/readings?page=1&limit=20` | `{ readings, pagination: { page, limit, total, totalPages } }` |
| POST | `/api/readings` | Create using date, slot, value |
| PATCH | `/api/readings/:id` | Change at least one of date, slot or value |
| DELETE | `/api/readings/:id` | Delete a reading |

The paginated endpoint accepts a date filter as well. Defaults are page 1 and 20 records; maximum page size is 100 and maximum page number is 100000. Offset pagination is sufficient for this demo. A keyset cursor would be worth considering for a much larger history.

A duplicate patient/date/slot returns HTTP 409, including two concurrent creates. The PostgreSQL unique constraint handles the race; a check in the frontend cannot guarantee this. The patient identifier comes from the validated token, not an editable form field.

## Code to look at

- [Readings feature](../../client/src/features/readings): journal, editor, history, hooks and schemas.
- [CalendarPicker](../../client/src/shared/components/CalendarPicker.tsx): shared calendar.
- [Readings API](../../server/src/modules/readings): controller, service, SQL model and validation.
- [Initial migration](../../server/src/database/migrations/001_initial.sql): reading constraints.
- [Reading editor tests](../../client/src/features/readings/components/ReadingEditor.test.tsx): renders the real form using React Testing Library and mocks only its HTTP service boundary.

![Daily journal](../screenshots/02-journal.png)

![Branded calendar](../screenshots/05-calendar.png)

![Paginated reading history](../screenshots/06-history.png)

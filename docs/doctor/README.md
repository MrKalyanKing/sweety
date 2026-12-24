# Doctor workspace

Doctors use the same login screen as patients but are automatically sent to the `/doctor` page. They see only assigned patients and can view the daily, month-to-date and previous-month reports. There are no reading edit controls.

The backend checks that the token carries the doctor role. The doctor report query joins the current assignment and both account roles in the same statement as the report calculation. An unknown, unassigned or revoked patient returns 404. Patient-only routes remain blocked for doctors. This report bypasses Redis so permissions are checked against the current database state.

For the owner-only provisioning and assignment SQL, demo credentials and API details, see [Doctor provisioning](../DOCTOR.md). The application role only has SELECT access to assignments. Public registration does not support doctor signup.

## Code to look at

- [Doctor UI](../../client/src/features/doctor) and [role routes](../../client/src/app/routes/AppRoutes.tsx).
- [Doctor API](../../server/src/modules/doctor).
- [Assignment constraints](../../server/src/database/migrations/003_doctor.sql).

![Doctor workspace on laptop/desktop](../screenshots/doctor-desktop.png)

![Doctor workspace on mobile](../screenshots/doctor-mobile.png)

The seed data includes one assigned patient and a separate unassigned patient. See the [test matrix](../TEST_CASES.md) for isolation and revocation checks.

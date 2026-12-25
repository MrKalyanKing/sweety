# Doctor role — optional assessment feature

A doctor's account is provisioned by the system/database owner, not by public registration. Public registration creates a patient and rejects unknown request fields, including a supplied role.

See the [doctor workspace overview](doctor/README.md) for screenshots and source links.

## Demo

Run the migrations and grants before seeding. Set the development `MIGRATION_DATABASE_URL` to the owner connection (not the application connection) in the server environment, then run `npm run seed`. The fictional demo doctor is:

- Email: `demo-doctor@example.test`
- Password: `demo-only-12345` (or your local DEMO_PASSWORD override used during seed)

The seeded doctor can see only `demo@example.test`. The separate fictional `demo-unassigned@example.test` is deliberately not assigned, and has a synthetic reading to illustrate isolation. Existing demo passwords are not overwritten when re-seeding; choose a fresh database when changing demo credentials.

Sign in through the normal login. Doctors are routed to **Assigned patients**. Select a patient, select a date, and choose Daily, Month to date, or Previous month. The reports are read-only. No edits, arbitrary patient search, self-service assignment, or public doctor signup are permitted.

## System assignment (owner only)

The database enforces role combinations via compound foreign keys: only doctor IDs can be placed into `doctor_id`, and only patient IDs into `patient_id`. The application has SELECT permission on the assignment table; seed/admin provisioning is performed using owner credentials. Do not expose an owner connection to the running API. An owner may assign existing provisioned accounts using a parameterised statement:

```sql
INSERT INTO doctor_patient_assignments (doctor_id, patient_id)
VALUES ($1, $2)
ON CONFLICT DO NOTHING;
```

Revoke an assignment with a parameterised owner statement:

```sql
DELETE FROM doctor_patient_assignments
WHERE doctor_id = $1 AND patient_id = $2;
```

For a real project this belongs behind a properly authenticated administrator workflow and consent/audit policy. Do not manually change a user's role via public API; provision separate doctor accounts under system control. The demo does not require a doctor to edit patient records.

## API and authorisation

- `GET /api/doctor/patients`: assigned patient list (minimal identity fields).
- `GET /api/doctor/patients/:patientId/reports?date=YYYY-MM-DD`: daily, month-to-date and previous-month summary, same response shape as patient reports.

Both require a signed access JWT carrying the doctor role. Doctor account role is persisted and returned on login and refresh. Regular patient endpoints continue to require the patient role. The report query joins the active assignment and the current doctor/patient roles in the same database statement as the reading aggregation; revoked or missing assignments return 404 even if the same token is reused. The doctor report bypasses the patient's optional cache to prevent authorisation omissions. Authentication expiry and refresh behaviour are shared with the patient app. Access tokens are short-lived; if system administrators need immediate role revocation, add session/token invalidation infrastructure before production use.

## Tests

`server/tests/doctor.test.ts` uses isolated PostgreSQL-compatible PGlite and the real Express routes. It verifies doctor login/refresh, assigned-only reads, unassigned/unknown denial, loss of permission immediately after revoking an assignment, patient denial from doctor endpoints, doctor denial from patient write/report endpoints, public signup role-spoof rejection, and database role-combination constraints. The frontend is compiled with its own role-guarded route. Keep all example data synthetic and local.

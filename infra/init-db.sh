#!/bin/sh
set -eu
# Server-side psql variable quoting is used instead of interpolating passwords in SQL.
psql -X -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv owner_password SWEETY_OWNER_PASSWORD
\getenv app_password SWEETY_APP_PASSWORD
CREATE ROLE sweety_owner LOGIN PASSWORD :'owner_password';
CREATE ROLE sweety_app LOGIN PASSWORD :'app_password';
ALTER DATABASE sweety OWNER TO sweety_owner;
SET ROLE sweety_owner;
\i /opt/sweety/001_initial.sql
\i /opt/sweety/002_daily_reminders.sql
\i /opt/sweety/003_doctor.sql
\i /opt/sweety/004_report_revisions.sql
\i /opt/sweety/roles.sql
RESET ROLE;
SQL

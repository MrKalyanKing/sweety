-- Run as database administrator in psql, substituting secure local credentials.
-- CREATE ROLE sweety_owner LOGIN PASSWORD '...';
-- CREATE ROLE sweety_app LOGIN PASSWORD '...';
-- CREATE DATABASE sweety OWNER sweety_owner;
-- Connect to sweety as owner to execute:
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE sweety TO sweety_app;
GRANT USAGE ON SCHEMA public TO sweety_app;
-- Apply after migrations; application user is not the migration/table owner.
GRANT SELECT ON users TO sweety_app;
-- Remove any earlier broad insert grant; app registration must use the patient default.
REVOKE INSERT ON users FROM sweety_app;
GRANT INSERT(id,name,email,password_hash) ON users TO sweety_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON refresh_sessions, readings TO sweety_app;
GRANT SELECT, INSERT ON daily_reminder_logs TO sweety_app;
GRANT SELECT ON doctor_patient_assignments TO sweety_app;
GRANT SELECT, INSERT, UPDATE ON report_revisions TO sweety_app;

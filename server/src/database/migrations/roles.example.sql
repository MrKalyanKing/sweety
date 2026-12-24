-- Run as database administrator in psql, substituting secure local credentials.
-- CREATE ROLE sweety_owner LOGIN PASSWORD '...';
-- CREATE ROLE sweety_app LOGIN PASSWORD '...';
-- CREATE DATABASE sweety OWNER sweety_owner;
-- Connect to sweety as owner to execute:
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE sweety TO sweety_app;
GRANT USAGE ON SCHEMA public TO sweety_app;
-- Apply after migrations; application user is not the migration/table owner.
GRANT SELECT, INSERT ON users TO sweety_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON refresh_sessions, readings TO sweety_app;

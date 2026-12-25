BEGIN;
-- Durable version is changed in the SAME transaction as reading mutations.
-- Redis availability cannot make a stale prior version current.
CREATE TABLE IF NOT EXISTS report_revisions (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 revision bigint NOT NULL DEFAULT 0 CHECK(revision >= 0)
);
CREATE OR REPLACE FUNCTION bump_reading_report_revision() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP = 'DELETE' THEN
  -- On cascading user deletion, avoid inserting a revision for a removed user.
  INSERT INTO report_revisions(user_id,revision)
   SELECT OLD.user_id,1 FROM users WHERE id=OLD.user_id
   ON CONFLICT(user_id) DO UPDATE SET revision=report_revisions.revision+1;
  RETURN OLD;
 END IF;
 INSERT INTO report_revisions(user_id,revision) VALUES(NEW.user_id,1)
  ON CONFLICT(user_id) DO UPDATE SET revision=report_revisions.revision+1;
 IF TG_OP='UPDATE' AND OLD.user_id<>NEW.user_id THEN
  INSERT INTO report_revisions(user_id,revision) VALUES(OLD.user_id,1)
   ON CONFLICT(user_id) DO UPDATE SET revision=report_revisions.revision+1;
 END IF;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS readings_report_revision ON readings;
CREATE TRIGGER readings_report_revision
AFTER INSERT OR UPDATE OR DELETE ON readings
FOR EACH ROW EXECUTE FUNCTION bump_reading_report_revision();
COMMIT;

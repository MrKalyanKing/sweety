BEGIN;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK(role IN ('patient','doctor'));
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='users_id_role_unique' AND conrelid='users'::regclass) THEN
   ALTER TABLE users ADD CONSTRAINT users_id_role_unique UNIQUE(id,role);
 END IF;
END $$;
-- The discriminator columns and compound foreign keys make invalid role assignments impossible.
CREATE TABLE IF NOT EXISTS doctor_patient_assignments (
 doctor_id uuid NOT NULL,
 patient_id uuid NOT NULL,
 doctor_role text NOT NULL DEFAULT 'doctor' CHECK(doctor_role='doctor'),
 patient_role text NOT NULL DEFAULT 'patient' CHECK(patient_role='patient'),
 assigned_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (doctor_id,patient_id),
 CHECK(doctor_id<>patient_id),
 FOREIGN KEY(doctor_id,doctor_role) REFERENCES users(id,role) ON DELETE CASCADE,
 FOREIGN KEY(patient_id,patient_role) REFERENCES users(id,role) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS doctor_assignments_patient_idx ON doctor_patient_assignments(patient_id);
COMMIT;

-- Rollback Migration 000015

DROP INDEX IF EXISTS idx_practitioner_certificates_nip;
DROP TABLE IF EXISTS practitioner_certificates;

DROP INDEX IF EXISTS idx_users_practitioner_roles;
ALTER TABLE users
    DROP COLUMN IF EXISTS is_practitioner_available,
    DROP COLUMN IF EXISTS is_consultant,
    DROP COLUMN IF EXISTS is_mentor,
    DROP COLUMN IF EXISTS is_coach;

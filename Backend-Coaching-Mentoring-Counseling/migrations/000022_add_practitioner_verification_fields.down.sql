ALTER TABLE sessions
    DROP COLUMN IF EXISTS practitioner_decided_by,
    DROP COLUMN IF EXISTS practitioner_decided_at,
    DROP COLUMN IF EXISTS practitioner_note,
    DROP COLUMN IF EXISTS practitioner_decision;

DROP INDEX IF EXISTS idx_session_peserta_single_moderator;

ALTER TABLE session_peserta
DROP COLUMN IF EXISTS is_moderator;

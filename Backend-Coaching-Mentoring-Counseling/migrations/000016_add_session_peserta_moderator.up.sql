ALTER TABLE session_peserta
ADD COLUMN IF NOT EXISTS is_moderator BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_session_peserta_single_moderator
ON session_peserta (session_id)
WHERE is_moderator = TRUE;

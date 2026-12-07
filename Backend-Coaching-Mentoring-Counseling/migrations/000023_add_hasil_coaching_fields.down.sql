ALTER TABLE session_peserta
    DROP COLUMN IF EXISTS hasil_submitted_at,
    DROP COLUMN IF EXISTS hasil_dampak_kinerja,
    DROP COLUMN IF EXISTS hasil_tindak_lanjut,
    DROP COLUMN IF EXISTS hasil_coaching;

ALTER TABLE sessions
    DROP COLUMN IF EXISTS hasil_submitted_nip,
    DROP COLUMN IF EXISTS hasil_submitted_by,
    DROP COLUMN IF EXISTS hasil_submitted_at,
    DROP COLUMN IF EXISTS hasil_dampak_kinerja,
    DROP COLUMN IF EXISTS hasil_tindak_lanjut,
    DROP COLUMN IF EXISTS hasil_coaching;

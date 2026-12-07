CREATE TABLE IF NOT EXISTS session_certificates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    session_peserta_id UUID,
    peserta_nip VARCHAR(50) NOT NULL,
    peserta_nama VARCHAR(255) NOT NULL,
    peserta_jabatan VARCHAR(255) NOT NULL DEFAULT '',
    peserta_unit_kerja VARCHAR(255) NOT NULL DEFAULT '',
    certificate_code VARCHAR(80) NOT NULL UNIQUE,
    certificate_number VARCHAR(120) NOT NULL UNIQUE,
    verification_hash VARCHAR(64) NOT NULL,
    session_type VARCHAR(50) NOT NULL,
    session_title VARCHAR(255) NOT NULL,
    practitioner_name VARCHAR(255) NOT NULL DEFAULT '',
    practitioner_nip VARCHAR(50) NOT NULL DEFAULT '',
    verifikator_name VARCHAR(255) NOT NULL DEFAULT '',
    verifikator_nip VARCHAR(50) NOT NULL DEFAULT '',
    jp_earned INT NOT NULL DEFAULT 2,
    issued_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(30) NOT NULL DEFAULT 'VALID',
    scan_count INT NOT NULL DEFAULT 0,
    last_scanned_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_session_certificates_session_peserta UNIQUE (session_id, peserta_nip)
);

CREATE INDEX IF NOT EXISTS idx_session_certificates_peserta_nip
    ON session_certificates (peserta_nip);
CREATE INDEX IF NOT EXISTS idx_session_certificates_code
    ON session_certificates (certificate_code);
CREATE INDEX IF NOT EXISTS idx_session_certificates_session_id
    ON session_certificates (session_id);

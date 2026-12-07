-- Migration 000022: Add practitioner verification fields (accept/decline with note before session starts)
ALTER TABLE sessions
    ADD COLUMN IF NOT EXISTS practitioner_decision VARCHAR(30) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS practitioner_note TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS practitioner_decided_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS practitioner_decided_by VARCHAR(255) NOT NULL DEFAULT '';

ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS message_type VARCHAR(20) NOT NULL DEFAULT 'text';
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS attachment_url TEXT NOT NULL DEFAULT '';
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS attachment_name VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS attachment_mime VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS attachment_size BIGINT NOT NULL DEFAULT 0;
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS poll_question TEXT NOT NULL DEFAULT '';
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS poll_options TEXT NOT NULL DEFAULT '';
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS poll_allow_multiple BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS pinned_by_name VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(255) NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS session_chat_poll_votes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    message_id UUID NOT NULL REFERENCES session_chat_messages(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    option_id VARCHAR(64) NOT NULL,
    voter_id UUID NOT NULL,
    voter_nip VARCHAR(50) NOT NULL DEFAULT '',
    voter_name VARCHAR(255) NOT NULL,
    voter_role VARCHAR(80) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_session_chat_poll_vote UNIQUE (message_id, option_id, voter_id)
);

CREATE INDEX IF NOT EXISTS idx_session_chat_poll_votes_message
    ON session_chat_poll_votes (message_id);

CREATE TABLE IF NOT EXISTS session_chat_stars (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    message_id UUID NOT NULL REFERENCES session_chat_messages(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_session_chat_star UNIQUE (message_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_session_chat_stars_message
    ON session_chat_stars (message_id);
CREATE INDEX IF NOT EXISTS idx_session_chat_stars_user
    ON session_chat_stars (session_id, user_id);

-- Migration: Create user_notifications table for persistent + real-time WebSocket notifications
CREATE TABLE IF NOT EXISTS user_notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recipient_user_id UUID,
    recipient_nip VARCHAR(50) NOT NULL DEFAULT '',
    session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
    session_title VARCHAR(255) NOT NULL DEFAULT '',
    category VARCHAR(50) NOT NULL,
    action VARCHAR(80) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    actor_user_id UUID,
    actor_nip VARCHAR(50) NOT NULL DEFAULT '',
    actor_name VARCHAR(255) NOT NULL DEFAULT '',
    actor_role VARCHAR(80) NOT NULL DEFAULT '',
    link_url VARCHAR(512) NOT NULL DEFAULT '',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_recipient_user_created
    ON user_notifications (recipient_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_recipient_nip_created
    ON user_notifications (LOWER(TRIM(recipient_nip)), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_is_read
    ON user_notifications (is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_session_id
    ON user_notifications (session_id);

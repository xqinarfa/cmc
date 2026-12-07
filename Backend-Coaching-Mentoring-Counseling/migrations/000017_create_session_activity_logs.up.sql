CREATE TABLE IF NOT EXISTS session_activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,
    action VARCHAR(80) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    actor_user_id UUID,
    actor_nip VARCHAR(50),
    actor_name VARCHAR(255),
    actor_role VARCHAR(80),
    target_type VARCHAR(50),
    target_id VARCHAR(100),
    target_label VARCHAR(255),
    metadata TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_session_activity_logs_session_created
ON session_activity_logs (session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_session_activity_logs_session_category
ON session_activity_logs (session_id, category);

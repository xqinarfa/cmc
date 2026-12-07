CREATE TABLE IF NOT EXISTS session_chat_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL,
    sender_nip VARCHAR(50) NOT NULL DEFAULT '',
    sender_name VARCHAR(255) NOT NULL,
    sender_role VARCHAR(80) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_session_chat_messages_session_created
    ON session_chat_messages (session_id, created_at ASC);

CREATE TABLE IF NOT EXISTS session_chat_reads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    message_id UUID NOT NULL REFERENCES session_chat_messages(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    reader_id UUID NOT NULL,
    reader_nip VARCHAR(50) NOT NULL DEFAULT '',
    reader_name VARCHAR(255) NOT NULL,
    reader_role VARCHAR(80) NOT NULL,
    read_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_session_chat_reads_msg_reader UNIQUE (message_id, reader_id)
);

CREATE INDEX IF NOT EXISTS idx_session_chat_reads_session_reader
    ON session_chat_reads (session_id, reader_id);
CREATE INDEX IF NOT EXISTS idx_session_chat_reads_message
    ON session_chat_reads (message_id);

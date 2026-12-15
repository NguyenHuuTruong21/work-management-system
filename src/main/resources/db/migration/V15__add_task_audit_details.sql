ALTER TABLE task_history
    ADD COLUMN IF NOT EXISTS previous_status VARCHAR(30),
    ADD COLUMN IF NOT EXISTS next_status VARCHAR(30),
    ADD COLUMN IF NOT EXISTS previous_step VARCHAR(120),
    ADD COLUMN IF NOT EXISTS next_step VARCHAR(120);

CREATE TABLE IF NOT EXISTS task_history_attachments (
    history_id BIGINT NOT NULL REFERENCES task_history(id) ON DELETE CASCADE,
    attachment_id BIGINT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_url VARCHAR(500) NOT NULL,
    file_size BIGINT,
    mime_type VARCHAR(100),
    uploaded_by_name VARCHAR(100),
    uploaded_at TIMESTAMP,
    PRIMARY KEY (history_id, attachment_id)
);

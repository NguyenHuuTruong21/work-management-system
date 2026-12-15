ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS handover_note TEXT,
    ADD COLUMN IF NOT EXISTS handover_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS handed_over_by BIGINT REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS handover_recipient_id BIGINT REFERENCES users(id);
-- Handover is an event; output files remain attachments linked by task history.

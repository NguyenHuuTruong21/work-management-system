ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS assignment_response_status VARCHAR(20),
    ADD COLUMN IF NOT EXISTS assignment_response_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS assignment_decline_reason TEXT;

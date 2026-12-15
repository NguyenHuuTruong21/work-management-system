ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS reviewer_assignment_response_status VARCHAR(20),
    ADD COLUMN IF NOT EXISTS reviewer_assignment_response_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS reviewer_assignment_decline_reason TEXT,
    ADD COLUMN IF NOT EXISTS reviewer_assignment_decline_category VARCHAR(40);

UPDATE tasks
SET reviewer_assignment_response_status = 'PENDING'
WHERE assigned_reviewer_id IS NOT NULL
  AND reviewer_assignment_response_status IS NULL
  AND status NOT IN ('DONE', 'RESOLVED', 'CLOSED', 'REJECTED', 'CANCELLED');

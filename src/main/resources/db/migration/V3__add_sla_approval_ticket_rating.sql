-- SLA and approval metadata for tasks.
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS sla_hours INTEGER;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS sla_deadline TIMESTAMP;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS sla_status VARCHAR(20);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS escalated BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS approved_by BIGINT REFERENCES users(id);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS approval_note TEXT;

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_sla_status_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_sla_status_check
    CHECK (sla_status IS NULL OR sla_status IN ('ON_TIME', 'WARNING', 'OVERDUE'));

CREATE INDEX IF NOT EXISTS idx_tasks_sla ON tasks(sla_status);
CREATE INDEX IF NOT EXISTS idx_tasks_sla_deadline ON tasks(sla_deadline);

CREATE TABLE IF NOT EXISTS ticket_ratings (
    id BIGSERIAL PRIMARY KEY,
    task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    feedback TEXT,
    rated_by BIGINT NOT NULL REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ratings_task ON ticket_ratings(task_id);

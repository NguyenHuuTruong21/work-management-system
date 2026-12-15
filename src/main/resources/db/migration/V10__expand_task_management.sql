ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS actual_started_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS actual_ended_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS deliverable TEXT,
    ADD COLUMN IF NOT EXISTS delay_reason TEXT;

ALTER TABLE tasks
    ALTER COLUMN actual_hours TYPE NUMERIC(7, 2);

CREATE TABLE IF NOT EXISTS task_dependencies (
    task_id BIGINT NOT NULL REFERENCES tasks(id),
    depends_on_task_id BIGINT NOT NULL REFERENCES tasks(id),
    PRIMARY KEY (task_id, depends_on_task_id),
    CHECK (task_id <> depends_on_task_id)
);

CREATE TABLE IF NOT EXISTS task_collaborators (
    task_id BIGINT NOT NULL REFERENCES tasks(id),
    user_id BIGINT NOT NULL REFERENCES users(id),
    PRIMARY KEY (task_id, user_id)
);

CREATE TABLE IF NOT EXISTS task_history (
    id BIGSERIAL PRIMARY KEY,
    task_id BIGINT NOT NULL REFERENCES tasks(id),
    actor_id BIGINT REFERENCES users(id),
    action VARCHAR(50) NOT NULL,
    details TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_task_history_task_created
    ON task_history (task_id, created_at DESC);

CREATE TABLE IF NOT EXISTS task_deadline_extensions (
    id BIGSERIAL PRIMARY KEY,
    task_id BIGINT NOT NULL REFERENCES tasks(id),
    requested_by_id BIGINT NOT NULL REFERENCES users(id),
    decided_by_id BIGINT REFERENCES users(id),
    previous_due_date TIMESTAMP,
    proposed_due_date TIMESTAMP NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    decision_note TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    decided_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_task_deadline_extensions_task_created
    ON task_deadline_extensions (task_id, created_at DESC);

ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS actual_started_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS actual_ended_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS deliverable TEXT,
    ADD COLUMN IF NOT EXISTS delay_reason TEXT,
    ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS actual_hours NUMERIC(7, 2);

UPDATE tasks SET actual_hours = 0 WHERE actual_hours IS NULL;
ALTER TABLE tasks
    ALTER COLUMN actual_hours SET DEFAULT 0,
    ALTER COLUMN actual_hours SET NOT NULL;

ALTER TABLE tasks
    ALTER COLUMN estimated_hours TYPE NUMERIC(5, 2)
    USING estimated_hours::NUMERIC(5, 2);

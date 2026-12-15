ALTER TABLE tasks
    ALTER COLUMN actual_started_at DROP NOT NULL,
    ALTER COLUMN actual_ended_at DROP NOT NULL;

UPDATE tasks SET actual_hours = 0 WHERE actual_hours IS NULL;
ALTER TABLE tasks
    ALTER COLUMN actual_hours SET DEFAULT 0,
    ALTER COLUMN actual_hours SET NOT NULL;

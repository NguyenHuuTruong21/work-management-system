UPDATE tasks SET progress = 0 WHERE progress IS NULL;
ALTER TABLE tasks
    ALTER COLUMN progress SET DEFAULT 0,
    ALTER COLUMN progress SET NOT NULL;

UPDATE tasks SET actual_hours = 0 WHERE actual_hours IS NULL;
ALTER TABLE tasks
    ALTER COLUMN actual_hours SET DEFAULT 0,
    ALTER COLUMN actual_hours SET NOT NULL;

ALTER TABLE tasks
    ALTER COLUMN archived SET DEFAULT FALSE,
    ALTER COLUMN archived SET NOT NULL,
    ALTER COLUMN escalated SET DEFAULT FALSE,
    ALTER COLUMN escalated SET NOT NULL,
    ALTER COLUMN requires_approval SET DEFAULT FALSE,
    ALTER COLUMN requires_approval SET NOT NULL,
    ALTER COLUMN actual_started_at DROP NOT NULL,
    ALTER COLUMN actual_ended_at DROP NOT NULL;

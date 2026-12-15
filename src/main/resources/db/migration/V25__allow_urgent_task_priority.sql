ALTER TABLE tasks
    DROP CONSTRAINT IF EXISTS tasks_priority_check;

UPDATE tasks
SET priority = 'URGENT'
WHERE priority = 'CRITICAL';

ALTER TABLE tasks
    ADD CONSTRAINT tasks_priority_check
    CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT'));

ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS support_impact_level VARCHAR(20),
    ADD COLUMN IF NOT EXISTS affected_scope VARCHAR(20);

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_support_impact_level_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_support_impact_level_check
    CHECK (support_impact_level IS NULL OR support_impact_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'));

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_affected_scope_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_affected_scope_check
    CHECK (affected_scope IS NULL OR affected_scope IN ('INDIVIDUAL', 'GROUP', 'UNIT', 'SYSTEM_WIDE'));

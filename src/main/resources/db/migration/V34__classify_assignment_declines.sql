ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS assignment_decline_category VARCHAR(40);

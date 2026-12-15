ALTER TABLE IF EXISTS task_workflow_step_runs
    ALTER COLUMN started_at DROP NOT NULL;

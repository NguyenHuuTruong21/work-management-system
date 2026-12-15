UPDATE tasks SET task_type = 'NORMAL' WHERE task_type IS NULL;
UPDATE tasks SET status = 'TODO' WHERE status IS NULL;
UPDATE tasks SET priority = 'MEDIUM' WHERE priority IS NULL;
UPDATE tasks SET progress = 0 WHERE progress IS NULL;
UPDATE tasks SET actual_hours = 0 WHERE actual_hours IS NULL;
UPDATE tasks SET archived = FALSE WHERE archived IS NULL;
UPDATE tasks SET escalated = FALSE WHERE escalated IS NULL;
UPDATE tasks SET requires_approval = FALSE WHERE requires_approval IS NULL;
UPDATE tasks SET created_at = COALESCE(created_at, CURRENT_TIMESTAMP);
UPDATE tasks SET updated_at = COALESCE(updated_at, CURRENT_TIMESTAMP);

ALTER TABLE tasks
    ALTER COLUMN task_type SET DEFAULT 'NORMAL',
    ALTER COLUMN task_type SET NOT NULL,
    ALTER COLUMN status SET DEFAULT 'TODO',
    ALTER COLUMN status SET NOT NULL,
    ALTER COLUMN priority SET DEFAULT 'MEDIUM',
    ALTER COLUMN priority SET NOT NULL,
    ALTER COLUMN progress SET DEFAULT 0,
    ALTER COLUMN progress SET NOT NULL,
    ALTER COLUMN actual_hours SET DEFAULT 0,
    ALTER COLUMN actual_hours SET NOT NULL,
    ALTER COLUMN archived SET DEFAULT FALSE,
    ALTER COLUMN archived SET NOT NULL,
    ALTER COLUMN escalated SET DEFAULT FALSE,
    ALTER COLUMN escalated SET NOT NULL,
    ALTER COLUMN requires_approval SET DEFAULT FALSE,
    ALTER COLUMN requires_approval SET NOT NULL,
    ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP,
    ALTER COLUMN created_at SET NOT NULL,
    ALTER COLUMN updated_at SET DEFAULT CURRENT_TIMESTAMP,
    ALTER COLUMN updated_at SET NOT NULL;

ALTER TABLE tasks
    ALTER COLUMN assignee_id DROP NOT NULL,
    ALTER COLUMN category_id DROP NOT NULL,
    ALTER COLUMN parent_task_id DROP NOT NULL,
    ALTER COLUMN start_date DROP NOT NULL,
    ALTER COLUMN due_date DROP NOT NULL,
    ALTER COLUMN completed_at DROP NOT NULL,
    ALTER COLUMN actual_started_at DROP NOT NULL,
    ALTER COLUMN actual_ended_at DROP NOT NULL,
    ALTER COLUMN estimated_hours DROP NOT NULL,
    ALTER COLUMN deliverable DROP NOT NULL,
    ALTER COLUMN delay_reason DROP NOT NULL,
    ALTER COLUMN sla_hours DROP NOT NULL,
    ALTER COLUMN sla_deadline DROP NOT NULL,
    ALTER COLUMN sla_status DROP NOT NULL,
    ALTER COLUMN approved_at DROP NOT NULL,
    ALTER COLUMN approval_note DROP NOT NULL,
    ALTER COLUMN reviewed_at DROP NOT NULL,
    ALTER COLUMN review_note DROP NOT NULL,
    ALTER COLUMN assignment_response_status DROP NOT NULL,
    ALTER COLUMN assignment_response_at DROP NOT NULL,
    ALTER COLUMN assignment_decline_reason DROP NOT NULL,
    ALTER COLUMN status_before_hold DROP NOT NULL,
    ALTER COLUMN approved_by DROP NOT NULL,
    ALTER COLUMN reviewed_by DROP NOT NULL,
    ALTER COLUMN assigned_reviewer_id DROP NOT NULL;

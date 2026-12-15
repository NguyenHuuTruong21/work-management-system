-- Approval Workflow was an independent configuration/run module. Task history
-- already stores workflow actions, so only the obsolete snapshots/configuration
-- tables are removed.
DROP TABLE IF EXISTS task_workflow_step_runs;
DROP TABLE IF EXISTS task_workflow_runs;
DROP TABLE IF EXISTS approval_workflow_steps;
DROP TABLE IF EXISTS approval_workflows;

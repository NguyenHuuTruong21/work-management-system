CREATE TABLE IF NOT EXISTS task_issues (
    id BIGSERIAL PRIMARY KEY,
    task_id BIGINT NOT NULL REFERENCES tasks(id),
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    reported_by_id BIGINT NOT NULL REFERENCES users(id),
    assigned_to_id BIGINT REFERENCES users(id),
    discovered_at TIMESTAMP NOT NULL,
    impact_level VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    root_cause TEXT,
    related_process VARCHAR(300),
    related_information TEXT,
    progress_impact TEXT,
    result_impact TEXT,
    corrective_action TEXT,
    resolved_at TIMESTAMP,
    resolution_result TEXT,
    evidence_url VARCHAR(1000),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_task_issues_task ON task_issues(task_id);
CREATE INDEX IF NOT EXISTS idx_task_issues_status ON task_issues(status);
CREATE INDEX IF NOT EXISTS idx_task_issues_discovered_at ON task_issues(discovered_at);

CREATE TABLE IF NOT EXISTS task_lessons_learned (
    id BIGSERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL UNIQUE REFERENCES task_issues(id) ON DELETE CASCADE,
    lesson TEXT NOT NULL,
    prevention_measure TEXT,
    process_improvement TEXT,
    applicable_scope TEXT,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

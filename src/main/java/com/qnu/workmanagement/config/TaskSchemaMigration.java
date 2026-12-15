package com.qnu.workmanagement.config;

import javax.sql.DataSource;

import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class TaskSchemaMigration implements SmartInitializingSingleton {
    private final DataSource dataSource;

    @Override
    public void afterSingletonsInstantiated() {
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V19__allow_unstarted_workflow_steps.sql"),
                new ClassPathResource("db/migration/V20__ensure_task_execution_defaults.sql"),
                new ClassPathResource("db/migration/V21__allow_unset_task_execution_dates.sql"),
                new ClassPathResource("db/migration/V22__normalize_task_not_null_defaults.sql"),
                new ClassPathResource("db/migration/V23__normalize_task_columns.sql"),
                new ClassPathResource("db/migration/V24__allow_unset_estimated_task_hours.sql"),
                new ClassPathResource("db/migration/V25__allow_urgent_task_priority.sql"),
                new ClassPathResource("db/migration/V26__remove_legacy_task_work_chain_constraint.sql"),
                new ClassPathResource("db/migration/V27__sync_task_status_constraint.sql"))
                .execute(dataSource);

        prepareProjectDataRemoval();
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V28__remove_project_subsystem.sql"))
                .execute(dataSource);

        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V29__normalize_project_tasks.sql"))
                .execute(dataSource);
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V30__reclassify_project_category_tasks.sql"))
                .execute(dataSource);
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V31__standardize_task_references_and_categories.sql"))
                .execute(dataSource);
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V32__add_progress_delay_tracking.sql"))
                .execute(dataSource);
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V33__add_task_handover.sql"))
                .execute(dataSource);
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V36__add_output_attachment_version.sql"))
                .execute(dataSource);
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V37__add_required_subtask.sql"))
                .execute(dataSource);
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V38__add_organization_foundation.sql"))
                .execute(dataSource);
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V39__remove_approval_workflow_module.sql"))
                .execute(dataSource);
    }

    private void prepareProjectDataRemoval() {
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        jdbc.execute("""
                ALTER TABLE tasks
                    ADD COLUMN IF NOT EXISTS department VARCHAR(100),
                    ADD COLUMN IF NOT EXISTS supervisor_id BIGINT REFERENCES users(id)
                """);

        if (columnExists(jdbc, "tasks", "project_id") && tableExists(jdbc, "projects")) {
            jdbc.update("""
                    UPDATE tasks t
                    SET department = COALESCE(NULLIF(t.department, ''), NULLIF(p.department, '')),
                        supervisor_id = COALESCE(t.supervisor_id, p.manager_id)
                    FROM projects p
                    WHERE t.project_id = p.id
                    """);
        }
    }

    private boolean tableExists(JdbcTemplate jdbc, String tableName) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables
                    WHERE table_schema = current_schema() AND table_name = ?
                )
                """, Boolean.class, tableName));
    }

    private boolean columnExists(JdbcTemplate jdbc, String tableName, String columnName) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = current_schema()
                      AND table_name = ? AND column_name = ?
                )
                """, Boolean.class, tableName, columnName));
    }
}

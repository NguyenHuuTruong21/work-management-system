package com.qnu.workmanagement;

import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskListView;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.TaskHistoryRepository;
import com.qnu.workmanagement.model.enums.Role;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
class WorkManagementApplicationTests {

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private TaskHistoryRepository taskHistoryRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Test
	void contextLoads() {
	}

	@Test
	void stagnantTaskQueryExecutes() {
		var result = taskRepository.findStagnantTasks(
				LocalDateTime.now().minusHours(72), TaskRepository.COMPLETED_STATUSES);

		assertNotNull(result);
	}

	@Test
	void personalTaskViewsExecuteAgainstTheDatabase() {
		LocalDateTime now = LocalDateTime.now();
		var result = taskRepository.findTasksForUserView(
				TaskListView.MINE.name(), 1L, List.of(TaskStatus.REVIEW), false,
				now, now.plusDays(7), TaskRepository.COMPLETED_STATUSES,
				List.of(TaskStatus.DONE, TaskStatus.RESOLVED, TaskStatus.CLOSED));

		assertNotNull(result);
	}

	@Test
	void traceHistoryQuerySupportsEveryRoleScope() {
		for (Role role : Role.values()) {
			var result = taskHistoryRepository.searchTraceEvents(
					"legacy", true, LocalDateTime.now().minusYears(1), true, LocalDateTime.now(),
					1L, role == Role.MANAGER, null, role == Role.ADMIN || role == Role.DIRECTOR,
					role == Role.REVIEWER,
					List.of(TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW),
					PageRequest.of(0, 20));

			assertNotNull(result);
		}
	}

	@Test
	void taskExecutionColumnsAreCompatibleWithEntity() {
		String actualHoursNullable = jdbcTemplate.queryForObject(
				"SELECT is_nullable FROM information_schema.columns "
						+ "WHERE table_schema = current_schema() "
						+ "AND table_name = 'tasks' AND column_name = 'actual_hours'",
				String.class);
		assertNotNull(actualHoursNullable);

		org.junit.jupiter.api.Assertions.assertEquals("NO", actualHoursNullable);
		org.junit.jupiter.api.Assertions.assertEquals(
				"numeric",
				jdbcTemplate.queryForObject(
						"SELECT data_type FROM information_schema.columns "
								+ "WHERE table_schema = current_schema() "
								+ "AND table_name = 'tasks' AND column_name = 'actual_hours'",
						String.class));

		for (String columnName : new String[]{"actual_started_at", "actual_ended_at"}) {
			org.junit.jupiter.api.Assertions.assertEquals(
					"YES",
					jdbcTemplate.queryForObject(
							"SELECT is_nullable FROM information_schema.columns "
									+ "WHERE table_schema = current_schema() "
									+ "AND table_name = 'tasks' AND column_name = '" + columnName + "'",
							String.class),
					columnName);
		}

		org.junit.jupiter.api.Assertions.assertEquals(
				"YES",
				jdbcTemplate.queryForObject(
						"SELECT is_nullable FROM information_schema.columns "
								+ "WHERE table_schema = current_schema() "
								+ "AND table_name = 'tasks' AND column_name = 'estimated_hours'",
						String.class));
	}

	@Test
	void legacyProjectTaskTypesAreNormalizedBeforeApplicationStarts() {
		assertEquals(0L, jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM tasks WHERE task_type = 'PROJECT'", Long.class));
		assertEquals(0L, jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM information_schema.columns "
						+ "WHERE table_schema = current_schema() "
						+ "AND table_name = 'tasks' AND column_name = 'project_id'",
				Long.class));
		assertEquals(0L, jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM information_schema.tables "
						+ "WHERE table_schema = current_schema() AND table_name = 'projects'",
				Long.class));
	}

	@Test
	void approvalWorkflowTablesAreRemoved() {
		for (String tableName : List.of(
				"approval_workflows",
				"approval_workflow_steps",
				"task_workflow_runs",
				"task_workflow_step_runs")) {
			assertEquals(0L, jdbcTemplate.queryForObject(
					"SELECT COUNT(*) FROM information_schema.tables "
							+ "WHERE table_schema = current_schema() AND table_name = ?",
					Long.class, tableName));
		}
	}

	@Test
	void taskPriorityConstraintAllowsUrgent() {
		String constraint = jdbcTemplate.queryForObject(
				"SELECT pg_get_constraintdef(oid) FROM pg_constraint "
						+ "WHERE conrelid = 'tasks'::regclass "
						+ "AND conname = 'tasks_priority_check'",
				String.class);

		assertTrue(constraint.contains("URGENT"), constraint);
		assertFalse(constraint.contains("CRITICAL"), constraint);
	}

	@Test
	void legacyTaskWorkChainConstraintDoesNotBlockValidStatusTransitions() {
		Integer constraintCount = jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM pg_constraint "
						+ "WHERE conrelid = 'tasks'::regclass "
						+ "AND conname = 'tasks_task_work_chain_check'",
				Integer.class);

		assertEquals(0, constraintCount);
	}

}

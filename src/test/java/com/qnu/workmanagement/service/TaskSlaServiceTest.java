package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.SlaStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class TaskSlaServiceTest {

    private final TaskSlaService service = new TaskSlaService();

    @Test
    void supportUrgentGetsFourHourSla() {
        Task task = Task.builder().taskType(TaskType.SUPPORT).priority(Priority.URGENT).build();
        service.initialize(task);

        assertEquals(4, task.getSlaHours());
        assertNotNull(task.getSlaDeadline());
        assertEquals(SlaStatus.ON_TIME, task.getSlaStatus());
    }

    @Test
    void emergencyUrgentGetsOneHourSla() {
        Task task = Task.builder().taskType(TaskType.EMERGENCY).priority(Priority.URGENT).build();
        service.initialize(task);

        assertEquals(1, task.getSlaHours());
        assertNotNull(task.getSlaDeadline());
    }

    @Test
    void supportPriorityUsesConfiguredResponseTargets() {
        Map<Priority, Integer> expectedHours = Map.of(
                Priority.URGENT, 4,
                Priority.HIGH, 8,
                Priority.MEDIUM, 24,
                Priority.LOW, 72);
        expectedHours.forEach((priority, hours) -> {
            Task task = Task.builder().taskType(TaskType.SUPPORT).priority(priority).build();
            service.initialize(task);
            assertEquals(hours, task.getSlaHours());
        });
    }

    @Test
    void normalTasksAreNotGivenAnSlaByDefault() {
        Task task = Task.builder().taskType(TaskType.NORMAL).priority(Priority.MEDIUM).build();
        service.initialize(task);

        assertNull(task.getSlaDeadline());
        assertNull(task.getSlaStatus());
    }
}

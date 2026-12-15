package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anySet;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {
    @Mock private UserRepository userRepository;
    @Mock private TaskRepository taskRepository;

    @InjectMocks
    private DashboardService dashboardService;

    @Test
    void managerOverviewCountsTasksInTheirDepartmentScope() {
        User manager = User.builder().id(8L).department("Engineering").isActive(true).build();
        Task task = Task.builder()
                .id(12L)
                .status(TaskStatus.DOING)
                .assignee(manager)
                .department("Engineering")
                .dueDate(LocalDateTime.now().plusDays(1))
                .build();
        when(userRepository.findById(8L)).thenReturn(java.util.Optional.of(manager));
        when(taskRepository.findTasksInManagerScope(8L, "Engineering")).thenReturn(List.of(task));
        when(userRepository.findAllById(anySet())).thenReturn(List.of(manager));

        Map<String, Object> overview = dashboardService.getOverview(8L, Role.MANAGER);
        Map<?, ?> taskStats = (Map<?, ?>) overview.get("tasks");

        assertEquals(1L, taskStats.get("total"));
        assertEquals(1L, taskStats.get("doing"));
        assertEquals(1L, overview.get("totalUsers"));
    }

    @Test
    void workStructureSeparatesTaskTypeAndDepartmentAndSupportsDrilldownFilters() {
        Task documentTask = Task.builder()
                .id(12L)
                .taskType(TaskType.DOCUMENT_PROCESSING)
                .status(TaskStatus.DONE)
                .department("Tổ Học liệu số")
                .createdAt(LocalDateTime.of(2026, 11, 5, 9, 0))
                .completedAt(LocalDateTime.of(2026, 11, 6, 9, 0))
                .build();
        Task supportTask = Task.builder()
                .id(13L)
                .taskType(TaskType.SUPPORT)
                .status(TaskStatus.DOING)
                .department("Tổ Kỹ thuật - Hệ thống số")
                .createdAt(LocalDateTime.of(2026, 11, 8, 9, 0))
                .build();
        when(taskRepository.findAll()).thenReturn(List.of(documentTask, supportTask));

        Map<String, Object> structure = dashboardService.getWorkStructure(
                99L, Role.DIRECTOR,
                LocalDateTime.of(2026, 11, 1, 0, 0),
                LocalDateTime.of(2026, 11, 30, 23, 59),
                null);

        assertEquals(2L, structure.get("totalTasks"));
        assertEquals(2, ((List<?>) structure.get("byTaskType")).size());
        assertEquals(2, ((List<?>) structure.get("byDepartment")).size());
        assertEquals("LEAF_OR_STANDALONE", structure.get("countMode"));
    }
}

package com.qnu.workmanagement.scheduler;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.repository.NotificationRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import com.qnu.workmanagement.service.NotificationService;
import com.qnu.workmanagement.service.TaskHistoryService;
import com.qnu.workmanagement.service.TaskWorkflowService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SLASchedulerTest {
    @Mock
    private TaskRepository taskRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private NotificationRepository notificationRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private TaskHistoryService taskHistoryService;
    @Mock
    private TaskWorkflowService workflowService;
    @InjectMocks
    private SLAScheduler scheduler;

    @Test
    void recordsAutomaticEmergencyEscalation() {
        Task task = Task.builder()
                .id(12L)
                .title("Emergency")
                .taskType(TaskType.EMERGENCY)
                .status(TaskStatus.URGENT)
                .slaDeadline(LocalDateTime.now().minusHours(1))
                .build();
        when(taskRepository.findBySlaDeadlineIsNotNullAndArchivedFalse()).thenReturn(List.of(task));
        when(userRepository.findByRoleAndIsActiveTrue(Role.MANAGER)).thenReturn(List.of());
        when(userRepository.findByRoleAndIsActiveTrue(Role.DIRECTOR)).thenReturn(List.of());

        scheduler.monitorSla();

        verify(taskHistoryService).recordTransition(
                eq(task), isNull(), eq("SLA_ESCALATED"), eq(TaskStatus.URGENT), eq(TaskStatus.ESCALATED),
                eq("URGENT"), eq("ESCALATED"), any());
    }
}

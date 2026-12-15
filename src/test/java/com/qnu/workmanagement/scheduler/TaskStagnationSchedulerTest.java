package com.qnu.workmanagement.scheduler;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.repository.NotificationRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.service.NotificationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.ArrayList;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskStagnationSchedulerTest {

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private TaskStagnationScheduler scheduler;

    @Test
    void alertsTheAssigneeOnceForAStagnantTask() {
        LocalDateTime lastUpdated = LocalDateTime.now().minusHours(80);
        Task task = Task.builder()
                .id(1L)
                .title("Prepare report")
                .updatedAt(lastUpdated)
                .assignee(User.builder().id(2L).build())
                .build();
        List<com.qnu.workmanagement.model.enums.TaskStatus> inactiveStatuses =
                new ArrayList<>(TaskRepository.COMPLETED_STATUSES);
        inactiveStatuses.add(com.qnu.workmanagement.model.enums.TaskStatus.REJECTED);
        when(taskRepository.findStagnantTasks(any(), eq(inactiveStatuses)))
                .thenReturn(List.of(task));
        when(notificationRepository.existsByUserIdAndTypeAndReferenceIdAndCreatedAtAfter(
                2L, NotificationType.TASK_STAGNANT, 1L, lastUpdated)).thenReturn(false);

        scheduler.alertStagnantTasks();

        verify(notificationService).send(
                2L,
                "Công việc đang đình trệ",
                "Công việc 'Prepare report' chưa có cập nhật trong 72 giờ qua.",
                NotificationType.TASK_STAGNANT,
                1L,
                "Task");
    }

    @Test
    void doesNotRepeatAlertUntilTheTaskIsUpdatedAgain() {
        LocalDateTime lastUpdated = LocalDateTime.now().minusHours(80);
        Task task = Task.builder()
                .id(1L)
                .title("Prepare report")
                .updatedAt(lastUpdated)
                .assignee(User.builder().id(2L).build())
                .build();
        List<com.qnu.workmanagement.model.enums.TaskStatus> inactiveStatuses =
                new ArrayList<>(TaskRepository.COMPLETED_STATUSES);
        inactiveStatuses.add(com.qnu.workmanagement.model.enums.TaskStatus.REJECTED);
        when(taskRepository.findStagnantTasks(any(), eq(inactiveStatuses)))
                .thenReturn(List.of(task));
        when(notificationRepository.existsByUserIdAndTypeAndReferenceIdAndCreatedAtAfter(
                2L, NotificationType.TASK_STAGNANT, 1L, lastUpdated)).thenReturn(true);

        scheduler.alertStagnantTasks();

        verify(notificationService, never()).send(
                any(), any(), any(), any(), any(), any());
    }
}

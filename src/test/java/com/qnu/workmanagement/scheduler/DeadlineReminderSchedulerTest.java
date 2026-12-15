package com.qnu.workmanagement.scheduler;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.NotificationRepository;
import com.qnu.workmanagement.service.NotificationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DeadlineReminderSchedulerTest {

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private DeadlineReminderScheduler scheduler;

    @Test
    void highlightsHighAndUrgentTasksInDeadlineReminders() {
        Task highTask = task(1L, Priority.HIGH);
        Task urgentTask = task(2L, Priority.URGENT);
        Task mediumTask = task(3L, Priority.MEDIUM);
        when(taskRepository.findUpcomingTasks(any(), any(), anyList()))
                .thenReturn(List.of(highTask, urgentTask, mediumTask));

        scheduler.remindDeadlines();

        verify(notificationService).send(
                eq(11L), eq("Ưu tiên cao sắp đến hạn"),
                eq("Công việc ưu tiên HIGH 'Task HIGH' sẽ đến hạn trong 24h tới."),
                eq(NotificationType.DEADLINE_REMINDER), eq(1L), eq("Task"));
        verify(notificationService).send(
                eq(12L), eq("Ưu tiên cao sắp đến hạn"),
                eq("Công việc ưu tiên URGENT 'Task URGENT' sẽ đến hạn trong 24h tới."),
                eq(NotificationType.DEADLINE_REMINDER), eq(2L), eq("Task"));
        verify(notificationService).send(
                eq(13L), eq("Sắp đến hạn"),
                eq("Task 'Task MEDIUM' sẽ đến hạn trong 24h tới"),
                eq(NotificationType.DEADLINE_REMINDER), eq(3L), eq("Task"));
    }

    private Task task(Long id, Priority priority) {
        return Task.builder()
                .id(id)
                .title("Task " + priority)
                .priority(priority)
                .assignee(User.builder().id(id + 10).build())
                .build();
    }
}

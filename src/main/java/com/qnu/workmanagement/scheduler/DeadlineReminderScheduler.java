package com.qnu.workmanagement.scheduler;

import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.NotificationRepository;
import com.qnu.workmanagement.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class DeadlineReminderScheduler {

    private final TaskRepository taskRepository;
    private final NotificationRepository notificationRepository;
    private final NotificationService notificationService;

    // Chạy lúc 8h sáng mỗi ngày
    @Scheduled(cron = "0 0 8 * * *")
    public void remindDeadlines() {
        log.info("Bắt đầu nhắc nhở deadline...");
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime tomorrow = now.plusDays(1);

        var tasks = taskRepository.findUpcomingTasks(now, tomorrow, TaskRepository.COMPLETED_STATUSES);
        tasks.forEach(task -> {
            if (task.getAssignee() != null) {
                if (notificationRepository.existsByUserIdAndTypeAndReferenceIdAndCreatedAtAfter(
                        task.getAssignee().getId(), NotificationType.DEADLINE_REMINDER,
                        task.getId(), now.minusHours(24))) {
                    return;
                }
                boolean highPriority = task.getPriority() == Priority.HIGH || task.getPriority() == Priority.URGENT;
                notificationService.send(
                        task.getAssignee().getId(),
                        highPriority ? "Ưu tiên cao sắp đến hạn" : "Sắp đến hạn",
                        highPriority
                                ? "Công việc ưu tiên " + task.getPriority()
                                        + " '" + task.getTitle() + "' sẽ đến hạn trong 24h tới."
                                : "Task '" + task.getTitle() + "' sẽ đến hạn trong 24h tới",
                        NotificationType.DEADLINE_REMINDER,
                        task.getId(), "Task");
            }
        });
        log.info("Đã gửi {} nhắc nhở", tasks.size());
    }
}

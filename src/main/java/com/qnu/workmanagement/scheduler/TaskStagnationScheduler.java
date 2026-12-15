package com.qnu.workmanagement.scheduler;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.repository.NotificationRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class TaskStagnationScheduler {

    private final TaskRepository taskRepository;
    private final NotificationRepository notificationRepository;
    private final NotificationService notificationService;

    @Value("${task.stagnation-hours:72}")
    private long stagnationHours = 72;

    @Scheduled(cron = "0 30 8 * * *")
    public void alertStagnantTasks() {
        LocalDateTime now = LocalDateTime.now();
        List<TaskStatus> inactiveStatuses = new java.util.ArrayList<>(TaskRepository.COMPLETED_STATUSES);
        inactiveStatuses.add(com.qnu.workmanagement.model.enums.TaskStatus.REJECTED);
        List<Task> stagnantTasks = taskRepository.findStagnantTasks(
                now.minusHours(stagnationHours), inactiveStatuses);

        for (Task task : stagnantTasks) {
            if (task.getStatus() == com.qnu.workmanagement.model.enums.TaskStatus.ON_HOLD
                    && isWaitingOnHold(task.getHoldReason())) {
                continue;
            }
            if (task.getAssignee() == null
                    || notificationRepository.existsByUserIdAndTypeAndReferenceIdAndCreatedAtAfter(
                            task.getAssignee().getId(), NotificationType.TASK_STAGNANT,
                            task.getId(), task.getUpdatedAt())) {
                continue;
            }

            notificationService.send(task.getAssignee().getId(),
                    "Công việc đang đình trệ",
                    "Công việc '" + task.getTitle() + "' chưa có cập nhật trong "
                            + stagnationHours + " giờ qua.",
                    NotificationType.TASK_STAGNANT, task.getId(), "Task");
        }

        log.info("Đã kiểm tra {} công việc đình trệ", stagnantTasks.size());
    }

    private boolean isWaitingOnHold(String holdReason) {
        if (holdReason == null || holdReason.isBlank()) return false;
        String reason = holdReason.toLowerCase(java.util.Locale.ROOT);
        return reason.contains("chờ")
                || reason.contains("waiting")
                || reason.contains("đơn vị")
                || reason.contains("phụ thuộc")
                || reason.contains("thiếu thông tin");
    }
}

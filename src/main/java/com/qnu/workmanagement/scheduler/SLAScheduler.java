package com.qnu.workmanagement.scheduler;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.SlaStatus;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.repository.NotificationRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import com.qnu.workmanagement.service.NotificationService;
import com.qnu.workmanagement.service.TaskHistoryService;
import com.qnu.workmanagement.service.TaskWorkflowService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Slf4j
@Component
@RequiredArgsConstructor
public class SLAScheduler {

    private static final List<TaskStatus> STOPPED_STATUSES = List.of(
            TaskStatus.DONE, TaskStatus.CANCELLED, TaskStatus.CLOSED,
            TaskStatus.RESOLVED, TaskStatus.REJECTED);

    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;
    private final NotificationService notificationService;
    private final TaskHistoryService taskHistoryService;
    private final TaskWorkflowService workflowService;

    @Scheduled(fixedDelay = 900_000)
    @Transactional
    public void monitorSla() {
        LocalDateTime now = LocalDateTime.now();
        for (Task task : taskRepository.findBySlaDeadlineIsNotNullAndArchivedFalse()) {
            if (STOPPED_STATUSES.contains(task.getStatus())
                    || task.getCompletedAt() != null) {
                continue;
            }
            processTask(task, now);
        }
    }

    private void processTask(Task task, LocalDateTime now) {
        LocalDateTime deadline = task.getSlaDeadline();
        LocalDateTime effectiveNow = getEffectiveNow(task, now);
        if (effectiveNow.isBefore(deadline)) {
            int slaHours = task.getSlaHours() != null ? task.getSlaHours() : 1;
            long warningWindowHours = Math.max(1, (long) Math.ceil(slaHours * 0.2));
            if (!effectiveNow.isBefore(deadline.minusHours(warningWindowHours))
                    && task.getSlaStatus() != SlaStatus.WARNING) {
                task.setSlaStatus(SlaStatus.WARNING);
                notifyRoles(task, NotificationType.SLA_WARNING, Role.MANAGER,
                        "SLA sắp đến hạn", "Công việc '" + task.getTitle() + "' sắp vượt SLA.");
                taskRepository.save(task);
            }
            return;
        }

        if (task.getSlaStatus() != SlaStatus.OVERDUE) {
            task.setSlaStatus(SlaStatus.OVERDUE);
            notifyRoles(task, NotificationType.SLA_OVERDUE, Role.MANAGER,
                    "Vi phạm SLA", "Công việc '" + task.getTitle() + "' đã vượt SLA.");
            if (task.getAssignee() != null) {
                sendOnce(task.getAssignee().getId(), task, NotificationType.SLA_OVERDUE,
                        "Vi phạm SLA", "Công việc '" + task.getTitle() + "' đã vượt SLA.");
            }
        }

        if (task.getTaskType() == TaskType.EMERGENCY) {
            if (task.getStatus() == TaskStatus.URGENT || task.getStatus() == TaskStatus.IN_PROGRESS) {
                TaskStatus previousStatus = task.getStatus();
                workflowService.validateTransition(TaskType.EMERGENCY, task.getStatus(), TaskStatus.ESCALATED);
                task.setStatus(TaskStatus.ESCALATED);
                taskHistoryService.recordTransition(task, null, "SLA_ESCALATED", previousStatus,
                        TaskStatus.ESCALATED, previousStatus.name(), TaskStatus.ESCALATED.name(),
                        "Tự động leo thang do vượt SLA");
            }
            task.setEscalated(true);
            notifyRoles(task, NotificationType.ESCALATION, Role.DIRECTOR,
                    "Sự cố khẩn cấp cần leo thang", "Sự cố '" + task.getTitle() + "' đã vượt SLA.");
        } else {
            Duration overdueDuration = Duration.between(deadline, effectiveNow);
            if (overdueDuration.compareTo(Duration.ofHours(4)) >= 0) {
                task.setEscalated(true);
                notifyRolesAfter(task, NotificationType.ESCALATION, Role.MANAGER,
                        "Công việc cần leo thang", "Công việc '" + task.getTitle() + "' quá SLA hơn 4 giờ.",
                        now.minusHours(4));
            }
            if (overdueDuration.compareTo(Duration.ofHours(8)) >= 0) {
                task.setEscalated(true);
                notifyRolesAfter(task, NotificationType.ESCALATION, Role.DIRECTOR,
                        "Công việc cần can thiệp", "Công việc '" + task.getTitle() + "' quá SLA hơn 8 giờ.",
                        now.minusHours(8));
            }
        }
        taskRepository.save(task);
    }

    private void notifyRoles(Task task, NotificationType type, Role role, String title, String content) {
        userRepository.findByRoleAndIsActiveTrue(role).forEach(user ->
                sendOnce(user.getId(), task, type, title, content));
    }

    private void sendOnce(Long userId, Task task, NotificationType type, String title, String content) {
        if (!notificationRepository.existsByUserIdAndTypeAndReferenceId(userId, type, task.getId())) {
            notificationService.send(userId, title, content, type, task.getId(), "Task");
        }
    }

    private void notifyRolesAfter(Task task, NotificationType type, Role role, String title,
            String content, LocalDateTime after) {
        userRepository.findByRoleAndIsActiveTrue(role).forEach(user -> {
            if (!notificationRepository.existsByUserIdAndTypeAndReferenceIdAndCreatedAtAfter(
                    user.getId(), type, task.getId(), after)) {
                notificationService.send(user.getId(), title, content, type, task.getId(), "Task");
            }
        });
    }

    private LocalDateTime getEffectiveNow(Task task, LocalDateTime now) {
        if (task.getStatus() != TaskStatus.ON_HOLD
                || !isWaitingOnHold(task.getHoldReason())) {
            return now;
        }
        long pausedMinutes = task.getPausedMinutes() == null ? 0L : task.getPausedMinutes();
        if (task.getPausedAt() != null) {
            pausedMinutes += Math.max(0L, Duration.between(task.getPausedAt(), now).toMinutes());
        }
        return now.minusMinutes(pausedMinutes);
    }

    private boolean isWaitingOnHold(String holdReason) {
        if (holdReason == null || holdReason.isBlank()) return false;
        String reason = holdReason.toLowerCase(Locale.ROOT);
        return reason.contains("chờ")
                || reason.contains("waiting")
                || reason.contains("đơn vị")
                || reason.contains("phụ thuộc")
                || reason.contains("thiếu thông tin");
    }
}

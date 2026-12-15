package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.SlaStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

@Service
public class TaskSlaService {

    public void initialize(Task task) {
        LocalDateTime now = LocalDateTime.now();
        task.setSlaHours(null);
        LocalDateTime deadline = switch (task.getTaskType()) {
            case SUPPORT -> {
                Integer hours = supportSlaHours(task.getPriority());
                task.setSlaHours(hours);
                yield now.plusHours(hours);
            }
            case EMERGENCY -> {
                if (task.getPriority() == Priority.URGENT) {
                    task.setSlaHours(1);
                    yield now.plusHours(1);
                }
                yield null;
            }
            case MAINTENANCE -> task.getDueDate();
            case NORMAL, DOCUMENT_PROCESSING -> task.getDueDate();
        };

        if (task.getSlaHours() == null && deadline != null) {
            task.setSlaHours((int) Math.max(1, ChronoUnit.HOURS.between(now, deadline)));
        }
        task.setSlaDeadline(deadline);
        task.setSlaStatus(deadline == null ? null : SlaStatus.ON_TIME);
        task.setEscalated(false);
    }

    public void updateDeadlineAfterExtension(Task task) {
        if (task.getTaskType() == TaskType.SUPPORT || task.getTaskType() == TaskType.EMERGENCY) {
            return;
        }
        LocalDateTime deadline = task.getDueDate();
        task.setSlaDeadline(deadline);
        task.setSlaHours(deadline == null ? null
                : (int) Math.max(1, ChronoUnit.HOURS.between(LocalDateTime.now(), deadline)));
        task.setSlaStatus(deadline == null ? null
                : deadline.isBefore(LocalDateTime.now()) ? SlaStatus.OVERDUE : SlaStatus.ON_TIME);
    }

    private Integer supportSlaHours(Priority priority) {
        if (priority == null) {
            return 24;
        }
        return switch (priority) {
            case URGENT -> 4;
            case HIGH -> 8;
            case MEDIUM -> 24;
            case LOW -> 72;
        };
    }
}

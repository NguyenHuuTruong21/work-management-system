package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.enums.TaskStatus;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

final class ReportKpiCalculator {

    private static final Set<TaskStatus> COMPLETED_STATUSES =
            Set.of(TaskStatus.DONE, TaskStatus.RESOLVED, TaskStatus.CLOSED);
    private static final Set<TaskStatus> TERMINAL_STATUSES =
            Set.of(TaskStatus.DONE, TaskStatus.CANCELLED, TaskStatus.CLOSED,
                    TaskStatus.RESOLVED, TaskStatus.REJECTED);

    private ReportKpiCalculator() {
    }

    static boolean isCompleted(Task task) {
        return COMPLETED_STATUSES.contains(task.getStatus());
    }

    static boolean isTerminal(Task task) {
        return TERMINAL_STATUSES.contains(task.getStatus());
    }

    static boolean isOverdue(Task task, LocalDateTime at) {
        return !isTerminal(task) && task.getDueDate() != null && task.getDueDate().isBefore(at);
    }

    static List<Task> countableWorkTasks(List<Task> tasks) {
        Set<Long> parentIds = tasks.stream()
                .filter(task -> task.getParentTask() != null && task.getParentTask().getId() != null)
                .map(task -> task.getParentTask().getId())
                .collect(java.util.stream.Collectors.toSet());
        return tasks.stream()
                .filter(task -> task.getId() == null || !parentIds.contains(task.getId()))
                .toList();
    }

    static List<Task> createdInRange(List<Task> tasks, LocalDateTime from, LocalDateTime to) {
        if (from == null && to == null) {
            return tasks;
        }
        return tasks.stream()
                .filter(task -> task.getCreatedAt() != null)
                .filter(task -> (from == null || !task.getCreatedAt().isBefore(from))
                        && (to == null || !task.getCreatedAt().isAfter(to)))
                .toList();
    }

    static List<Task> completedInRange(List<Task> tasks, LocalDateTime from, LocalDateTime to) {
        if (from == null && to == null) {
            return tasks.stream().filter(ReportKpiCalculator::isCompleted).toList();
        }
        return tasks.stream()
                .filter(ReportKpiCalculator::isCompleted)
                .filter(task -> task.getCompletedAt() != null)
                .filter(task -> (from == null || !task.getCompletedAt().isBefore(from))
                        && (to == null || !task.getCompletedAt().isAfter(to)))
                .toList();
    }

    static List<Task> backlogAt(List<Task> tasks, LocalDateTime at) {
        return tasks.stream()
                .filter(task -> task.getCreatedAt() == null || !task.getCreatedAt().isAfter(at))
                .filter(task -> task.getCompletedAt() == null || task.getCompletedAt().isAfter(at))
                .filter(task -> !TERMINAL_STATUSES.contains(task.getStatus()))
                .toList();
    }

    static Double percentage(long numerator, long denominator) {
        return denominator == 0 ? null : numerator * 100.0 / denominator;
    }

    static String dataStatus(long denominator) {
        return denominator == 0 ? "INSUFFICIENT" : "SUFFICIENT";
    }

    static long onTimeCompleted(List<Task> tasks) {
        return tasks.stream()
                .filter(ReportKpiCalculator::isCompleted)
                .filter(task -> task.getCompletedAt() != null && task.getDueDate() != null)
                .filter(task -> !task.getCompletedAt().isAfter(task.getDueDate()))
                .count();
    }

    static long completedWithValidDeadline(List<Task> tasks) {
        return tasks.stream()
                .filter(ReportKpiCalculator::isCompleted)
                .filter(task -> task.getCompletedAt() != null && task.getDueDate() != null)
                .count();
    }

    static double averageProcessingHours(List<Task> tasks) {
        return tasks.stream()
                .filter(ReportKpiCalculator::isCompleted)
                .filter(task -> task.getCreatedAt() != null && task.getCompletedAt() != null)
                .mapToLong(task -> Duration.between(task.getCreatedAt(), task.getCompletedAt()).toMinutes())
                .average()
                .orElse(0) / 60.0;
    }

    static double averagePauseHours(List<Task> tasks) {
        return tasks.stream()
                .filter(task -> task.getPausedMinutes() != null && task.getPausedMinutes() > 0)
                .mapToLong(Task::getPausedMinutes)
                .average()
                .orElse(0) / 60.0;
    }
}

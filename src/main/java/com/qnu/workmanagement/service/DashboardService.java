package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final UserRepository userRepository;
    private final TaskRepository taskRepository;

    public Map<String, Object> getOverview(Long userId, Role role) {
        Map<String, Object> result = new HashMap<>();
        List<Task> tasksInScope = ReportKpiCalculator.countableWorkTasks(tasksInScope(userId, role));

        Map<String, Long> tasks = new LinkedHashMap<>();
        tasks.put("total", (long) tasksInScope.size());
        for (TaskStatus s : TaskStatus.values()) {
            tasks.put(s.name().toLowerCase(), tasksInScope.stream().filter(t -> t.getStatus() == s).count());
        }
        tasks.put("done", tasksInScope.stream().filter(this::isCompleted).count());
        tasks.put("doing", tasksInScope.stream()
                .filter(t -> t.getStatus() == TaskStatus.DOING || t.getStatus() == TaskStatus.IN_PROGRESS).count());
        tasks.put("overdue", tasksInScope.stream()
                .filter(t -> t.getDueDate() != null && t.getDueDate().isBefore(LocalDateTime.now())
                        && !isTerminal(t))
                .count());
        tasks.put("pendingReview", tasksInScope.stream()
                .filter(t -> Set.of(TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW,
                        TaskStatus.IN_REVIEW, TaskStatus.PENDING_APPROVAL).contains(t.getStatus()))
                .count());
        tasks.put("returned", tasksInScope.stream()
                .filter(t -> Set.of(TaskStatus.RETURNED, TaskStatus.REVISION_REQUIRED).contains(t.getStatus()))
                .count());
        result.put("tasks", tasks);
        result.put("completionRate", ReportKpiCalculator.percentage(
                tasks.get("done"), tasks.get("total")));

        if (role == Role.MANAGER) {
            Set<Long> userIds = new HashSet<>();
            tasksInScope.forEach(task -> {
                if (task.getAssignee() != null) userIds.add(task.getAssignee().getId());
                if (task.getCreator() != null) userIds.add(task.getCreator().getId());
            });
            userIds.add(userId);
            var scopedUsers = userRepository.findAllById(userIds);
            result.put("totalUsers", (long) userIds.size());
            result.put("activeUsers", scopedUsers.stream().filter(user -> Boolean.TRUE.equals(user.getIsActive())).count());
        } else {
            result.put("totalUsers", userRepository.count());
            result.put("activeUsers", userRepository.countByIsActive(true));
        }

        return result;
    }

    public Map<String, Long> getTasksByStatus(Long userId, Role role) {
        Map<String, Long> result = new LinkedHashMap<>();
        List<Task> tasksInScope = tasksInScope(userId, role);
        for (TaskStatus s : TaskStatus.values()) {
            result.put(s.name(), tasksInScope.stream().filter(task -> task.getStatus() == s).count());
        }
        return result;
    }

    public Map<String, Long> getTasksByPriority(Long userId, Role role) {
        Map<String, Long> result = new LinkedHashMap<>();
        List<Task> tasksInScope = tasksInScope(userId, role);
        for (Priority p : Priority.values()) {
            result.put(p.name(), tasksInScope.stream().filter(task -> task.getPriority() == p).count());
        }
        return result;
    }

    public Map<String, Object> getMonthlyStats(int year, Long userId, Role role) {
        Map<String, Object> result = new HashMap<>();
        result.put("year", year);
        List<Map<String, Object>> months = new ArrayList<>();
        List<Task> allTasks = ReportKpiCalculator.countableWorkTasks(tasksInScope(userId, role));
        for (int month = 1; month <= 12; month++) {
            final int targetMonth = month;
            LocalDateTime monthStart = LocalDateTime.of(year, month, 1, 0, 0);
            LocalDateTime monthEnd = month == 12
                    ? LocalDateTime.of(year + 1, 1, 1, 0, 0).minusNanos(1)
                    : LocalDateTime.of(year, month + 1, 1, 0, 0).minusNanos(1);
            long total = allTasks.stream()
                    .filter(task -> ReportKpiCalculator.createdInRange(List.of(task), monthStart, monthEnd).size() == 1)
                    .count();
            long done = ReportKpiCalculator.completedInRange(allTasks, monthStart, monthEnd).size();
            long backlog = ReportKpiCalculator.backlogAt(allTasks, monthEnd).size();
            Map<String, Object> monthStats = new LinkedHashMap<>();
            monthStats.put("name", "T" + month);
            monthStats.put("total", total);
            monthStats.put("done", done);
            monthStats.put("backlogAtPeriodEnd", backlog);
            months.add(monthStats);
        }
        result.put("months", months);
        return result;
    }

    public Map<String, Object> getWorkStructure(Long userId, Role role,
            LocalDateTime from, LocalDateTime to, String department) {
        List<Task> scopedTasks = ReportKpiCalculator.countableWorkTasks(tasksInScope(userId, role));
        List<Task> filteredTasks = scopedTasks.stream()
                .filter(task -> (from == null || task.getCreatedAt() == null
                        || !task.getCreatedAt().isBefore(from)))
                .filter(task -> (to == null || task.getCreatedAt() == null
                        || !task.getCreatedAt().isAfter(to)))
                .filter(task -> department == null || department.isBlank()
                        || departmentName(task).equalsIgnoreCase(department.trim()))
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();
        Map<String, Object> scope = new LinkedHashMap<>();
        scope.put("from", from);
        scope.put("to", to);
        scope.put("department", department);
        result.put("scope", scope);
        result.put("totalTasks", (long) filteredTasks.size());
        result.put("byTaskType", filteredTasksByTaskType(filteredTasks));
        result.put("byDepartment", filteredTasksByDepartment(filteredTasks));
        result.put("activeWarnings", Map.of(
                "overdue", filteredTasks.stream().filter(task ->
                        ReportKpiCalculator.isOverdue(task, LocalDateTime.now())).count(),
                "pendingReview", filteredTasks.stream().filter(task ->
                        Set.of(TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW,
                                TaskStatus.IN_REVIEW, TaskStatus.PENDING_APPROVAL).contains(task.getStatus())).count(),
                "urgent", filteredTasks.stream().filter(task ->
                        task.getPriority() == Priority.URGENT
                                && !ReportKpiCalculator.isTerminal(task)).count()));
        result.put("countMode", "LEAF_OR_STANDALONE");
        return result;
    }

    public List<Map<String, Object>> getTopPerformers(int limit, Long userId, Role role) {
        return new ArrayList<>();
    }

    private List<Map<String, Object>> filteredTasksByTaskType(List<Task> tasks) {
        long total = tasks.size();
        List<Map<String, Object>> items = new ArrayList<>();
        for (TaskType type : TaskType.values()) {
            long count = tasks.stream().filter(task -> task.getTaskType() == type).count();
            if (count == 0) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("taskType", type.name());
            item.put("count", count);
            item.put("share", ReportKpiCalculator.percentage(count, total));
            items.add(item);
        }
        return items;
    }

    private List<Map<String, Object>> filteredTasksByDepartment(List<Task> tasks) {
        long total = tasks.size();
        Map<String, Long> counts = new LinkedHashMap<>();
        tasks.forEach(task -> counts.merge(departmentName(task), 1L, Long::sum));
        List<Map<String, Object>> items = new ArrayList<>();
        counts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .forEach(entry -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("department", entry.getKey());
                    item.put("count", entry.getValue());
                    item.put("share", ReportKpiCalculator.percentage(entry.getValue(), total));
                    items.add(item);
                });
        return items;
    }

    private String departmentName(Task task) {
        if (task.getDepartment() != null && !task.getDepartment().isBlank()) {
            return task.getDepartment().trim();
        }
        if (task.getAssignee() != null && task.getAssignee().getDepartment() != null
                && !task.getAssignee().getDepartment().isBlank()) {
            return task.getAssignee().getDepartment().trim();
        }
        return "Chưa phân loại";
    }

    private List<Task> tasksInScope(Long userId, Role role) {
        if (role == Role.MANAGER) {
            String department = userRepository.findById(userId)
                    .map(User::getDepartment)
                    .map(String::trim)
                    .filter(dept -> !dept.isEmpty())
                    .orElse(null);
            return (department != null
                    ? taskRepository.findTasksInManagerScope(userId, department)
                    : taskRepository.findTasksInManagerScope(userId)).stream()
                    .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                    .toList();
        }
        if (role == Role.STAFF) {
            return java.util.stream.Stream.concat(
                            taskRepository.findByAssigneeIdAndArchivedFalse(userId).stream(),
                            taskRepository.findByCreatorId(userId).stream())
                    .distinct()
                    .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                    .toList();
        }
        if (role == Role.REVIEWER) {
            return taskRepository.findByAssigneeIdAndArchivedFalse(userId).stream()
                    .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                    .toList();
        }
        return taskRepository.findAll().stream()
                .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                .toList();
    }

    private boolean isCompleted(Task task) {
        return task.getStatus() == TaskStatus.DONE
                || task.getStatus() == TaskStatus.RESOLVED
                || task.getStatus() == TaskStatus.CLOSED;
    }

    private boolean isTerminal(Task task) {
        return TaskRepository.COMPLETED_STATUSES.contains(task.getStatus())
                || task.getStatus() == TaskStatus.REJECTED;
    }
}

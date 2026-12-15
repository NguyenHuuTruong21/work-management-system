package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.response.TaskTypeOutcomeReportDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.TicketRating;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.SlaStatus;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskAssignmentStatus;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.TaskDeadlineExtensionRepository;
import com.qnu.workmanagement.repository.TicketRatingRepository;
import com.qnu.workmanagement.repository.UserRepository;
import com.qnu.workmanagement.repository.TaskIssueRepository;
import com.qnu.workmanagement.repository.TaskLessonLearnedRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportService {

    private static final Set<TaskStatus> IN_PROGRESS_STATUSES = Set.of(TaskStatus.DOING, TaskStatus.IN_PROGRESS);
    private static final Set<TaskStatus> PENDING_REVIEW_STATUSES = Set.of(
            TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW, TaskStatus.PENDING_APPROVAL);
    private static final Set<TaskStatus> RETURNED_STATUSES = Set.of(TaskStatus.RETURNED, TaskStatus.REVISION_REQUIRED);
    private static final Set<TaskStatus> CANCELLED_STATUSES = Set.of(TaskStatus.CANCELLED);
    private static final Set<TaskStatus> REJECTED_STATUSES = Set.of(TaskStatus.REJECTED);

    private final TaskRepository taskRepository;
    private final TaskDeadlineExtensionRepository deadlineExtensionRepository;
    private final UserRepository userRepository;
    private final TicketRatingRepository ratingRepository;
    private final TaskIssueRepository issueRepository;
    private final TaskLessonLearnedRepository lessonRepository;

    public List<Map<String, Object>> getPerformanceUsers(Long callerId, Role role) {
        Set<Long> userIds = new HashSet<>();
        if (role == Role.STAFF || role == Role.REVIEWER) {
            userIds.add(callerId);
        } else if (role == Role.MANAGER) {
            tasksForReport(callerId, role).stream()
                    .filter(task -> task.getAssignee() != null)
                    .map(task -> task.getAssignee().getId())
                    .forEach(userIds::add);
            userIds.add(callerId);
        } else {
            userRepository.findAll().stream()
                    .filter(user -> Boolean.TRUE.equals(user.getIsActive())
                            && Set.of(Role.MANAGER, Role.STAFF, Role.REVIEWER).contains(user.getRole()))
                    .map(user -> user.getId())
                    .forEach(userIds::add);
        }
        return userRepository.findAllById(userIds).stream()
                .filter(user -> Boolean.TRUE.equals(user.getIsActive()))
                .map(user -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", user.getId());
                    item.put("fullName", user.getFullName());
                    item.put("role", user.getRole());
                    return item;
                })
                .toList();
    }

    public Map<String, Object> getTaskReport(Long userId, LocalDateTime from, LocalDateTime to,
            Long callerId, Role role) {
        List<Task> tasks = tasksForReport(callerId, role);
        tasks = filterBySelectedUser(tasks, userId);
        tasks = ReportKpiCalculator.countableWorkTasks(tasks);
        List<Task> createdInPeriod = ReportKpiCalculator.createdInRange(tasks, from, to);
        List<Task> completedInPeriod = ReportKpiCalculator.completedInRange(tasks, from, to);
        LocalDateTime periodEnd = to != null ? to : LocalDateTime.now();
        List<Task> backlogAtPeriodEnd = ReportKpiCalculator.backlogAt(tasks, periodEnd);
        tasks = createdInPeriod;
        List<Task> detailTasks = tasks;
        List<Task> deadlineTasks = new ArrayList<>(tasks);
        completedInPeriod.stream()
                .filter(task -> deadlineTasks.stream().noneMatch(existing -> existing.getId().equals(task.getId())))
                .forEach(deadlineTasks::add);
        Map<Long, LocalDateTime> initialDeadlines = resolveInitialDeadlines(deadlineTasks);

        LocalDateTime now = LocalDateTime.now();
        long completed = completedInPeriod.size();
        long doing = tasks.stream().filter(task -> IN_PROGRESS_STATUSES.contains(task.getStatus()))
                .filter(task -> !isOverdue(task, now)).count();
        long pendingReview = tasks.stream()
                .filter(task -> PENDING_REVIEW_STATUSES.contains(task.getStatus()))
                .filter(task -> !isOverdue(task, now)).count();
        long returned = tasks.stream().filter(task -> RETURNED_STATUSES.contains(task.getStatus()))
                .filter(task -> !isOverdue(task, now)).count();
        long cancelled = tasks.stream().filter(task -> CANCELLED_STATUSES.contains(task.getStatus())).count();
        long rejected = tasks.stream().filter(task -> REJECTED_STATUSES.contains(task.getStatus())).count();
        long overdue = backlogAtPeriodEnd.stream().filter(task -> isOverdue(task, periodEnd)).count();
        long notCompleted = tasks.stream()
                .filter(task -> !isCompleted(task) && !isOverdue(task, now) && !isTerminal(task))
                .filter(task -> !IN_PROGRESS_STATUSES.contains(task.getStatus()))
                .filter(task -> !PENDING_REVIEW_STATUSES.contains(task.getStatus()))
                .filter(task -> !RETURNED_STATUSES.contains(task.getStatus()))
                .count();
        List<Map<String, Object>> onTimeTasks = completedInPeriod.stream()
                .filter(task -> task.getDueDate() != null && task.getCompletedAt() != null
                        && !task.getCompletedAt().isAfter(task.getDueDate()))
                .map(task -> taskReportItem(task, initialDeadlines.get(task.getId())))
                .toList();
        List<Map<String, Object>> onTimeInitialDeadlineTasks = completedInPeriod.stream()
                .filter(task -> initialDeadlines.get(task.getId()) != null && task.getCompletedAt() != null
                        && !task.getCompletedAt().isAfter(initialDeadlines.get(task.getId())))
                .map(task -> taskReportItem(task, initialDeadlines.get(task.getId())))
                .toList();
        List<Map<String, Object>> overdueTaskDetails = backlogAtPeriodEnd.stream()
                .filter(task -> isOverdue(task, periodEnd))
                .map(task -> {
                    Map<String, Object> item = taskReportItem(task, initialDeadlines.get(task.getId()));
                    long daysLate = ChronoUnit.DAYS.between(task.getDueDate().toLocalDate(), LocalDate.now());
                    item.put("daysLate", daysLate);
                    item.put("severity", daysLate >= 7 ? "DANGEROUS" : daysLate <= 1 ? "URGENT" : "OVERDUE");
                    return item;
                })
                .toList();

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("total", tasks.size());
        report.put("createdTasks", tasks.size());
        report.put("completedTasksInPeriod", (long) completed);
        report.put("backlogAtPeriodEnd", (long) backlogAtPeriodEnd.size());
        report.put("periodEnd", periodEnd);
        report.put("countMode", "LEAF_OR_STANDALONE");
        report.put("periodSemantics",
                "createdTasks = createdAt trong kỳ; completedTasksInPeriod = completedAt trong kỳ; "
                        + "backlogAtPeriodEnd = chưa hoàn thành tại thời điểm cuối kỳ");
        report.put("newTasks", tasks.stream()
                .filter(task -> Set.of(TaskStatus.TODO, TaskStatus.CONFIRMED, TaskStatus.OPEN,
                        TaskStatus.SCHEDULED, TaskStatus.URGENT).contains(task.getStatus()))
                .count());
        report.put("new", report.get("newTasks"));
        report.put("done", completed);
        report.put("doing", doing);
        report.put("todo", notCompleted);
        report.put("pendingReview", pendingReview);
        report.put("returned", returned);
        report.put("overdue", overdue);
        report.put("cancelled", cancelled);
        report.put("rejected", rejected);
        Double completionRate = ReportKpiCalculator.percentage(completed, tasks.size());
        report.put("completionRate", completionRate);
        report.put("completionRateStatus", ReportKpiCalculator.dataStatus(tasks.size()));
        long completedWithValidDeadline = completedInPeriod.stream()
                .filter(task -> task.getDueDate() != null && task.getCompletedAt() != null)
                .count();
        Double onTimeCompletionRate = ReportKpiCalculator.percentage(onTimeTasks.size(), completedWithValidDeadline);
        report.put("onTimeCompletionRate", onTimeCompletionRate);
        report.put("onTimeCompletionRateStatus", ReportKpiCalculator.dataStatus(completedWithValidDeadline));
        long completedWithInitialDeadline = completedInPeriod.stream()
                .filter(task -> initialDeadlines.get(task.getId()) != null && task.getCompletedAt() != null)
                .count();
        Double onTimeInitialDeadlineRate =
                ReportKpiCalculator.percentage(onTimeInitialDeadlineTasks.size(), completedWithInitialDeadline);
        Double onTimeApprovedDeadlineRate =
                ReportKpiCalculator.percentage(onTimeTasks.size(), completedWithValidDeadline);
        report.put("onTimeInitialDeadlineRate", onTimeInitialDeadlineRate);
        report.put("onTimeInitialDeadlineRateStatus", ReportKpiCalculator.dataStatus(completedWithInitialDeadline));
        report.put("onTimeApprovedDeadlineRate", onTimeApprovedDeadlineRate);
        report.put("onTimeApprovedDeadlineRateStatus", ReportKpiCalculator.dataStatus(completedWithValidDeadline));
        report.put("onTimeInitialDeadlineTasks", onTimeInitialDeadlineTasks.size());
        report.put("onTimeInitialDeadlineTaskDetails", onTimeInitialDeadlineTasks);
        report.put("onTimeApprovedDeadlineTasks", onTimeTasks.size());
        report.put("onTimeApprovedDeadlineTaskDetails", onTimeTasks);
        report.put("onTimeTasks", onTimeTasks);
        report.put("overdueTaskDetails", overdueTaskDetails);
        return report;
    }

    public Map<String, Object> getPerformanceReport(Long userId, LocalDateTime from, LocalDateTime to,
            Long callerId, Role role) {
        if ((role == Role.STAFF || role == Role.REVIEWER) && !callerId.equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ được xem báo cáo hiệu suất cá nhân");
        }
        var user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy nhân viên"));
        List<Task> scopedTasks = tasksForReport(callerId, role);
        if (role == Role.MANAGER && scopedTasks.stream().noneMatch(task -> task.getAssignee() != null
                && task.getAssignee().getId().equals(userId))) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Manager chỉ được xem hiệu suất nhân sự trong bộ phận mình quản lý");
        }
        List<Task> tasks = scopedTasks.stream().filter(task -> task.getAssignee() != null
                && task.getAssignee().getId().equals(userId)).toList();
        if (from != null || to != null) {
            tasks = tasks.stream().filter(task -> inRange(task.getCreatedAt(), from, to)).toList();
        }

        List<Task> completed = tasks.stream().filter(this::isCompleted).toList();
        Map<Long, LocalDateTime> initialDeadlines = resolveInitialDeadlines(tasks);

        // Đúng hạn: hoàn thành trước hoặc đúng dueDate
        long onTimeTasks = completed.stream()
                .filter(task -> task.getCompletedAt() != null && task.getDueDate() != null
                        && !task.getCompletedAt().isAfter(task.getDueDate()))
                .count();
        // Trễ hạn: hoàn thành nhưng sau dueDate (hoặc chưa hoàn thành mà đã quá hạn)
        long lateTasks = tasks.stream()
                .filter(task -> {
                    if (task.getDueDate() == null) return false;
                    if (isCompleted(task)) {
                        return task.getCompletedAt() != null && task.getCompletedAt().isAfter(task.getDueDate());
                    }
                    // Chưa hoàn thành + đã quá hạn
                    return task.getDueDate().isBefore(LocalDateTime.now());
                })
                .count();
        // Bị trả lại (có ít nhất 1 lần status = RETURNED)
        long returnedTasks = tasks.stream()
                .filter(task -> task.getStatus() == com.qnu.workmanagement.model.enums.TaskStatus.RETURNED)
                .count();

        List<TicketRating> ratings = ratingRepository.findAll().stream()
                .filter(rating -> rating.getTask().getAssignee() != null
                        && rating.getTask().getAssignee().getId().equals(userId)
                        && inRange(rating.getCreatedAt(), from, to))
                .toList();
        Map<String, Object> report = new LinkedHashMap<>();
        report.put("userId", userId);
        report.put("userName", user.getFullName());
        report.put("totalTasks", tasks.size());
        report.put("assignedTasks", tasks.size());
        report.put("completedTasks", completed.size());
        report.put("onTimeTasks", onTimeTasks);
        report.put("lateTasks", lateTasks);
        report.put("returnedTasks", tasks.stream()
                .filter(task -> RETURNED_STATUSES.contains(task.getStatus()))
                .count());
        List<Task> completedWithDueDate = completed.stream()
                .filter(task -> task.getDueDate() != null)
                .filter(task -> task.getCompletedAt() != null)
                .toList();
        report.put("onTimeCompletionRate",
                percentage(onTimeTasks, completedWithDueDate.size()));
        long completedWithInitialDeadline = completed.stream()
                .filter(task -> task.getCompletedAt() != null && initialDeadlines.get(task.getId()) != null)
                .count();
        long onTimeInitialDeadlineTasks = completed.stream()
                .filter(task -> task.getCompletedAt() != null && initialDeadlines.get(task.getId()) != null)
                .filter(task -> !task.getCompletedAt().isAfter(initialDeadlines.get(task.getId())))
                .count();
        report.put("onTimeInitialDeadlineRate",
                percentage(onTimeInitialDeadlineTasks, completedWithInitialDeadline));
        report.put("onTimeApprovedDeadlineRate",
                percentage(onTimeTasks, completedWithDueDate.size()));
        report.put("onTimeInitialDeadlineTasks", onTimeInitialDeadlineTasks);
        report.put("onTimeApprovedDeadlineTasks", onTimeTasks);
        report.put("activeTaskCount", tasks.stream().filter(task -> !isTerminal(task)).count());
        report.put("averageProcessingHours", averageDurationHours(completed));
        report.put("averageProcessingTimeHours", averageDurationHours(completed));
        report.put("averagePauseHours", ReportKpiCalculator.averagePauseHours(completed));
        report.put("averagePauseHoursStatus",
                completed.stream().anyMatch(task -> task.getPausedMinutes() != null && task.getPausedMinutes() > 0)
                        ? "SUFFICIENT" : "INSUFFICIENT");
        report.put("overdueTaskCount", lateTasks);
        report.put("overdueTasks", lateTasks);
        report.put("averageRating", averageRating(ratings));
        report.put("ratingCount", ratings.size());
        return report;
    }

    public Map<String, Object> getSLAReport(LocalDateTime from, LocalDateTime to, Long userId,
            Long callerId, Role role) {
        List<Task> tasks = ReportKpiCalculator.countableWorkTasks(
                filterBySelectedUser(tasksForReport(callerId, role), userId)).stream()
                .filter(task -> task.getSlaDeadline() != null)
                .toList();
        LocalDateTime periodEnd = to != null ? to : LocalDateTime.now();
        List<Task> completedInPeriod = ReportKpiCalculator.completedInRange(tasks, from, to);
        long completed = completedInPeriod.size();
        long onTime = completedInPeriod.stream().filter(task -> isCompleted(task)
                && task.getCompletedAt() != null && !task.getCompletedAt().isAfter(task.getSlaDeadline()))
                .count();
        long backlog = ReportKpiCalculator.backlogAt(tasks, periodEnd).size();
        List<Map<String, Object>> violations = tasks.stream()
                .filter(task -> task.getSlaStatus() == SlaStatus.OVERDUE)
                .map(task -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("taskId", task.getId());
                    item.put("taskCode", task.getCode());
                    item.put("title", task.getTitle());
                    item.put("taskType", task.getTaskType());
                    item.put("slaDeadline", task.getSlaDeadline());
                    item.put("assigneeName", task.getAssignee() != null ? task.getAssignee().getFullName() : null);
                    return item;
                })
                .toList();

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("totalTasks", tasks.size());
        report.put("completedTasks", completed);
        report.put("onTimeTasks", onTime);
        report.put("overdueTasks", violations.size());
        report.put("backlogAtPeriodEnd", backlog);
        Double slaRate = ReportKpiCalculator.percentage(onTime, completed);
        report.put("slaRate", slaRate == null ? 0.0 : slaRate);
        report.put("slaRateStatus", ReportKpiCalculator.dataStatus(completed));
        report.put("completedTasksInPeriod", completed);
        report.put("periodSemantics",
                "completedTasks = completedAt trong kỳ; overdueTasks = trạng thái SLA quá hạn");
        report.put("violations", violations);
        return report;
    }

    private List<Task> filterBySelectedUser(List<Task> tasks, Long userId) {
        if (userId == null) {
            return tasks;
        }
        var selectedUser = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người dùng"));
        if (selectedUser.getRole() == Role.MANAGER) {
            String managerDept = selectedUser.getDepartment() != null
                    ? selectedUser.getDepartment().trim()
                    : "";
            return tasks.stream()
                    .filter(task -> (task.getAssignee() != null && task.getAssignee().getId().equals(userId))
                            || (task.getSupervisor() != null && task.getSupervisor().getId().equals(userId))
                            || (task.getCreator() != null && task.getCreator().getId().equals(userId))
                            || (!managerDept.isEmpty() && task.getDepartment() != null
                                    && managerDept.equalsIgnoreCase(task.getDepartment().trim())))
                    .toList();
        }
        return tasks.stream()
                .filter(task -> task.getAssignee() != null && task.getAssignee().getId().equals(userId))
                .toList();
    }

    public Map<String, Long> getTaskTypeReport(Long callerId, Role role) {
        List<Task> tasks = tasksForReport(callerId, role);
        Map<String, Long> report = new LinkedHashMap<>();
        for (TaskType type : TaskType.values()) {
            report.put(type.name(), tasks.stream().filter(task -> task.getTaskType() == type).count());
        }
        return report;
    }

    public Map<String, TaskTypeOutcomeReportDTO> getTaskTypeOutcomeReport(Long callerId, Role role) {
        List<Task> tasks = tasksForReport(callerId, role);
        Map<String, TaskTypeOutcomeReportDTO> report = new LinkedHashMap<>();
        LocalDateTime now = LocalDateTime.now();
        for (TaskType type : TaskType.values()) {
            List<Task> typedTasks = tasks.stream()
                    .filter(task -> task.getTaskType() == type)
                    .toList();
            Map<String, Long> byStatus = new LinkedHashMap<>();
            for (TaskStatus status : TaskStatus.values()) {
                byStatus.put(status.name(), typedTasks.stream()
                        .filter(task -> task.getStatus() == status)
                        .count());
            }
            long completed = typedTasks.stream().filter(this::isCompleted).count();
            long overdue = typedTasks.stream()
                    .filter(task -> !isTerminal(task))
                    .filter(task -> task.getDueDate() != null && task.getDueDate().isBefore(now))
                    .count();
            report.put(type.name(), new TaskTypeOutcomeReportDTO(
                    typedTasks.size(), completed, overdue, byStatus));
        }
        return report;
    }

    public Map<String, Object> getProgressAnalysis(LocalDateTime from, LocalDateTime to,
            String department, TaskType taskType, Long callerId, Role role) {
        LocalDateTime periodEnd = to != null ? to : LocalDateTime.now();
        List<Task> tasks = tasksForReport(callerId, role).stream()
                .filter(task -> department == null || department.isBlank()
                        || ((task.getDepartment() != null
                                && task.getDepartment().equalsIgnoreCase(department.trim()))
                        || (task.getAssignee() != null
                                && task.getAssignee().getDepartment() != null
                                && task.getAssignee().getDepartment().equalsIgnoreCase(department.trim())))
                )
                .filter(task -> taskType == null || task.getTaskType() == taskType)
                .filter(task -> (from == null && to == null)
                        || inRange(task.getCreatedAt(), from, to))
                .toList();

        List<Task> pauseTasks = tasks.stream()
                .filter(task -> task.getStatus() == TaskStatus.ON_HOLD
                        || (task.getPausedMinutes() != null && task.getPausedMinutes() > 0))
                .toList();
        long pausedMinutes = pauseTasks.stream()
                .mapToLong(task -> task.getPausedMinutes() == null ? 0L : task.getPausedMinutes())
                .sum();
        long pauseCount = pauseTasks.size();

        Map<String, Long> delayReasons = tasks.stream()
                .filter(task -> task.getDelayReasonCategory() != null)
                .collect(Collectors.groupingBy(
                        task -> task.getDelayReasonCategory().name(),
                        LinkedHashMap::new,
                        Collectors.counting()));
        Map<String, Long> delayNature = tasks.stream()
                .filter(task -> task.getDelayNature() != null)
                .collect(Collectors.groupingBy(
                        task -> task.getDelayNature().name(),
                        LinkedHashMap::new,
                        Collectors.counting()));

        List<com.qnu.workmanagement.model.entity.TaskDeadlineExtension> extensions =
                tasks.isEmpty() ? List.of()
                        : deadlineExtensionRepository.findByTaskIdInOrderByCreatedAtDesc(
                                tasks.stream().map(Task::getId).toList());
        List<com.qnu.workmanagement.model.entity.TaskDeadlineExtension> periodExtensions =
                extensions.stream()
                        .filter(extension -> inRange(extension.getCreatedAt(), from, to))
                        .toList();
        long approvedExtensions = periodExtensions.stream()
                .filter(extension -> extension.getStatus() ==
                        com.qnu.workmanagement.model.enums.DeadlineExtensionStatus.APPROVED)
                .count();

        List<Task> backlog = ReportKpiCalculator.backlogAt(tasks, periodEnd);
        List<Task> overdue = backlog.stream()
                .filter(task -> isOverdue(task, periodEnd))
                .toList();
        List<Task> waitingReview = backlog.stream()
                .filter(task -> PENDING_REVIEW_STATUSES.contains(task.getStatus()))
                .toList();
        List<Task> returned = backlog.stream()
                .filter(task -> RETURNED_STATUSES.contains(task.getStatus()))
                .toList();
        List<Task> onHold = backlog.stream()
                .filter(task -> task.getStatus() == TaskStatus.ON_HOLD)
                .toList();

        List<Map<String, Object>> delayTaskDetails = tasks.stream()
                .filter(task -> task.getDelayReasonCategory() != null
                        || task.getDelayNature() != null
                        || task.getHoldReason() != null)
                .limit(100)
                .map(task -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("taskId", task.getId());
                    item.put("taskCode", task.getCode());
                    item.put("title", task.getTitle());
                    item.put("department", task.getDepartment());
                    item.put("taskType", task.getTaskType());
                    item.put("delayReasonCategory", task.getDelayReasonCategory());
                    item.put("delayNature", task.getDelayNature());
                    item.put("delayReason", task.getDelayReason());
                    item.put("holdReason", task.getHoldReason());
                    item.put("pausedMinutes", task.getPausedMinutes());
                    return item;
                }).toList();

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("from", from);
        report.put("to", to);
        report.put("department", department);
        report.put("taskType", taskType);
        report.put("backlogCount", (long) backlog.size());
        report.put("overdueCount", (long) overdue.size());
        report.put("waitingReviewCount", (long) waitingReview.size());
        report.put("returnedCount", (long) returned.size());
        report.put("onHoldCount", (long) onHold.size());
        report.put("pauseTaskCount", pauseCount);
        report.put("pausedMinutesTotal", pausedMinutes);
        report.put("pausedHoursTotal", pausedMinutes / 60.0);
        report.put("averagePausedHours",
                pauseCount == 0 ? null : pausedMinutes / 60.0 / pauseCount);
        report.put("averagePausedHoursStatus",
                pauseCount == 0 ? "INSUFFICIENT" : "SUFFICIENT");
        report.put("extensionRequestCount", (long) periodExtensions.size());
        report.put("approvedExtensionCount", approvedExtensions);
        report.put("delayReasons", delayReasons);
        report.put("delayNature", delayNature);
        report.put("delayTaskDetails", delayTaskDetails);
        report.put("backlogTasks", backlog.stream().limit(100).map(task ->
                taskReportItem(task, resolveInitialDeadlines(List.of(task)).get(task.getId()))).toList());
        report.put("countMode", "LEAF_OR_STANDALONE");
        return report;
    }

    public Map<String, Object> getTicketIssueAnalysis(LocalDateTime from, LocalDateTime to,
            String department, Long callerId, Role role) {
        List<Task> scopedTasks = tasksForReport(callerId, role).stream()
                .filter(task -> matchesDepartment(task, department))
                .toList();
        List<Task> supportTasks = scopedTasks.stream()
                .filter(task -> task.getTaskType() == TaskType.SUPPORT)
                .filter(task -> (from == null && to == null)
                        || inRange(task.getCreatedAt(), from, to))
                .toList();
        Set<Long> supportTaskIds = supportTasks.stream().map(Task::getId).collect(Collectors.toSet());
        Set<Long> scopedTaskIds = scopedTasks.stream().map(Task::getId).collect(Collectors.toSet());

        long processingTickets = supportTasks.stream()
                .filter(task -> Set.of(TaskStatus.OPEN, TaskStatus.IN_PROGRESS,
                        TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW).contains(task.getStatus()))
                .count();
        long resolvedTickets = supportTasks.stream()
                .filter(task -> Set.of(TaskStatus.RESOLVED, TaskStatus.CLOSED).contains(task.getStatus()))
                .count();
        long overdueTickets = supportTasks.stream()
                .filter(task -> isOverdue(task, LocalDateTime.now()))
                .count();

        List<TicketRating> ratings = ratingRepository.findAll().stream()
                .filter(rating -> supportTaskIds.contains(rating.getTask().getId()))
                .filter(rating -> (from == null && to == null)
                        || inRange(rating.getCreatedAt(), from, to))
                .toList();

        List<com.qnu.workmanagement.model.entity.TaskIssue> issues =
                issueRepository.findAllByOrderByDiscoveredAtDesc().stream()
                        .filter(issue -> scopedTaskIds.contains(issue.getTask().getId()))
                        .filter(issue -> (from == null && to == null)
                                || inRange(issue.getDiscoveredAt(), from, to))
                        .toList();
        long openIssues = issues.stream()
                .filter(issue -> Set.of(com.qnu.workmanagement.model.enums.TaskIssueStatus.OPEN,
                        com.qnu.workmanagement.model.enums.TaskIssueStatus.IN_PROGRESS,
                        com.qnu.workmanagement.model.enums.TaskIssueStatus.REOPENED)
                        .contains(issue.getStatus()))
                .count();
        long closedIssues = issues.stream()
                .filter(issue -> Set.of(com.qnu.workmanagement.model.enums.TaskIssueStatus.RESOLVED,
                        com.qnu.workmanagement.model.enums.TaskIssueStatus.CLOSED)
                        .contains(issue.getStatus()))
                .count();

        Map<String, Long> issueCauses = issues.stream()
                .map(com.qnu.workmanagement.model.entity.TaskIssue::getRootCause)
                .filter(this::hasText)
                .collect(Collectors.groupingBy(String::trim,
                        LinkedHashMap::new, Collectors.counting()));
        long repeatedIssues = issues.stream()
                .filter(issue -> issue.getStatus() == com.qnu.workmanagement.model.enums.TaskIssueStatus.REOPENED
                        || issue.getStatus() == com.qnu.workmanagement.model.enums.TaskIssueStatus.RESOLVED
                        && issue.getResolvedAt() != null)
                .count();
        long lessonCount = lessonRepository.findAll().stream()
                .filter(lesson -> issues.stream()
                        .anyMatch(issue -> issue.getId().equals(lesson.getIssue().getId())))
                .count();

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("ticketCount", (long) supportTasks.size());
        report.put("processingTickets", processingTickets);
        report.put("resolvedTickets", resolvedTickets);
        report.put("overdueTickets", overdueTickets);
        report.put("averageRating", averageRating(ratings));
        report.put("ratingCount", ratings.size());
        report.put("issueCount", (long) issues.size());
        report.put("openIssues", openIssues);
        report.put("closedIssues", closedIssues);
        report.put("repeatedIssues", repeatedIssues);
        report.put("lessonCount", lessonCount);
        report.put("issueCauses", issueCauses);
        report.put("countMode", "DISTINCT_TASK_AND_ISSUE");
        return report;
    }

    public Map<String, Object> getSupportReport(Long callerId, Role role) {
        List<Task> supportTasks = tasksForReport(callerId, role).stream()
                .filter(task -> task.getTaskType() == TaskType.SUPPORT).toList();
        Set<Long> supportTaskIds = supportTasks.stream().map(Task::getId).collect(Collectors.toSet());
        List<TicketRating> ratings = ratingRepository.findAll().stream()
                .filter(rating -> supportTaskIds.contains(rating.getTask().getId()))
                .toList();
        Map<Long, List<TicketRating>> ratingsByTask = ratings.stream()
                .collect(Collectors.groupingBy(rating -> rating.getTask().getId()));
        Map<String, List<Task>> byCategory = supportTasks.stream().collect(Collectors.groupingBy(
                task -> task.getCategory() != null ? task.getCategory().getName() : "Chưa phân loại",
                LinkedHashMap::new, Collectors.toList()));
        List<Map<String, Object>> categories = byCategory.entrySet().stream().map(entry -> {
            List<TicketRating> categoryRatings = entry.getValue().stream()
                    .flatMap(task -> ratingsByTask.getOrDefault(task.getId(), List.of()).stream()).toList();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("category", entry.getKey());
            item.put("ticketCount", entry.getValue().size());
            item.put("averageRating", averageRating(categoryRatings));
            item.put("ratingCount", categoryRatings.size());
            return item;
        }).toList();

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("ticketCount", supportTasks.size());
        report.put("averageRating", averageRating(ratings));
        report.put("ratingCount", ratings.size());
        report.put("byCategory", categories);
        return report;
    }

    public List<Map<String, Object>> getWorkloadReport(Long callerId, Role role) {
        return getWorkloadReport(null, null, null, null, callerId, role);
    }

    public List<Map<String, Object>> getWorkloadReport(LocalDateTime from, LocalDateTime to,
            String department, TaskType taskType, Long callerId, Role role) {
        List<Task> scopedTasks = tasksForReport(callerId, role).stream()
                .filter(task -> matchesDepartment(task, department))
                .filter(task -> taskType == null || task.getTaskType() == taskType)
                .filter(task -> task.getCreatedAt() == null
                        || (from == null && to == null)
                        || inRange(task.getCreatedAt(), from, to))
                .toList();
        Map<Long, User> workloadUsers = new LinkedHashMap<>();
        for (Task task : scopedTasks) {
            if (task.getAssignee() != null) {
                workloadUsers.put(task.getAssignee().getId(), task.getAssignee());
            }
            if (task.getAssignedReviewer() != null) {
                workloadUsers.put(task.getAssignedReviewer().getId(), task.getAssignedReviewer());
            }
        }
        LocalDateTime now = LocalDateTime.now();
        return workloadUsers.values().stream()
                .map(person -> {
                    List<Task> assignedTasks = scopedTasks.stream()
                            .filter(task -> task.getAssignee() != null
                                    && task.getAssignee().getId().equals(person.getId()))
                            .filter(task -> !isTerminal(task))
                            .toList();
                    List<Task> reviewTasks = scopedTasks.stream()
                            .filter(task -> task.getAssignedReviewer() != null
                                    && task.getAssignedReviewer().getId().equals(person.getId()))
                            .filter(task -> !isTerminal(task))
                            .toList();
                    List<Task> allAssignedTasks = scopedTasks.stream()
                            .filter(task -> task.getAssignee() != null
                                    && task.getAssignee().getId().equals(person.getId()))
                            .toList();
                    List<Task> allReviewTasks = scopedTasks.stream()
                            .filter(task -> task.getAssignedReviewer() != null
                                    && task.getAssignedReviewer().getId().equals(person.getId()))
                            .toList();
                    boolean isReviewer = person.getRole() == Role.REVIEWER;
                    List<Task> workloadTasks = isReviewer ? reviewTasks : assignedTasks;
                    List<Task> activeTasks = workloadTasks.stream()
                            .filter(task -> isReviewer
                                    || (task.getAssignmentResponseStatus() != TaskAssignmentStatus.PENDING
                                            && task.getAssignmentResponseStatus() != TaskAssignmentStatus.DECLINED))
                            .filter(task -> !isReviewer
                                    || (task.getReviewerAssignmentResponseStatus() != TaskAssignmentStatus.PENDING
                                            && task.getReviewerAssignmentResponseStatus() != TaskAssignmentStatus.DECLINED))
                            .toList();
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("userId", person.getId());
                    item.put("fullName", person.getFullName());
                    item.put("role", person.getRole());
                    item.put("department", person.getDepartment());
                    item.put("activeTaskCount", activeTasks.size());
                    item.put("assignedTaskCount", allAssignedTasks.size());
                    item.put("completedTaskCount", (isReviewer ? allReviewTasks : allAssignedTasks).stream()
                            .filter(this::isCompleted)
                            .count());
                    item.put("waitingReviewCount", (isReviewer ? allReviewTasks : allAssignedTasks).stream()
                            .filter(task -> PENDING_REVIEW_STATUSES.contains(task.getStatus()))
                            .count());
                    item.put("returnedTaskCount", (isReviewer ? allReviewTasks : allAssignedTasks).stream()
                            .filter(task -> RETURNED_STATUSES.contains(task.getStatus()))
                            .count());
                    item.put("onHoldTaskCount", (isReviewer ? allReviewTasks : allAssignedTasks).stream()
                            .filter(task -> task.getStatus() == TaskStatus.ON_HOLD)
                            .count());
                    List<Task> personCompletedTasks = (isReviewer ? allReviewTasks : allAssignedTasks).stream()
                            .filter(this::isCompleted)
                            .filter(task -> (from == null && to == null)
                                    || inRange(task.getCompletedAt(), from, to))
                            .toList();
                    long completedWithDeadline = personCompletedTasks.stream()
                            .filter(task -> task.getCompletedAt() != null && task.getDueDate() != null)
                            .count();
                    long completedOnTime = personCompletedTasks.stream()
                            .filter(task -> task.getCompletedAt() != null && task.getDueDate() != null
                                    && !task.getCompletedAt().isAfter(task.getDueDate()))
                            .count();
                    item.put("onTimeCompletionRate",
                            ReportKpiCalculator.percentage(completedOnTime, completedWithDeadline));
                    item.put("onTimeCompletionRateStatus",
                            ReportKpiCalculator.dataStatus(completedWithDeadline));
                    item.put("averageProcessingHours",
                            ReportKpiCalculator.averageProcessingHours(personCompletedTasks));
                    item.put("pendingAcceptanceCount", workloadTasks.stream()
                            .filter(task -> (isReviewer
                                    ? task.getReviewerAssignmentResponseStatus()
                                    : task.getAssignmentResponseStatus()) == TaskAssignmentStatus.PENDING)
                            .count());
                    item.put("declinedAcceptanceCount", workloadTasks.stream()
                            .filter(task -> (isReviewer
                                    ? task.getReviewerAssignmentResponseStatus()
                                    : task.getAssignmentResponseStatus()) == TaskAssignmentStatus.DECLINED)
                            .count());
                    item.put("overdueTaskCount", (isReviewer ? reviewTasks : assignedTasks).stream()
                            .filter(task -> task.getDueDate() != null
                                    && task.getDueDate().isBefore(now))
                            .count());
                    item.put("reviewTaskCount", isReviewer ? activeTasks.size()
                            : reviewTasks.stream()
                                    .filter(task -> task.getReviewerAssignmentResponseStatus()
                                            != TaskAssignmentStatus.PENDING
                                            && task.getReviewerAssignmentResponseStatus()
                                                    != TaskAssignmentStatus.DECLINED)
                                    .count());
                    item.put("reviewOverdueTaskCount", reviewTasks.stream()
                            .filter(task -> task.getDueDate() != null
                                    && task.getDueDate().isBefore(now))
                            .count());
                    return item;
                })
                .filter(item -> item.get("role") != Role.ADMIN)
                .sorted(Comparator.comparing(item -> (String) item.get("fullName"),
                        String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    public List<Map<String, Object>> getDepartmentReport(Long callerId, Role role) {
        return getDepartmentReport(null, null, callerId, role);
    }

    public List<Map<String, Object>> getDepartmentReport(LocalDateTime from, LocalDateTime to,
            Long callerId, Role role) {
        List<Task> scopedTasks = tasksForReport(callerId, role);
        if (from != null || to != null) {
            scopedTasks = scopedTasks.stream()
                    .filter(task -> inRange(task.getCreatedAt(), from, to))
                    .toList();
        }
        LocalDateTime now = LocalDateTime.now();
        Map<String, List<Task>> byDepartment = scopedTasks.stream()
                .collect(Collectors.groupingBy(task -> {
                    if (task.getDepartment() != null && !task.getDepartment().trim().isEmpty()) {
                        return task.getDepartment().trim();
                    }
                    return task.getAssignee() != null
                            && task.getAssignee().getDepartment() != null
                            && !task.getAssignee().getDepartment().trim().isEmpty()
                            ? task.getAssignee().getDepartment().trim()
                            : "Chưa phân công";
                }, LinkedHashMap::new, Collectors.toList()));

        return byDepartment.entrySet().stream().map(entry -> {
            List<Task> departmentTasks = entry.getValue();
            long completed = departmentTasks.stream().filter(this::isCompleted).count();
            long overdue = departmentTasks.stream().filter(task -> isOverdue(task, now)).count();
            long active = departmentTasks.stream().filter(task -> !isTerminal(task)).count();
            long waitingReview = departmentTasks.stream()
                    .filter(task -> PENDING_REVIEW_STATUSES.contains(task.getStatus())).count();
            long returned = departmentTasks.stream()
                    .filter(task -> RETURNED_STATUSES.contains(task.getStatus())).count();
            List<Task> completedTasks = departmentTasks.stream()
                    .filter(this::isCompleted)
                    .filter(task -> task.getCompletedAt() != null)
                    .toList();
            long completedWithDeadline = completedTasks.stream()
                    .filter(task -> task.getDueDate() != null).count();
            long completedOnTime = completedTasks.stream()
                    .filter(task -> task.getDueDate() != null
                            && !task.getCompletedAt().isAfter(task.getDueDate())).count();
            Map<String, Long> categoryCounts = departmentTasks.stream()
                    .collect(Collectors.groupingBy(task -> task.getCategory() != null
                            ? task.getCategory().getName() : "Chưa phân loại", Collectors.counting()));
            String topArea = categoryCounts.entrySet().stream()
                    .max(Comparator.comparingLong(Map.Entry::getValue))
                    .map(Map.Entry::getKey)
                    .orElse("Chưa phân loại");

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("department", entry.getKey());
            item.put("totalTasks", departmentTasks.size());
            item.put("completedTasks", completed);
            item.put("completionRate", percentage(completed, departmentTasks.size()));
            item.put("overdueTasks", overdue);
            item.put("overdueRate", percentage(overdue, departmentTasks.size()));
            item.put("activeTasks", active);
            item.put("waitingReviewTasks", waitingReview);
            item.put("returnedTasks", returned);
            item.put("onTimeCompletionRate",
                    ReportKpiCalculator.percentage(completedOnTime, completedWithDeadline));
            item.put("onTimeCompletionRateStatus",
                    ReportKpiCalculator.dataStatus(completedWithDeadline));
            item.put("averageProcessingHours",
                    ReportKpiCalculator.averageProcessingHours(completedTasks));
            item.put("supportTasks", departmentTasks.stream()
                    .filter(task -> task.getTaskType() == TaskType.SUPPORT).count());
            item.put("maintenanceTasks", departmentTasks.stream()
                    .filter(task -> task.getTaskType() == TaskType.MAINTENANCE).count());
            item.put("topArea", topArea);
            item.put("topAreaTaskCount", categoryCounts.getOrDefault(topArea, 0L));
            return item;
        }).sorted(Comparator.comparing(item -> (String) item.get("department"),
                String.CASE_INSENSITIVE_ORDER)).toList();
    }

    public List<Map<String, Object>> getTimeSeriesReport(String granularity,
            Long callerId, Role role) {
        return getTimeSeriesReport(null, null, granularity, callerId, role);
    }

    public List<Map<String, Object>> getTimeSeriesReport(LocalDateTime from, LocalDateTime to,
            String granularity, Long callerId, Role role) {
        List<Task> scopedTasks = ReportKpiCalculator.countableWorkTasks(tasksForReport(callerId, role));
        String mode = granularity == null ? "month" : granularity.toLowerCase(Locale.ROOT);
        Map<String, List<Task>> buckets = scopedTasks.stream()
                .filter(task -> task.getCreatedAt() != null)
                .filter(task -> inRange(task.getCreatedAt(), from, to))
                .collect(Collectors.groupingBy(task -> timeBucket(task.getCreatedAt(), mode),
                        LinkedHashMap::new, Collectors.toList()));

        return buckets.entrySet().stream().sorted(Map.Entry.comparingByKey()).map(entry -> {
            List<Task> periodTasks = entry.getValue();
            LocalDateTime[] bounds = timeBucketBounds(entry.getKey(), mode);
            long completed = ReportKpiCalculator.completedInRange(scopedTasks, bounds[0], bounds[1]).size();
            long backlog = ReportKpiCalculator.backlogAt(scopedTasks, bounds[1]).size();
            long overdue = periodTasks.stream()
                    .filter(task -> isOverdue(task, LocalDateTime.now()))
                    .count();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("period", entry.getKey());
            item.put("totalTasks", periodTasks.size());
            item.put("createdTasks", periodTasks.size());
            item.put("completedTasksInPeriod", completed);
            item.put("backlogAtPeriodEnd", backlog);
            item.put("completedTasks", completed);
            item.put("completionRate", percentage(completed, periodTasks.size()));
            item.put("overdueTasks", overdue);
            item.put("overdueRate", percentage(overdue, periodTasks.size()));
            item.put("activeTasks", periodTasks.stream().filter(task -> !isTerminal(task)).count());
            return item;
        }).toList();
    }

    public Map<String, String> getFormulaDefinitions() {
        Map<String, String> formulas = new LinkedHashMap<>();
        formulas.put("countMode", "Đếm công việc lá hoặc công việc độc lập; không cộng cha và con trong cùng một KPI");
        formulas.put("createdTasks", "Công việc phát sinh trong kỳ: createdAt nằm trong khoảng from/to");
        formulas.put("completedTasks", "Công việc hoàn thành trong kỳ: completedAt nằm trong khoảng from/to");
        formulas.put("backlogAtPeriodEnd", "Công việc tồn đọng: createdAt <= thời điểm cuối kỳ, chưa completedAt trước/sau cuối kỳ và không ở trạng thái kết thúc");
        formulas.put("completionRate", "Số công việc hoàn thành trong kỳ / số công việc phát sinh trong kỳ có mẫu số hợp lệ x 100");
        formulas.put("onTimeCompletionRate",
                "Số công việc hoàn thành trong kỳ không sau dueDate / tổng công việc hoàn thành trong kỳ có dueDate và completedAt hợp lệ x 100");
        formulas.put("onTimeInitialDeadlineRate",
                "Số công việc hoàn thành không sau hạn ban đầu / số công việc hoàn thành có hạn ban đầu");
        formulas.put("onTimeApprovedDeadlineRate",
                "Số công việc hoàn thành không sau hạn hiện tại đã được duyệt / số công việc hoàn thành có hạn hiện tại");
        formulas.put("overdueRate", "Số công việc tồn đọng tại thời điểm cuối kỳ và dueDate < thời điểm đó / tổng công việc đang có hiệu lực trong phạm vi x 100");
        formulas.put("averageProcessingHours",
                "Trung bình Duration(completedAt - createdAt), chỉ tính công việc hoàn thành có cả createdAt và completedAt, đơn vị giờ");
        return formulas;
    }

    private LocalDateTime[] timeBucketBounds(String period, String granularity) {
        if ("day".equals(granularity)) {
            LocalDate date = LocalDate.parse(period, DateTimeFormatter.ISO_LOCAL_DATE);
            return new LocalDateTime[]{
                    date.atStartOfDay(),
                    date.plusDays(1).atStartOfDay().minusNanos(1)
            };
        }
        if ("quarter".equals(granularity)) {
            int separator = period.indexOf("-Q");
            int year = Integer.parseInt(period.substring(0, separator));
            int quarter = Integer.parseInt(period.substring(separator + 2));
            LocalDateTime start = LocalDateTime.of(year, (quarter - 1) * 3 + 1, 1, 0, 0);
            return new LocalDateTime[]{start, start.plusMonths(3).minusNanos(1)};
        }
        if ("year".equals(granularity)) {
            int year = Integer.parseInt(period);
            return new LocalDateTime[]{
                    LocalDateTime.of(year, 1, 1, 0, 0),
                    LocalDateTime.of(year + 1, 1, 1, 0, 0).minusNanos(1)
            };
        }
        int separator = period.indexOf('-');
        int year = Integer.parseInt(period.substring(0, separator));
        int month = Integer.parseInt(period.substring(separator + 1));
        LocalDateTime start = LocalDateTime.of(year, month, 1, 0, 0);
        return new LocalDateTime[]{start, start.plusMonths(1).minusNanos(1)};
    }

    private String timeBucket(LocalDateTime value, String granularity) {
        return switch (granularity) {
            case "day" -> value.toLocalDate().format(DateTimeFormatter.ISO_LOCAL_DATE);
            case "quarter" -> value.getYear() + "-Q" + ((value.getMonthValue() - 1) / 3 + 1);
            case "year" -> String.valueOf(value.getYear());
            default -> value.getYear() + "-" + String.format("%02d", value.getMonthValue());
        };
    }

    private List<Task> tasksForReport(Long callerId, Role role) {
        if (role == Role.MANAGER) {
            String managerDepartment = userRepository.findById(callerId)
                    .map(User::getDepartment)
                    .map(String::trim)
                    .filter(dept -> !dept.isEmpty())
                    .orElse(null);
            List<Task> scoped = managerDepartment != null
                    ? taskRepository.findTasksInManagerScope(callerId, managerDepartment)
                    : taskRepository.findTasksInManagerScope(callerId);
            List<Task> scopedTasks = scoped.stream()
                    .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                    .toList();
            return ReportKpiCalculator.countableWorkTasks(scopedTasks);
        }
        if (role == Role.STAFF) {
            List<Task> scopedTasks = java.util.stream.Stream.concat(
                    taskRepository.findByAssigneeIdAndArchivedFalse(callerId).stream(),
                    taskRepository.findByCreatorId(callerId).stream())
                    .distinct()
                    .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                    .toList();
            return ReportKpiCalculator.countableWorkTasks(scopedTasks);
        }
        if (role == Role.REVIEWER) {
            return ReportKpiCalculator.countableWorkTasks(
                    taskRepository.findByAssigneeIdAndArchivedFalse(callerId).stream()
                            .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                            .toList());
        }
        List<Task> scopedTasks = taskRepository.findAll().stream()
                .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                .toList();
        return ReportKpiCalculator.countableWorkTasks(scopedTasks);
    }

    private Map<String, Object> taskReportItem(Task task, LocalDateTime initialDeadline) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("taskId", task.getId());
        item.put("taskCode", task.getCode());
        item.put("title", task.getTitle());
        item.put("assigneeName", task.getAssignee() != null ? task.getAssignee().getUsername() : null);
        item.put("completedAt", task.getCompletedAt());
        item.put("deadline", task.getDueDate());
        item.put("initialDeadline", initialDeadline);
        item.put("approvedDeadline", task.getDueDate());
        return item;
    }

    private Map<Long, LocalDateTime> resolveInitialDeadlines(List<Task> tasks) {
        if (tasks.isEmpty()) {
            return Map.of();
        }
        Map<Long, LocalDateTime> firstRecordedDeadlines = deadlineExtensionRepository
                .findByTaskIdInOrderByCreatedAtDesc(tasks.stream().map(Task::getId).toList()).stream()
                .filter(extension -> extension.getPreviousDueDate() != null)
                .collect(Collectors.groupingBy(extension -> extension.getTask().getId(),
                        Collectors.collectingAndThen(
                                Collectors.minBy(Comparator.comparing(
                                        extension -> extension.getCreatedAt(),
                                        Comparator.nullsLast(Comparator.naturalOrder()))),
                                result -> result.map(extension -> extension.getPreviousDueDate()).orElse(null))));
        Map<Long, LocalDateTime> resolved = new HashMap<>(firstRecordedDeadlines);
        tasks.forEach(task -> {
            LocalDateTime initialDeadline = task.getInitialDueDate() != null
                    ? task.getInitialDueDate()
                    : firstRecordedDeadlines.getOrDefault(task.getId(), task.getDueDate());
            if (initialDeadline != null) {
                resolved.put(task.getId(), initialDeadline);
            }
        });
        return resolved;
    }

    private List<Task> filterCreatedBetween(List<Task> tasks, LocalDateTime from, LocalDateTime to) {
        if (from == null && to == null) {
            return tasks;
        }
        return tasks.stream().filter(task -> inRange(task.getCreatedAt(), from, to)).toList();
    }

    private boolean inRange(LocalDateTime value, LocalDateTime from, LocalDateTime to) {
        return value != null && (from == null || !value.isBefore(from)) && (to == null || !value.isAfter(to));
    }

    private boolean matchesDepartment(Task task, String department) {
        if (department == null || department.isBlank()) {
            return true;
        }
        if (task.getDepartment() != null
                && task.getDepartment().equalsIgnoreCase(department.trim())) {
            return true;
        }
        return task.getAssignee() != null
                && task.getAssignee().getDepartment() != null
                && task.getAssignee().getDepartment().equalsIgnoreCase(department.trim());
    }

    private boolean isCompleted(Task task) {
        return Set.of(TaskStatus.DONE, TaskStatus.RESOLVED, TaskStatus.CLOSED).contains(task.getStatus());
    }

    private boolean isTerminal(Task task) {
        return Set.of(TaskStatus.DONE, TaskStatus.CANCELLED, TaskStatus.CLOSED, TaskStatus.RESOLVED, TaskStatus.REJECTED)
                .contains(task.getStatus());
    }

    private boolean isOverdue(Task task, LocalDateTime now) {
        return !isTerminal(task) && task.getDueDate() != null && task.getDueDate().isBefore(now);
    }

    private double percentage(long numerator, long denominator) {
        return denominator == 0 ? 0 : numerator * 100.0 / denominator;
    }

    private double averageDurationHours(List<Task> tasks) {
        return tasks.stream().filter(task -> task.getCreatedAt() != null && task.getCompletedAt() != null)
                .mapToLong(task -> Duration.between(task.getCreatedAt(), task.getCompletedAt()).toMinutes())
                .average().orElse(0) / 60.0;
    }

    private double averageRating(List<TicketRating> ratings) {
        return ratings.stream().mapToInt(TicketRating::getRating).average().orElse(0);
    }

    private boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }
}

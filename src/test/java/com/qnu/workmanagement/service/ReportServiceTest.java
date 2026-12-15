package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.TaskIssue;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.SlaStatus;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskAssignmentStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.model.enums.TaskIssueStatus;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.TaskDeadlineExtensionRepository;
import com.qnu.workmanagement.repository.TicketRatingRepository;
import com.qnu.workmanagement.repository.UserRepository;
import com.qnu.workmanagement.repository.TaskIssueRepository;
import com.qnu.workmanagement.repository.TaskLessonLearnedRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReportServiceTest {

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private TaskDeadlineExtensionRepository deadlineExtensionRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private TicketRatingRepository ratingRepository;

    @Mock
    private TaskIssueRepository issueRepository;

    @Mock
    private TaskLessonLearnedRepository lessonRepository;

    @InjectMocks
    private ReportService reportService;

    @Test
    void slaReportForNewStaffHasNoTasksOrArtificialPerfectRate() {
        User newStaff = user(10L, Role.STAFF);
        when(taskRepository.findAll()).thenReturn(List.of(task(1L, user(20L, Role.STAFF), null)));
        when(userRepository.findById(10L)).thenReturn(Optional.of(newStaff));

        var report = reportService.getSLAReport(null, null, 10L, 99L, Role.DIRECTOR);

        assertEquals(0, report.get("totalTasks"));
        assertEquals(0L, report.get("completedTasks"));
        assertEquals(0.0, report.get("slaRate"));
    }

    @Test
    void slaReportForManagerIncludesTasksInTheirDepartment() {
        User manager = user(10L, Role.MANAGER);
        manager.setDepartment("Engineering");
        Task managedTask = task(1L, user(20L, Role.STAFF), "Engineering");
        managedTask.setStatus(TaskStatus.DONE);
        managedTask.setCompletedAt(LocalDateTime.now().minusHours(1));
        managedTask.setSlaDeadline(LocalDateTime.now());
        managedTask.setSlaStatus(SlaStatus.ON_TIME);
        when(taskRepository.findAll()).thenReturn(List.of(managedTask));
        when(userRepository.findById(10L)).thenReturn(Optional.of(manager));

        var report = reportService.getSLAReport(null, null, 10L, 99L, Role.DIRECTOR);

        assertEquals(1, report.get("totalTasks"));
        assertEquals(1L, report.get("completedTasks"));
        assertEquals(1L, report.get("onTimeTasks"));
        assertEquals(100.0, report.get("slaRate"));
    }

    @Test
    void taskTypeOutcomeReportIncludesStatusAndOverdueBreakdown() {
        Task overdueSupportTask = task(2L, user(20L, Role.STAFF), null);
        overdueSupportTask.setTaskType(TaskType.SUPPORT);
        overdueSupportTask.setStatus(TaskStatus.IN_PROGRESS);
        overdueSupportTask.setDueDate(LocalDateTime.now().minusHours(1));
        Task completedSupportTask = task(3L, user(20L, Role.STAFF), null);
        completedSupportTask.setTaskType(TaskType.SUPPORT);
        completedSupportTask.setStatus(TaskStatus.RESOLVED);
        when(taskRepository.findAll()).thenReturn(List.of(overdueSupportTask, completedSupportTask));

        var report = reportService.getTaskTypeOutcomeReport(99L, Role.DIRECTOR);
        var support = report.get(TaskType.SUPPORT.name());

        assertEquals(2, support.getTotal());
        assertEquals(1, support.getCompleted());
        assertEquals(1, support.getOverdue());
        assertEquals(1L, support.getByStatus().get(TaskStatus.IN_PROGRESS.name()));
        assertEquals(1L, support.getByStatus().get(TaskStatus.RESOLVED.name()));
        assertEquals(0L, report.get(TaskType.MAINTENANCE.name()).getTotal());
    }

    @Test
    void taskReportSeparatesCompletionWorkflowAndOverdueOutcomes() {
        User assignee = user(20L, Role.STAFF);
        Task notCompleted = task(1L, assignee, null);
        notCompleted.setStatus(TaskStatus.TODO);
        Task doing = task(2L, assignee, null);
        doing.setStatus(TaskStatus.IN_PROGRESS);
        Task pendingReview = task(3L, assignee, null);
        pendingReview.setStatus(TaskStatus.PENDING_REVIEW);
        Task returned = task(4L, assignee, null);
        returned.setStatus(TaskStatus.RETURNED);
        Task overdue = task(5L, assignee, null);
        overdue.setStatus(TaskStatus.DOING);
        overdue.setDueDate(LocalDateTime.now().minusHours(1));
        Task cancelled = task(6L, assignee, null);
        cancelled.setStatus(TaskStatus.CANCELLED);
        Task rejected = task(7L, assignee, null);
        rejected.setStatus(TaskStatus.REJECTED);
        Task completed = task(8L, assignee, null);
        completed.setStatus(TaskStatus.DONE);
        completed.setDueDate(LocalDateTime.now().minusHours(1));
        completed.setSlaStatus(SlaStatus.OVERDUE);
        when(taskRepository.findAll()).thenReturn(List.of(
                notCompleted, doing, pendingReview, returned, overdue, cancelled, rejected, completed));

        var report = reportService.getTaskReport(null, null, null, 99L, Role.DIRECTOR);

        assertEquals(8, report.get("total"));
        assertEquals(1L, report.get("todo"));
        assertEquals(1L, report.get("doing"));
        assertEquals(1L, report.get("pendingReview"));
        assertEquals(1L, report.get("returned"));
        assertEquals(1L, report.get("overdue"));
        assertEquals(1L, report.get("cancelled"));
        assertEquals(1L, report.get("rejected"));
        assertEquals(1L, report.get("done"));
    }

    @Test
    void taskReportAppliesSelectedPeriodWithinStaffTaskScope() {
        User staff = user(20L, Role.STAFF);
        User anotherStaff = user(21L, Role.STAFF);
        LocalDateTime from = LocalDateTime.of(2026, 11, 1, 0, 0);
        LocalDateTime to = LocalDateTime.of(2026, 11, 30, 23, 59, 59);

        Task assignedInPeriod = task(1L, staff, null);
        assignedInPeriod.setCreatedAt(from.plusDays(2));
        assignedInPeriod.setStatus(TaskStatus.DONE);
        assignedInPeriod.setDueDate(from.plusDays(4));
        assignedInPeriod.setCompletedAt(from.plusDays(3));
        Task createdInPeriod = task(2L, anotherStaff, null);
        createdInPeriod.setCreator(staff);
        createdInPeriod.setCreatedAt(from.plusDays(3));
        Task assignedOutsidePeriod = task(3L, staff, null);
        assignedOutsidePeriod.setCreatedAt(from.minusDays(1));

        when(taskRepository.findByAssigneeIdAndArchivedFalse(staff.getId()))
                .thenReturn(List.of(assignedInPeriod, assignedOutsidePeriod));
        when(taskRepository.findByCreatorId(staff.getId())).thenReturn(List.of(createdInPeriod));

        var report = reportService.getTaskReport(null, from, to, staff.getId(), Role.STAFF);

        assertEquals(2, report.get("total"));
        assertEquals(1L, report.get("done"));
    }

    @Test
    void taskReportSeparatesCreatedCompletedAndBacklogAndIgnoresParentTask() {
        LocalDateTime from = LocalDateTime.of(2026, 11, 1, 0, 0);
        LocalDateTime to = LocalDateTime.of(2026, 11, 30, 23, 59, 59);

        Task parent = task(1L, null, null);
        parent.setCreatedAt(from.plusDays(1));
        parent.setStatus(TaskStatus.DONE);
        parent.setCompletedAt(from.plusDays(4));

        Task child = task(2L, null, null);
        child.setParentTask(parent);
        child.setCreatedAt(from.plusDays(2));
        child.setStatus(TaskStatus.DONE);
        child.setCompletedAt(from.plusDays(3));

        Task standalone = task(3L, null, null);
        standalone.setCreatedAt(from.plusDays(5));
        standalone.setStatus(TaskStatus.IN_PROGRESS);

        when(taskRepository.findAll()).thenReturn(List.of(parent, child, standalone));

        var report = reportService.getTaskReport(null, from, to, 99L, Role.DIRECTOR);

        assertEquals(2, report.get("total"));
        assertEquals(2, report.get("createdTasks"));
        assertEquals(1L, report.get("completedTasksInPeriod"));
        assertEquals(1L, report.get("backlogAtPeriodEnd"));
        assertEquals("LEAF_OR_STANDALONE", report.get("countMode"));
    }

    @Test
    void taskReportSeparatesInitialDeadlineFromApprovedDeadline() {
        User assignee = user(20L, Role.STAFF);
        Task extendedTask = task(90L, assignee, null);
        LocalDateTime initialDeadline = LocalDateTime.of(2026, 12, 10, 23, 59);
        LocalDateTime approvedDeadline = LocalDateTime.of(2026, 12, 20, 23, 59);
        extendedTask.setInitialDueDate(initialDeadline);
        extendedTask.setDueDate(approvedDeadline);
        extendedTask.setCompletedAt(LocalDateTime.of(2026, 12, 15, 12, 0));
        extendedTask.setStatus(TaskStatus.DONE);
        when(taskRepository.findAll()).thenReturn(List.of(extendedTask));

        var report = reportService.getTaskReport(null, null, null, 99L, Role.DIRECTOR);

        assertEquals(0.0, report.get("onTimeInitialDeadlineRate"));
        assertEquals(100.0, report.get("onTimeApprovedDeadlineRate"));
        assertEquals(0, report.get("onTimeInitialDeadlineTasks"));
        assertEquals(1, report.get("onTimeApprovedDeadlineTasks"));
        assertEquals(1, ((List<?>) report.get("onTimeTasks")).size());
    }

    @Test
    void ticketIssueAnalysisCountsDistinctSupportTasksAndIssues() {
        LocalDateTime from = LocalDateTime.of(2026, 11, 1, 0, 0);
        LocalDateTime to = LocalDateTime.of(2026, 11, 30, 23, 59);
        Task ticket = task(70L, user(20L, Role.STAFF), "Engineering");
        ticket.setTaskType(TaskType.SUPPORT);
        ticket.setStatus(TaskStatus.OPEN);
        ticket.setCreatedAt(from.plusDays(1));
        TaskIssue issue = TaskIssue.builder()
                .id(71L)
                .task(ticket)
                .status(TaskIssueStatus.OPEN)
                .discoveredAt(from.plusDays(2))
                .rootCause("Mất kết nối mạng")
                .build();
        when(taskRepository.findAll()).thenReturn(List.of(ticket));
        when(ratingRepository.findAll()).thenReturn(List.of());
        when(issueRepository.findAllByOrderByDiscoveredAtDesc()).thenReturn(List.of(issue));
        when(lessonRepository.findAll()).thenReturn(List.of());

        var report = reportService.getTicketIssueAnalysis(from, to, null, 99L, Role.DIRECTOR);

        assertEquals(1L, report.get("ticketCount"));
        assertEquals(1L, report.get("processingTickets"));
        assertEquals(1L, report.get("issueCount"));
        assertEquals(1L, report.get("openIssues"));
        assertEquals("DISTINCT_TASK_AND_ISSUE", report.get("countMode"));
    }

    @Test
    void progressAnalysisReturnsPauseBacklogAndBottleneckCounts() {
        LocalDateTime from = LocalDateTime.of(2026, 11, 1, 0, 0);
        LocalDateTime to = LocalDateTime.of(2026, 11, 30, 23, 59);
        Task overdue = task(81L, user(20L, Role.STAFF), "Engineering");
        overdue.setCreatedAt(from.plusDays(1));
        overdue.setDueDate(from.minusDays(1));
        overdue.setStatus(TaskStatus.ON_HOLD);
        overdue.setPausedMinutes(120L);
        overdue.setHoldReason("Chờ đơn vị liên quan");
        when(taskRepository.findAll()).thenReturn(List.of(overdue));
        when(deadlineExtensionRepository.findByTaskIdInOrderByCreatedAtDesc(List.of(81L)))
                .thenReturn(List.of());

        var report = reportService.getProgressAnalysis(from, to, "Engineering", null, 99L,
                Role.DIRECTOR);

        assertEquals(1L, report.get("backlogCount"));
        assertEquals(1L, report.get("overdueCount"));
        assertEquals(1L, report.get("onHoldCount"));
        assertEquals(1L, report.get("pauseTaskCount"));
        assertEquals(120L, report.get("pausedMinutesTotal"));
        assertEquals(2.0, report.get("averagePausedHours"));
        assertEquals("LEAF_OR_STANDALONE", report.get("countMode"));
    }

    @Test
    void staffCannotViewAnotherUsersPerformanceReport() {
        assertThrows(org.springframework.security.access.AccessDeniedException.class,
                () -> reportService.getPerformanceReport(21L, null, null, 20L, Role.STAFF));
    }

    @Test
    void workloadReportCountsOnlyActiveTasksAndIncludesAcceptanceCounts() {
        User staff = User.builder().id(20L).fullName("Current staff").role(Role.STAFF)
                .department("IT").isActive(true).build();
        User formerAssignee = User.builder().id(21L).fullName("Former staff").role(Role.STAFF).isActive(true).build();
        User reviewer = User.builder().id(22L).fullName("Reviewer").role(Role.REVIEWER).isActive(true).build();
        Task activeTask = task(1L, staff, null);
        activeTask.setAssignmentResponseStatus(TaskAssignmentStatus.PENDING);
        activeTask.setAssignedReviewer(reviewer);
        Task completedTask = task(2L, formerAssignee, null);
        completedTask.setStatus(TaskStatus.DONE);
        when(taskRepository.findAll()).thenReturn(List.of(activeTask, completedTask));

        var report = reportService.getWorkloadReport(99L, Role.DIRECTOR);

        assertEquals(3, report.size());
        var currentStaff = report.stream().filter(item -> item.get("userId").equals(20L)).findFirst().orElseThrow();
        var formerStaff = report.stream().filter(item -> item.get("userId").equals(21L)).findFirst().orElseThrow();
        var currentReviewer = report.stream().filter(item -> item.get("userId").equals(22L)).findFirst().orElseThrow();
        assertEquals(0, currentStaff.get("activeTaskCount"));
        assertEquals(1L, currentStaff.get("pendingAcceptanceCount"));
        assertEquals(0L, currentStaff.get("declinedAcceptanceCount"));
        assertEquals(1, currentStaff.get("assignedTaskCount"));
        assertEquals(0L, currentStaff.get("completedTaskCount"));
        assertEquals(0L, currentStaff.get("waitingReviewCount"));
        assertEquals(0L, currentStaff.get("returnedTaskCount"));
        assertEquals("IT", currentStaff.get("department"));
        assertEquals(0, formerStaff.get("activeTaskCount"));
        assertEquals(1, currentReviewer.get("activeTaskCount"));
        assertEquals(1L, currentReviewer.get("reviewTaskCount"));
    }

    private static User user(Long id, Role role) {
        return User.builder()
                .id(id)
                .role(role)
                .isActive(true)
                .build();
    }

    private static Task task(Long id, User assignee, String department) {
        return Task.builder()
                .id(id)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.DOING)
                .assignee(assignee)
                .department(department)
                .slaDeadline(LocalDateTime.now())
                .build();
    }
}

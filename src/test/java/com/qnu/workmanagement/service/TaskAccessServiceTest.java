package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskAssignmentStatus;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class TaskAccessServiceTest {

    private final TaskAccessService accessService = new TaskAccessService();

    @Test
    void staffCanViewAssignedOrCreatedTasksButNotOtherTasks() {
        Task assigned = task(10L, 20L, TaskStatus.DOING);
        Task created = task(10L, null, TaskStatus.TODO);
        Task unrelated = task(10L, 20L, TaskStatus.TODO);

        assertTrue(accessService.canView(assigned, 20L, Role.STAFF));
        assertTrue(accessService.canView(created, 10L, Role.STAFF));
        assertFalse(accessService.canView(unrelated, 99L, Role.STAFF));
    }

    @Test
    void managerCanViewTasksByDepartmentAndDirectAssignment() {
        User manager = user(10L, "Engineering");
        UserRepository users = mock(UserRepository.class);
        when(users.findById(manager.getId())).thenReturn(Optional.of(manager));
        TaskAccessService departmentAccess = new TaskAccessService(users);
        Task departmental = Task.builder().department("Engineering").status(TaskStatus.TODO).build();
        Task assigned = task(20L, manager.getId(), TaskStatus.DOING);
        Task unrelated = Task.builder().department("Finance").status(TaskStatus.TODO).build();

        assertTrue(departmentAccess.canView(departmental, manager.getId(), Role.MANAGER));
        assertTrue(departmentAccess.canView(assigned, manager.getId(), Role.MANAGER));
        assertFalse(departmentAccess.canView(unrelated, manager.getId(), Role.MANAGER));
    }

    @Test
    void managerConfirmsTaskAndAssignedStaffStartsWorkAfterConfirmation() {
        User manager = user(10L, "Engineering");
        Task assignedToManager = Task.builder()
                .creator(user(20L, "Engineering"))
                .assignee(manager)
                .taskType(TaskType.NORMAL)
                .department("Engineering")
                .status(TaskStatus.TODO)
                .build();

        assertDoesNotThrow(() -> accessService.assertCanUpdateStatus(
                assignedToManager, manager.getId(), Role.MANAGER, TaskStatus.CONFIRMED));
        assertThrows(AccessDeniedException.class, () -> accessService.assertCanUpdateStatus(
                assignedToManager, manager.getId(), Role.MANAGER, TaskStatus.DOING));

        assignedToManager.setAssignee(user(30L, "Engineering"));
        assignedToManager.setStatus(TaskStatus.CONFIRMED);
        assertDoesNotThrow(() -> accessService.assertCanUpdateStatus(
                assignedToManager, 30L, Role.STAFF, TaskStatus.DOING));
    }

    @Test
    void staffUpdatesAssignedTasksOutsideReviewStages() {
        Task assigned = task(10L, 20L, TaskStatus.DOING);
        Task pendingReview = task(10L, 20L, TaskStatus.REVIEW);

        assertDoesNotThrow(() -> accessService.assertCanUpdateStatus(assigned, 20L, Role.STAFF));
        assertDoesNotThrow(() -> accessService.assertCanUpdateProgress(assigned, 20L, Role.STAFF));
        assertThrows(AccessDeniedException.class,
                () -> accessService.assertCanUpdateStatus(pendingReview, 20L, Role.STAFF));
        assertThrows(AccessDeniedException.class,
                () -> accessService.assertCanUpdateProgress(pendingReview, 20L, Role.STAFF));
    }

    @Test
    void onlyAssignedReviewerCanReviewNormalTasks() {
        Task pending = task(10L, 20L, TaskStatus.PENDING_REVIEW);
        pending.setAssignedReviewer(user(30L, null));
        pending.setReviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED);
        Task inReview = task(10L, 20L, TaskStatus.IN_REVIEW);
        inReview.setAssignedReviewer(user(30L, null));
        inReview.setReviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED);

        assertDoesNotThrow(() -> accessService.assertCanReview(pending, 30L, Role.REVIEWER));
        assertDoesNotThrow(() -> accessService.assertCanReview(inReview, 30L, Role.REVIEWER));
        assertThrows(AccessDeniedException.class,
                () -> accessService.assertCanReview(pending, 99L, Role.REVIEWER));
        assertThrows(AccessDeniedException.class,
                () -> accessService.assertCanReview(task(10L, 20L, TaskStatus.DOING), 30L, Role.REVIEWER));
    }

    @Test
    void reviewerMustAcceptAssignmentBeforeReviewing() {
        Task pending = task(10L, 20L, TaskStatus.PENDING_REVIEW);
        pending.setAssignedReviewer(user(30L, null));
        pending.setReviewerAssignmentResponseStatus(TaskAssignmentStatus.PENDING);

        assertThrows(AccessDeniedException.class,
                () -> accessService.assertCanReview(pending, 30L, Role.REVIEWER));
    }

    @Test
    void reviewerCanViewAssignedAndReviewQueueTasks() {
        Task assigned = task(10L, 20L, TaskStatus.DOING);
        assigned.setAssignedReviewer(user(99L, null));
        Task inQueue = task(10L, 20L, TaskStatus.PENDING_REVIEW);
        Task unrelated = task(10L, 20L, TaskStatus.DOING);

        assertTrue(accessService.canView(assigned, 99L, Role.REVIEWER));
        assertTrue(accessService.canView(inQueue, 99L, Role.REVIEWER));
        assertFalse(accessService.canView(unrelated, 99L, Role.REVIEWER));
    }

    @Test
    void adminCanReadTasksButCannotPerformTaskActions() {
        Task task = task(10L, 20L, TaskStatus.DOING);

        assertTrue(accessService.canView(task, 99L, Role.ADMIN));
        assertThrows(AccessDeniedException.class,
                () -> accessService.assertCanUpdateStatus(task, 99L, Role.ADMIN));
        assertThrows(AccessDeniedException.class,
                () -> accessService.assertCanInteractWithTask(task, 99L, Role.ADMIN));
    }

    @Test
    void directorCanAssignReviewer() {
        Task task = task(10L, 20L, TaskStatus.TODO);
        accessService.assertCanAssignReviewer(task, 99L, Role.DIRECTOR);
    }

    private static Task task(Long creatorId, Long assigneeId, TaskStatus status) {
        return Task.builder()
                .creator(user(creatorId, null))
                .assignee(assigneeId == null ? null : user(assigneeId, null))
                .status(status)
                .build();
    }

    private static User user(Long id, String department) {
        return User.builder().id(id).department(department).build();
    }
}

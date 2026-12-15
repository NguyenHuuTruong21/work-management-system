package com.qnu.workmanagement.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Collection;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;

@Repository
public interface TaskRepository extends JpaRepository<Task, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM Task t WHERE t.id = :taskId")
    java.util.Optional<Task> findByIdForUpdate(@Param("taskId") Long taskId);

    @Modifying
    @Query("UPDATE Task task SET task.parentTask = NULL WHERE task.parentTask.id = :taskId")
    void detachChildren(@Param("taskId") Long taskId);

    @Modifying
    @Query(value = "DELETE FROM task_dependencies WHERE task_id = :taskId OR depends_on_task_id = :taskId",
            nativeQuery = true)
    void deleteDependencyLinks(@Param("taskId") Long taskId);

    boolean existsByAssignee_IdOrCreator_IdOrApprovedBy_Id(Long assigneeId, Long creatorId, Long approvedById);

    List<Task> findByAssigneeId(Long assigneeId);

    List<Task> findByAssigneeIdAndArchivedFalse(Long assigneeId);

    @Query("SELECT DISTINCT t FROM Task t " +
            "LEFT JOIN t.collaborators collaborator LEFT JOIN t.watchers watcher " +
            "WHERE t.archived = FALSE AND (" +
            "(:view = 'MINE' " +
            "AND (t.assignee.id = :userId OR collaborator.id = :userId OR t.supervisor.id = :userId)) " +
            "OR (:view = 'ASSIGNED_TO_ME' " +
            "AND t.assignee.id = :userId) " +
            "OR (:view = 'ASSIGNED_BY_ME' " +
            "AND (t.creator.id = :userId OR EXISTS (SELECT history.id FROM TaskHistory history " +
            "WHERE history.task = t AND history.actor.id = :userId AND history.action = 'ASSIGNED'))) " +
            "OR (:view = 'NEEDS_REVIEW' " +
            "AND t.status IN :reviewStatuses AND (:reviewer = FALSE OR t.assignedReviewer.id = :userId)) " +
            "OR (:view = 'UPCOMING' " +
            "AND t.dueDate BETWEEN :now AND :upcomingUntil AND t.status NOT IN :terminalStatuses) " +
            "OR (:view = 'OVERDUE' " +
            "AND t.dueDate < :now AND t.status NOT IN :terminalStatuses) " +
            "OR (:view = 'COMPLETED' " +
            "AND t.status IN :completedStatuses) " +
            "OR (:view = 'RETURNED' " +
            "AND t.status = com.qnu.workmanagement.model.enums.TaskStatus.RETURNED) " +
            "OR (:view = 'WATCHING' " +
            "AND watcher.id = :userId))")
    List<Task> findTasksForUserView(
            @Param("view") String view,
            @Param("userId") Long userId,
            @Param("reviewStatuses") List<TaskStatus> reviewStatuses,
            @Param("reviewer") boolean reviewer,
            @Param("now") LocalDateTime now,
            @Param("upcomingUntil") LocalDateTime upcomingUntil,
            @Param("terminalStatuses") List<TaskStatus> terminalStatuses,
            @Param("completedStatuses") List<TaskStatus> completedStatuses);

    List<Task> findByCreatorId(Long creatorId);

    List<Task> findBySupervisorIdAndArchivedFalse(Long supervisorId);

    List<Task> findByCategoryId(Long categoryId);

    long countByCategoryId(Long categoryId);

    List<Task> findByTaskType(TaskType taskType);

    List<Task> findBySlaDeadlineIsNotNull();

    List<Task> findBySlaDeadlineIsNotNullAndArchivedFalse();

    List<Task> findByStatusIn(Collection<TaskStatus> statuses);

    List<Task> findByStatus(TaskStatus status);

    List<Task> findByPriority(Priority priority);

    List<Task> findByParentTaskId(Long parentTaskId);

    // Count
    long countByTaskType(TaskType taskType);

    long countByStatus(TaskStatus status);

    long countByPriority(Priority priority);

    long countByAssigneeIdAndStatus(Long assigneeId, TaskStatus status);

    List<TaskStatus> COMPLETED_STATUSES = List.of(
            TaskStatus.DONE, TaskStatus.CANCELLED, TaskStatus.CLOSED, TaskStatus.RESOLVED, TaskStatus.REJECTED
    );

    default List<Task> findOverdueTasks(LocalDateTime now) {
        return findOverdueTasks(now, COMPLETED_STATUSES);
    }

    @Query("SELECT t FROM Task t WHERE t.dueDate < :now AND t.archived = FALSE " +
            "AND t.status NOT IN :completedStatuses " +
            "AND t.status <> :rejectedStatus")
    List<Task> findOverdueTasks(@Param("now") LocalDateTime now,
            @Param("completedStatuses") List<TaskStatus> completedStatuses,
            @Param("rejectedStatus") TaskStatus rejectedStatus);

    default List<Task> findOverdueTasks(LocalDateTime now, List<TaskStatus> completedStatuses) {
        return findOverdueTasks(now, completedStatuses, TaskStatus.REJECTED);
    }

    default List<Task> findUpcomingTasks(LocalDateTime start, LocalDateTime end) {
        return findUpcomingTasks(start, end, COMPLETED_STATUSES);
    }

    @Query("SELECT t FROM Task t WHERE t.dueDate BETWEEN :start AND :end AND t.archived = FALSE " +
            "AND t.status NOT IN :completedStatuses " +
            "AND t.status <> :rejectedStatus")
    List<Task> findUpcomingTasks(@Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end,
            @Param("completedStatuses") List<TaskStatus> completedStatuses,
            @Param("rejectedStatus") TaskStatus rejectedStatus);

    default List<Task> findUpcomingTasks(LocalDateTime start, LocalDateTime end,
            List<TaskStatus> completedStatuses) {
        return findUpcomingTasks(start, end, completedStatuses, TaskStatus.REJECTED);
    }

    @Query("SELECT t FROM Task t WHERE t.updatedAt <= :cutoff AND t.archived = FALSE " +
            "AND t.status NOT IN :inactiveStatuses")
    List<Task> findStagnantTasks(@Param("cutoff") LocalDateTime cutoff,
            @Param("inactiveStatuses") List<TaskStatus> inactiveStatuses);

    @Query("SELECT t FROM Task t LEFT JOIN t.assignee assignee WHERE " +
            "(:keyword IS NULL OR :keyword = '' OR t.code ILIKE CONCAT('%', :keyword, '%') " +
            "OR t.title ILIKE CONCAT('%', :keyword, '%') " +
            "OR t.description ILIKE CONCAT('%', :keyword, '%') " +
            "OR assignee.fullName ILIKE CONCAT('%', :keyword, '%')) " +
            "AND (:taskType IS NULL OR t.taskType = :taskType) " +
            "AND (:status IS NULL OR t.status = :status) " +
            "AND (:priority IS NULL OR t.priority = :priority) " +
            "AND (:assigneeId IS NULL OR assignee.id = :assigneeId) " +
            "AND (:department IS NULL OR :department = '' " +
            "OR LOWER(t.department) = LOWER(:department) " +
            "OR LOWER(assignee.department) = LOWER(:department)) " +
            "AND (:categoryId IS NULL OR t.category.id = :categoryId) " +
            "AND t.archived = FALSE")
    Page<Task> searchTasks(@Param("keyword") String keyword,
            @Param("taskType") TaskType taskType,
            @Param("status") TaskStatus status,
            @Param("priority") Priority priority,
            @Param("assigneeId") Long assigneeId,
            @Param("department") String department,
            @Param("categoryId") Long categoryId,
            Pageable pageable);

    default Page<Task> searchVisibleTasks(String keyword, TaskType taskType, TaskStatus status,
            Priority priority, Long assigneeId, String department, Long categoryId,
            boolean allTasks, boolean managerAccess, boolean staffAccess, boolean reviewerAccess,
            String managerDepartment, Long userId, List<TaskStatus> reviewStatuses, Pageable pageable) {
        return searchVisibleTasksByRelation(keyword, taskType, status, priority, assigneeId, department,
                categoryId, null, null, allTasks, managerAccess, staffAccess, reviewerAccess,
                managerDepartment, userId, reviewStatuses, pageable);
    }

    @Query("SELECT DISTINCT t FROM Task t LEFT JOIN t.collaborators collaborator LEFT JOIN t.assignee assignee WHERE " +
            "(:keyword IS NULL OR :keyword = '' OR t.code ILIKE CONCAT('%', :keyword, '%') " +
            "OR t.title ILIKE CONCAT('%', :keyword, '%') " +
            "OR t.description ILIKE CONCAT('%', :keyword, '%') " +
            "OR assignee.fullName ILIKE CONCAT('%', :keyword, '%')) " +
            "AND (:taskType IS NULL OR t.taskType = :taskType) " +
            "AND (:status IS NULL OR t.status = :status) " +
            "AND (:priority IS NULL OR t.priority = :priority) " +
            "AND (:assigneeId IS NULL OR assignee.id = :assigneeId) " +
            "AND (:department IS NULL OR :department = '' " +
            "OR LOWER(t.department) = LOWER(:department) " +
            "OR LOWER(assignee.department) = LOWER(:department)) " +
            "AND (:categoryId IS NULL OR t.category.id = :categoryId) " +
            "AND (:relationLevel IS NULL OR :relationLevel = '' " +
            "OR (:relationLevel = 'PARENT' AND EXISTS (SELECT child.id FROM Task child WHERE child.parentTask.id = t.id AND child.archived = FALSE)) " +
            "OR (:relationLevel = 'CHILD' AND t.parentTask IS NOT NULL) " +
            "OR (:relationLevel = 'INDEPENDENT' AND t.parentTask IS NULL " +
            "AND NOT EXISTS (SELECT child.id FROM Task child WHERE child.parentTask.id = t.id AND child.archived = FALSE))) " +
            "AND (:parentTaskId IS NULL OR t.parentTask.id = :parentTaskId) " +
            "AND t.archived = FALSE " +
            "AND (:allTasks = TRUE " +
            "OR (:managerAccess = TRUE AND (assignee.id = :userId OR t.supervisor.id = :userId " +
            "OR t.creator.id = :userId OR collaborator.id = :userId " +
            "OR (:managerDepartment IS NOT NULL AND :managerDepartment <> '' " +
            "AND (LOWER(t.department) = LOWER(:managerDepartment) OR LOWER(assignee.department) = LOWER(:managerDepartment))) " +
            "OR t.taskType IN (com.qnu.workmanagement.model.enums.TaskType.SUPPORT, com.qnu.workmanagement.model.enums.TaskType.EMERGENCY) " +
            "OR t.escalated = TRUE " +
            "OR t.status = com.qnu.workmanagement.model.enums.TaskStatus.ESCALATED " +
            "OR t.slaStatus IN (com.qnu.workmanagement.model.enums.SlaStatus.OVERDUE, com.qnu.workmanagement.model.enums.SlaStatus.WARNING))) " +
            "OR (:staffAccess = TRUE AND (assignee.id = :userId OR t.creator.id = :userId " +
            "OR collaborator.id = :userId)) " +
            "OR (:reviewerAccess = TRUE AND (t.assignedReviewer.id = :userId " +
            "OR assignee.id = :userId OR t.creator.id = :userId OR collaborator.id = :userId " +
            "OR t.status IN :reviewStatuses)))")
    Page<Task> searchVisibleTasksByRelation(@Param("keyword") String keyword,
            @Param("taskType") TaskType taskType,
            @Param("status") TaskStatus status,
            @Param("priority") Priority priority,
            @Param("assigneeId") Long assigneeId,
            @Param("department") String department,
            @Param("categoryId") Long categoryId,
            @Param("relationLevel") String relationLevel,
            @Param("parentTaskId") Long parentTaskId,
            @Param("allTasks") boolean allTasks,
            @Param("managerAccess") boolean managerAccess,
            @Param("staffAccess") boolean staffAccess,
            @Param("reviewerAccess") boolean reviewerAccess,
            @Param("managerDepartment") String managerDepartment,
            @Param("userId") Long userId,
            @Param("reviewStatuses") List<TaskStatus> reviewStatuses,
            Pageable pageable);

    @Query("SELECT DISTINCT t FROM Task t LEFT JOIN t.collaborators collaborator LEFT JOIN t.assignee assignee " +
            "WHERE t.archived = FALSE AND (t.supervisor.id = :userId OR assignee.id = :userId " +
            "OR t.creator.id = :userId OR collaborator.id = :userId " +
            "OR (:department IS NOT NULL AND :department <> '' " +
            "AND (LOWER(t.department) = LOWER(:department) OR LOWER(assignee.department) = LOWER(:department))))")
    List<Task> findTasksInManagerScope(@Param("userId") Long userId, @Param("department") String department);

    default List<Task> findTasksInManagerScope(Long userId) {
        return findTasksInManagerScope(userId, null);
    }

    List<Task> findByParentTaskIdAndArchivedFalse(Long parentTaskId);

    List<Task> findByIdInAndArchivedFalse(Collection<Long> ids);

}

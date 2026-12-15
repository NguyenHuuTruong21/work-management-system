package com.qnu.workmanagement.repository;

import com.qnu.workmanagement.model.entity.TaskHistory;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface TaskHistoryRepository extends JpaRepository<TaskHistory, Long> {
    List<TaskHistory> findByTaskIdOrderByCreatedAtDesc(Long taskId);

    List<TaskHistory> findByTaskIdInOrderByCreatedAtDesc(Collection<Long> taskIds);

    List<TaskHistory> findByActorIdAndActionInOrderByCreatedAtDesc(Long actorId, Collection<String> actions);

    // Keep these visibility conditions aligned with TaskAccessService.canView.
    @EntityGraph(attributePaths = {"task", "actor"})
    @Query("""
            SELECT history
            FROM TaskHistory history
            JOIN history.task task
            LEFT JOIN task.creator creator
            LEFT JOIN task.assignee assignee
            LEFT JOIN task.supervisor supervisor
            LEFT JOIN history.actor actor
            LEFT JOIN task.category category
            WHERE (:hasFrom = FALSE OR history.createdAt >= :from)
              AND (:hasTo = FALSE OR history.createdAt <= :to)
              AND (:keyword = ''
                   OR task.code ILIKE CONCAT('%', :keyword, '%')
                   OR task.title ILIKE CONCAT('%', :keyword, '%')
                   OR task.description ILIKE CONCAT('%', :keyword, '%')
                   OR task.department ILIKE CONCAT('%', :keyword, '%')
                   OR category.name ILIKE CONCAT('%', :keyword, '%')
                   OR task.parentTask.code ILIKE CONCAT('%', :keyword, '%')
                   OR task.parentTask.title ILIKE CONCAT('%', :keyword, '%')
                   OR actor.fullName ILIKE CONCAT('%', :keyword, '%')
                   OR creator.fullName ILIKE CONCAT('%', :keyword, '%')
                   OR assignee.fullName ILIKE CONCAT('%', :keyword, '%')
                   OR history.details ILIKE CONCAT('%', :keyword, '%'))
              AND (
                    :unrestricted = TRUE
                    OR task.assignee.id = :userId
                    OR task.creator.id = :userId
                    OR supervisor.id = :userId
                    OR EXISTS (
                        SELECT collaboratorTask.id
                        FROM Task collaboratorTask
                        JOIN collaboratorTask.collaborators collaborator
                        WHERE collaboratorTask = task AND collaborator.id = :userId
                    )
                    OR (:manager = TRUE AND (
                        (:department IS NOT NULL AND :department <> ''
                            AND (LOWER(task.department) = LOWER(:department)
                                OR LOWER(assignee.department) = LOWER(:department)))
                        OR task.taskType IN (
                            com.qnu.workmanagement.model.enums.TaskType.SUPPORT,
                            com.qnu.workmanagement.model.enums.TaskType.EMERGENCY
                        )
                        OR task.escalated = TRUE
                        OR task.status = com.qnu.workmanagement.model.enums.TaskStatus.ESCALATED
                        OR task.slaStatus IN (
                            com.qnu.workmanagement.model.enums.SlaStatus.OVERDUE,
                            com.qnu.workmanagement.model.enums.SlaStatus.WARNING
                        )
                    ))
                    OR (:reviewer = TRUE
                        AND task.assignedReviewer.id = :userId)
              )
            ORDER BY history.createdAt DESC, history.id DESC
            """)
    Page<TaskHistory> searchTraceEvents(
            @Param("keyword") String keyword,
            @Param("hasFrom") boolean hasFrom,
            @Param("from") java.time.LocalDateTime from,
            @Param("hasTo") boolean hasTo,
            @Param("to") java.time.LocalDateTime to,
            @Param("userId") Long userId,
            @Param("manager") boolean manager,
            @Param("department") String department,
            @Param("unrestricted") boolean unrestricted,
            @Param("reviewer") boolean reviewer,
            @Param("reviewStatuses") List<TaskStatus> reviewStatuses,
            Pageable pageable);
}

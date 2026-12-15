package com.qnu.workmanagement.repository;

import com.qnu.workmanagement.model.entity.TaskDeadlineExtension;
import com.qnu.workmanagement.model.enums.DeadlineExtensionStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TaskDeadlineExtensionRepository extends JpaRepository<TaskDeadlineExtension, Long> {
    List<TaskDeadlineExtension> findByTaskIdOrderByCreatedAtDesc(Long taskId);
    List<TaskDeadlineExtension> findByTaskIdInOrderByCreatedAtDesc(List<Long> taskIds);
    List<TaskDeadlineExtension> findByStatusOrderByCreatedAtDesc(DeadlineExtensionStatus status);
    boolean existsByTaskIdAndStatus(Long taskId, DeadlineExtensionStatus status);
}

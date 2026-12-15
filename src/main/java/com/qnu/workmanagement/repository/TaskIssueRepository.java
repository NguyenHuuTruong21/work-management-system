package com.qnu.workmanagement.repository;

import com.qnu.workmanagement.model.entity.TaskIssue;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TaskIssueRepository extends JpaRepository<TaskIssue, Long> {
    List<TaskIssue> findAllByOrderByDiscoveredAtDesc();
    List<TaskIssue> findByTaskIdOrderByDiscoveredAtDesc(Long taskId);
}

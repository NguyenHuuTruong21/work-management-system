package com.qnu.workmanagement.repository;

import com.qnu.workmanagement.model.entity.TaskLessonLearned;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TaskLessonLearnedRepository extends JpaRepository<TaskLessonLearned, Long> {
    Optional<TaskLessonLearned> findByIssueId(Long issueId);
}

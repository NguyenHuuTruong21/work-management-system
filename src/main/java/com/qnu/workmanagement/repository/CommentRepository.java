package com.qnu.workmanagement.repository;

import com.qnu.workmanagement.model.entity.Comment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CommentRepository extends JpaRepository<Comment, Long> {
    @Modifying
    @Query("UPDATE Comment comment SET comment.parentComment = NULL WHERE comment.task.id = :taskId")
    void detachReplies(@Param("taskId") Long taskId);

    boolean existsByUser_Id(Long userId);

    boolean existsByMentions_Id(Long userId);

    List<Comment> findByTaskIdOrderByCreatedAtAsc(Long taskId);

    List<Comment> findByTaskIdAndDeletedFalseAndContentContainingIgnoreCaseOrderByCreatedAtAsc(
            Long taskId, String content);

    List<Comment> findByTaskIdAndPinnedTrue(Long taskId);

    long countByTaskId(Long taskId);

    void deleteByTaskId(Long taskId);
}
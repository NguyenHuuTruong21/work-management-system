package com.qnu.workmanagement.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "task_lessons_learned", indexes = @Index(name = "idx_task_lessons_issue", columnList = "issue_id", unique = true))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TaskLessonLearned {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "issue_id", nullable = false, unique = true)
    private TaskIssue issue;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String lesson;

    @Column(name = "prevention_measure", columnDefinition = "TEXT")
    private String preventionMeasure;

    @Column(name = "process_improvement", columnDefinition = "TEXT")
    private String processImprovement;

    @Column(name = "applicable_scope", columnDefinition = "TEXT")
    private String applicableScope;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}

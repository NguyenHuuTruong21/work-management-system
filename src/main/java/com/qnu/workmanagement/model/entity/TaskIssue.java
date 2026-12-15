package com.qnu.workmanagement.model.entity;

import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TaskIssueStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "task_issues", indexes = {
        @Index(name = "idx_task_issues_task", columnList = "task_id"),
        @Index(name = "idx_task_issues_status", columnList = "status"),
        @Index(name = "idx_task_issues_discovered_at", columnList = "discovered_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TaskIssue {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "task_id", nullable = false)
    private Task task;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reported_by_id", nullable = false)
    private User reportedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_to_id")
    private User assignedTo;

    @Column(name = "discovered_at", nullable = false)
    private LocalDateTime discoveredAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "impact_level", nullable = false, length = 20)
    private TaskIssueImpact impactLevel;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TaskIssueStatus status;

    @Column(name = "root_cause", columnDefinition = "TEXT")
    private String rootCause;

    @Column(name = "related_process", length = 300)
    private String relatedProcess;

    @Column(name = "related_information", columnDefinition = "TEXT")
    private String relatedInformation;

    @Column(name = "progress_impact", columnDefinition = "TEXT")
    private String progressImpact;

    @Column(name = "result_impact", columnDefinition = "TEXT")
    private String resultImpact;

    @Column(name = "corrective_action", columnDefinition = "TEXT")
    private String correctiveAction;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @Column(name = "resolution_result", columnDefinition = "TEXT")
    private String resolutionResult;

    @Column(name = "evidence_url", length = 1000)
    private String evidenceUrl;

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

package com.qnu.workmanagement.model.entity;

import com.qnu.workmanagement.model.enums.DeadlineExtensionStatus;
import com.qnu.workmanagement.model.enums.DeadlineExtensionReasonCategory;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "task_deadline_extensions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TaskDeadlineExtension {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "task_id", nullable = false)
    private Task task;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "requested_by_id", nullable = false)
    private User requestedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "decided_by_id")
    private User decidedBy;

    @Column(name = "previous_due_date")
    private LocalDateTime previousDueDate;

    @Column(name = "proposed_due_date", nullable = false)
    private LocalDateTime proposedDueDate;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "reason_category", length = 40)
    private DeadlineExtensionReasonCategory reasonCategory;

    @Column(name = "impact_start_at")
    private LocalDateTime impactStartAt;

    @Column(name = "impact_end_at")
    private LocalDateTime impactEndAt;

    @Column(name = "recovery_plan", columnDefinition = "TEXT")
    private String recoveryPlan;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "task_deadline_extension_attachments",
            joinColumns = @JoinColumn(name = "deadline_extension_id"),
            inverseJoinColumns = @JoinColumn(name = "attachment_id"))
    @Builder.Default
    private java.util.Set<Attachment> evidenceAttachments = new java.util.HashSet<>();

    @Column(name = "submitted_after_deadline", nullable = false,
            columnDefinition = "BOOLEAN NOT NULL DEFAULT FALSE")
    @Builder.Default
    private Boolean submittedAfterDeadline = false;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private DeadlineExtensionStatus status = DeadlineExtensionStatus.PENDING;

    @Column(name = "decision_note", columnDefinition = "TEXT")
    private String decisionNote;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}

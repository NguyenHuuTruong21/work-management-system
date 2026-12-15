package com.qnu.workmanagement.model.entity;

import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.PriorityConverter;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.model.enums.SlaStatus;
import com.qnu.workmanagement.model.enums.TaskAssignmentStatus;
import com.qnu.workmanagement.model.enums.TaskAssignmentDeclineReason;
import com.qnu.workmanagement.model.enums.DelayReasonCategory;
import com.qnu.workmanagement.model.enums.DelayNature;
import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TicketAffectedScope;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "tasks")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Task {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, length = 20)
    private String code;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assignee_id")
    private User assignee;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creator_id", nullable = false)
    private User creator;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @Column(length = 100)
    private String department;

    @Column(name = "department_code", length = 50)
    private String departmentCode;

    @Column(name = "source_type", length = 100)
    private String sourceType;

    @Column(name = "reference_code", length = 200)
    private String referenceCode;

    @Column(name = "related_unit", length = 200)
    private String relatedUnit;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "supervisor_id")
    private User supervisor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_task_id")
    private Task parentTask;

    @Builder.Default
    @Column(name = "required_subtask", nullable = false, columnDefinition = "BOOLEAN NOT NULL DEFAULT TRUE")
    private Boolean requiredSubtask = true;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "task_dependencies",
            joinColumns = @JoinColumn(name = "task_id"),
            inverseJoinColumns = @JoinColumn(name = "depends_on_task_id"))
    @Builder.Default
    private Set<Task> dependencies = new HashSet<>();

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "task_collaborators",
            joinColumns = @JoinColumn(name = "task_id"),
            inverseJoinColumns = @JoinColumn(name = "user_id"))
    @Builder.Default
    private Set<User> collaborators = new HashSet<>();

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "task_watchers",
            joinColumns = @JoinColumn(name = "task_id"),
            inverseJoinColumns = @JoinColumn(name = "user_id"))
    @Builder.Default
    private Set<User> watchers = new HashSet<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by")
    private User approvedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_reviewer_id")
    private User assignedReviewer;

    @Enumerated(EnumType.STRING)
    @Column(name = "assignment_response_status", length = 20)
    private TaskAssignmentStatus assignmentResponseStatus;

    @Column(name = "assignment_response_at")
    private LocalDateTime assignmentResponseAt;

    @Column(name = "assignment_decline_reason", columnDefinition = "TEXT")
    private String assignmentDeclineReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "assignment_decline_category", length = 40)
    private TaskAssignmentDeclineReason assignmentDeclineCategory;

    @Enumerated(EnumType.STRING)
    @Column(name = "reviewer_assignment_response_status", length = 20)
    private TaskAssignmentStatus reviewerAssignmentResponseStatus;

    @Column(name = "reviewer_assignment_response_at")
    private LocalDateTime reviewerAssignmentResponseAt;

    @Column(name = "reviewer_assignment_decline_reason", columnDefinition = "TEXT")
    private String reviewerAssignmentDeclineReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "reviewer_assignment_decline_category", length = 40)
    private TaskAssignmentDeclineReason reviewerAssignmentDeclineCategory;

    @Enumerated(EnumType.STRING)
    @Column(name = "task_type", nullable = false, length = 20)
    @Builder.Default
    private TaskType taskType = TaskType.NORMAL;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private TaskStatus status = TaskStatus.TODO;

    @Enumerated(EnumType.STRING)
    @Column(name = "status_before_hold", length = 20)
    private TaskStatus statusBeforeHold;

    @Convert(converter = PriorityConverter.class)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private Priority priority = Priority.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(name = "support_impact_level", length = 20)
    private TaskIssueImpact supportImpactLevel;

    @Enumerated(EnumType.STRING)
    @Column(name = "affected_scope", length = 20)
    private TicketAffectedScope affectedScope;

    @Column(name = "start_date")
    private LocalDateTime startDate;

    @Column(name = "due_date")
    private LocalDateTime dueDate;

    @Column(name = "initial_due_date")
    private LocalDateTime initialDueDate;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Column(name = "actual_started_at")
    private LocalDateTime actualStartedAt;

    @Column(name = "actual_ended_at")
    private LocalDateTime actualEndedAt;

    @Column(name = "estimated_hours", precision = 5, scale = 2)
    private BigDecimal estimatedHours;

    @Builder.Default
    @Column(name = "actual_hours", nullable = false, precision = 7, scale = 2,
            columnDefinition = "NUMERIC(7,2) NOT NULL DEFAULT 0")
    private BigDecimal actualHours = BigDecimal.ZERO;

    @Column(name = "deliverable", columnDefinition = "TEXT")
    private String deliverable;

    @Column(name = "handover_note", columnDefinition = "TEXT")
    private String handoverNote;

    @Column(name = "handover_at")
    private LocalDateTime handoverAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "handed_over_by")
    private User handedOverBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "handover_recipient_id")
    private User handoverRecipient;

    @Column(name = "delay_reason", columnDefinition = "TEXT")
    private String delayReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "delay_reason_category", length = 30)
    private DelayReasonCategory delayReasonCategory;

    @Enumerated(EnumType.STRING)
    @Column(name = "delay_nature", length = 20)
    private DelayNature delayNature;

    @Column(name = "hold_reason", columnDefinition = "TEXT")
    private String holdReason;

    @Column(name = "paused_at")
    private LocalDateTime pausedAt;

    @Builder.Default
    @Column(name = "paused_minutes")
    private Long pausedMinutes = 0L;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "BOOLEAN NOT NULL DEFAULT FALSE")
    private Boolean archived = false;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "INTEGER NOT NULL DEFAULT 0")
    private Integer progress = 0;

    @Column(name = "sla_hours")
    private Integer slaHours;

    @Column(name = "sla_deadline")
    private LocalDateTime slaDeadline;

    @Enumerated(EnumType.STRING)
    @Column(name = "sla_status", length = 20)
    private SlaStatus slaStatus;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "BOOLEAN NOT NULL DEFAULT FALSE")
    private Boolean escalated = false;

    @Builder.Default
    @Column(name = "requires_approval", nullable = false, columnDefinition = "BOOLEAN NOT NULL DEFAULT FALSE")
    private Boolean requiresApproval = false;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "approval_note", columnDefinition = "TEXT")
    private String approvalNote;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "review_note", columnDefinition = "TEXT")
    private String reviewNote;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
        if (initialDueDate == null) {
            initialDueDate = dueDate;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}

package com.qnu.workmanagement.dto.response;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Set;
import java.util.List;

import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TicketAffectedScope;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.model.enums.SlaStatus;
import com.qnu.workmanagement.model.enums.TaskAssignmentStatus;
import com.qnu.workmanagement.model.enums.TaskAssignmentDeclineReason;
import com.qnu.workmanagement.model.enums.DelayReasonCategory;
import com.qnu.workmanagement.model.enums.DelayNature;

import lombok.Data;

@Data
public class TaskDTO {
    private Long id;
    private String code;
    private String title;
    private String description;

    private Long assigneeId;
    private String assigneeName;
    private String assigneeAvatar;
    private Long reviewerId;
    private String reviewerName;
    private TaskAssignmentStatus assignmentResponseStatus;
    private LocalDateTime assignmentResponseAt;
    private String assignmentDeclineReason;
    private TaskAssignmentDeclineReason assignmentDeclineCategory;
    private TaskAssignmentStatus reviewerAssignmentResponseStatus;
    private LocalDateTime reviewerAssignmentResponseAt;
    private String reviewerAssignmentDeclineReason;
    private TaskAssignmentDeclineReason reviewerAssignmentDeclineCategory;

    private Long creatorId;
    private String creatorName;

    private Long categoryId;
    private String categoryName;
    private String categoryColor;

    private String department;
    private String departmentCode;
    private String sourceType;
    private String referenceCode;
    private String relatedUnit;
    private Long supervisorId;
    private String supervisorName;

    private Long parentTaskId;
    private TaskRelationDTO parentTask;
    private Boolean requiredSubtask;
    private Set<Long> collaboratorIds;
    private Set<String> collaboratorNames;
    private Set<Long> watcherIds;
    private Set<String> watcherNames;
    private Set<Long> dependencyIds;
    private List<TaskRelationDTO> dependencies;
    private Set<Long> subtaskIds;
    private List<TaskRelationDTO> subtasks;
    private Integer subtaskCount;
    private Integer completedSubtaskCount;
    private Integer inProgressSubtaskCount;
    private Integer waitingSubtaskCount;
    private Integer overdueSubtaskCount;
    private Integer overallSubtaskProgress;
    private Boolean isBlocked;
    private List<String> blockingDependencyCodes;
    private Long slaRemainingMinutes;

    private TaskType taskType;
    private TaskStatus status;
    private TaskStatus statusBeforeHold;
    private Set<TaskStatus> allowedNextStatuses;
    private Priority priority;
    private TaskIssueImpact supportImpactLevel;
    private TicketAffectedScope affectedScope;
    private LocalDateTime startDate;
    private LocalDateTime dueDate;
    private LocalDateTime completedAt;
    private LocalDateTime actualStartedAt;
    private LocalDateTime actualEndedAt;
    private BigDecimal estimatedHours;
    private BigDecimal actualHours;
    private String deliverable;
    private String handoverNote;
    private LocalDateTime handoverAt;
    private Long handedOverById;
    private String handedOverByName;
    private Long handoverRecipientId;
    private String handoverRecipientName;
    private String delayReason;
    private DelayReasonCategory delayReasonCategory;
    private DelayNature delayNature;
    private String holdReason;
    private LocalDateTime pausedAt;
    private Long pausedMinutes;
    private Integer returnCount;
    private String waitingFor;
    private String waitingForName;
    private String waitingReason;
    private LocalDateTime waitingSince;
    private Boolean archived;
    private Integer progress;
    private Integer slaHours;
    private LocalDateTime slaDeadline;
    private SlaStatus slaStatus;
    private Boolean escalated;
    private Boolean requiresApproval;
    private Long approvedById;
    private String approvedByName;
    private LocalDateTime approvedAt;
    private String approvalNote;
    private Long reviewedById;
    private String reviewedByName;
    private LocalDateTime reviewedAt;
    private String reviewNote;
    private Boolean isWatching;
    private Long commentCount;
    private Long attachmentCount;
    private Boolean isOverdue;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

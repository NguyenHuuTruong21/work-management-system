package com.qnu.workmanagement.dto.request;

import java.time.LocalDateTime;
import java.math.BigDecimal;
import java.util.Set;

import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TicketAffectedScope;
import com.qnu.workmanagement.model.enums.DelayReasonCategory;
import com.qnu.workmanagement.model.enums.DelayNature;

import lombok.Data;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;

@Data
public class TaskUpdateRequest {
    private String title;
    private String description;
    private Long assigneeId;
    private String reassignmentReason;
    private Long reviewerId;
    private Long categoryId;
    private String department;
    private String sourceType;
    private String referenceCode;
    private String relatedUnit;
    private Long parentTaskId;
    private Boolean clearParentTask;
    private Boolean requiredSubtask;
    private Set<Long> collaboratorIds;
    private Set<Long> dependencyIds;
    private TaskType taskType;
    private Boolean requiresApproval;
    private Priority priority;
    private TaskIssueImpact supportImpactLevel;
    private TicketAffectedScope affectedScope;
    private LocalDateTime startDate;
    private LocalDateTime dueDate;
    @DecimalMin(value = "0.0", message = "Thời lượng dự kiến không được âm")
    @Digits(integer = 5, fraction = 2, message = "Thời lượng dự kiến tối đa 99999.99 giờ")
    private java.math.BigDecimal estimatedHours;
    @DecimalMin(value = "0.0", message = "Thời lượng thực tế không được âm")
    @Digits(integer = 5, fraction = 2, message = "Thời lượng thực tế tối đa 99999.99 giờ")
    private BigDecimal actualHours;
    private String deliverable;
    private String delayReason;
    private DelayReasonCategory delayReasonCategory;
    private DelayNature delayNature;
}

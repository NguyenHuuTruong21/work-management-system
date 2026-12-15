package com.qnu.workmanagement.dto.request;

import java.time.LocalDateTime;
import java.util.Set;
import java.math.BigDecimal;

import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TicketAffectedScope;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import lombok.Data;

@Data
public class TaskCreateRequest {
    @NotBlank(message = "Tiêu đề không được để trống")
    private String title;

    private String description;
    private Long assigneeId;
    private Long reviewerId;
    private Long categoryId;
    private String department;
    private String departmentCode;
    private String sourceType;
    private String referenceCode;
    private String relatedUnit;
    private Long parentTaskId;
    private Boolean requiredSubtask;
    private Set<Long> collaboratorIds;
    private Set<Long> dependencyIds;

    private TaskType taskType;
    private Boolean requiresApproval;

    @NotNull(message = "Mức độ ưu tiên không được để trống")
    private Priority priority;

    private TaskIssueImpact supportImpactLevel;
    private TicketAffectedScope affectedScope;

    private LocalDateTime startDate;
    private LocalDateTime dueDate;
    @DecimalMin(value = "0.0", message = "Thời lượng dự kiến không được âm")
    @Digits(integer = 5, fraction = 2, message = "Thời lượng dự kiến tối đa 99999.99 giờ")
    private BigDecimal estimatedHours;

    @DecimalMin(value = "0.0", message = "Thời lượng thực tế không được âm")
    @Digits(integer = 5, fraction = 2, message = "Thời lượng thực tế tối đa 99999.99 giờ")
    private BigDecimal actualHours;
    private String deliverable;
}

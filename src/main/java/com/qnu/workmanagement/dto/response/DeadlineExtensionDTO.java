package com.qnu.workmanagement.dto.response;

import com.qnu.workmanagement.model.enums.DeadlineExtensionStatus;
import com.qnu.workmanagement.model.enums.DeadlineExtensionReasonCategory;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

@Data
public class DeadlineExtensionDTO {
    private Long id;
    private Long taskId;
    private Long requestedById;
    private String requestedByName;
    private Long decidedById;
    private String decidedByName;
    private LocalDateTime previousDueDate;
    private LocalDateTime proposedDueDate;
    private LocalDateTime initialDueDate;
    private LocalDateTime currentDueDate;
    private String reason;
    private DeadlineExtensionReasonCategory reasonCategory;
    private LocalDateTime impactStartAt;
    private LocalDateTime impactEndAt;
    private String recoveryPlan;
    private List<AttachmentDTO> evidenceAttachments;
    private Boolean submittedAfterDeadline;
    private DeadlineExtensionStatus status;
    private String decisionNote;
    private LocalDateTime createdAt;
    private LocalDateTime decidedAt;
    private String taskCode;
    private String taskTitle;
    private String department;
    private String assigneeName;
    private Long requestedDays;
    private long requestCount;
    private long approvedCount;
    private long totalApprovedExtensionDays;
}

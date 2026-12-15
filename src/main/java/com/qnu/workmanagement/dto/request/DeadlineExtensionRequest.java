package com.qnu.workmanagement.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import com.qnu.workmanagement.model.enums.DeadlineExtensionReasonCategory;

import java.time.LocalDateTime;
import java.util.List;

@Data
public class DeadlineExtensionRequest {
    @NotNull
    private LocalDateTime proposedDueDate;

    @NotBlank
    private String reason;

    private DeadlineExtensionReasonCategory reasonCategory;
    private LocalDateTime impactStartAt;
    private LocalDateTime impactEndAt;
    private String recoveryPlan;
    private List<Long> evidenceAttachmentIds;
}

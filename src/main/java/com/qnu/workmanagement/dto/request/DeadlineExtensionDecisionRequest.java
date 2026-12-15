package com.qnu.workmanagement.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class DeadlineExtensionDecisionRequest {
    @NotNull
    private Boolean approved;
    private String note;
}

package com.qnu.workmanagement.dto.response;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class TaskQueueItemDTO {
    private TaskDTO task;
    private String currentStep;
    private String submittedByName;
    private LocalDateTime queuedAt;
    private LocalDateTime sentForReviewAt;
    private Long waitingSeconds;
    private String nextAction;
}

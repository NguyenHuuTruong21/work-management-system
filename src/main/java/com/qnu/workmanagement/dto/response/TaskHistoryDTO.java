package com.qnu.workmanagement.dto.response;

import com.qnu.workmanagement.model.enums.TaskStatus;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

@Data
public class TaskHistoryDTO {
    private Long id;
    private Long actorId;
    private String actorName;
    private String action;
    private String details;
    private LocalDateTime createdAt;
    private TaskStatus previousStatus;
    private TaskStatus nextStatus;
    private String previousStep;
    private String nextStep;
    private List<TaskHistoryAttachmentDTO> attachments;
}

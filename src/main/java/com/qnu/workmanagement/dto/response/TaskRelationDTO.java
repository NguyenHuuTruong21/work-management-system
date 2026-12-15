package com.qnu.workmanagement.dto.response;

import com.qnu.workmanagement.model.enums.TaskStatus;
import lombok.Data;
import java.time.LocalDateTime;

@Data
public class TaskRelationDTO {
    private Long id;
    private String code;
    private String title;
    private TaskStatus status;
    private String assigneeName;
    private LocalDateTime dueDate;
    private Integer progress;
    private String deliverable;
    private String delayReason;
    private Boolean requiredSubtask;
}

package com.qnu.workmanagement.dto.response;

import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class TaskTraceDTO {
    private Long historyId;
    private Long taskId;
    private String taskCode;
    private String taskTitle;
    private TaskType taskType;
    private Long parentTaskId;
    private String parentTaskCode;
    private String parentTaskTitle;
    private String department;
    private Long actorId;
    private String actorName;
    private String action;
    private String details;
    private TaskStatus previousStatus;
    private TaskStatus nextStatus;
    private String previousStep;
    private String nextStep;
    private LocalDateTime createdAt;
}

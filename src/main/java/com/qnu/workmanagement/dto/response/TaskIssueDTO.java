package com.qnu.workmanagement.dto.response;

import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TaskIssueStatus;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class TaskIssueDTO {
    private Long id;
    private Long taskId;
    private String taskCode;
    private String taskTitle;
    private String title;
    private String description;
    private Long reportedById;
    private String reportedByName;
    private Long assignedToId;
    private String assignedToName;
    private LocalDateTime discoveredAt;
    private TaskIssueImpact impactLevel;
    private TaskIssueStatus status;
    private String rootCause;
    private String relatedProcess;
    private String relatedInformation;
    private String progressImpact;
    private String resultImpact;
    private String correctiveAction;
    private LocalDateTime resolvedAt;
    private String resolutionResult;
    private String evidenceUrl;
    private String lesson;
    private String preventionMeasure;
    private String processImprovement;
    private String applicableScope;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

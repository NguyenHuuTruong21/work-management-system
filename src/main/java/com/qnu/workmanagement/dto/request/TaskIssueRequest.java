package com.qnu.workmanagement.dto.request;

import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TaskIssueStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class TaskIssueRequest {
    @NotNull(message = "Công việc liên quan không được để trống")
    private Long taskId;

    @NotBlank(message = "Tiêu đề vấn đề không được để trống")
    @Size(max = 200, message = "Tiêu đề tối đa 200 ký tự")
    private String title;

    @NotBlank(message = "Nội dung vấn đề không được để trống")
    private String description;

    private Long assignedToId;
    private LocalDateTime discoveredAt;
    private TaskIssueImpact impactLevel;
    private TaskIssueStatus status;
    private String rootCause;

    @Size(max = 300, message = "Bộ phận hoặc bước xử lý tối đa 300 ký tự")
    private String relatedProcess;

    private String relatedInformation;
    private String progressImpact;
    private String resultImpact;
    private String correctiveAction;
    private LocalDateTime resolvedAt;
    private String resolutionResult;

    @Size(max = 1000, message = "Đường dẫn minh chứng tối đa 1000 ký tự")
    private String evidenceUrl;

    private String lesson;
    private String preventionMeasure;
    private String processImprovement;
    private String applicableScope;
}

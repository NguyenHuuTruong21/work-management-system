package com.qnu.workmanagement.dto.request;

import lombok.Data;

@Data
public class TaskDuplicateRequest {
    private Boolean copyGeneralInfo = true;
    private Boolean copyClassification = true;
    private Boolean copyReferences = true;
    private Boolean copyDepartment = true;
    private Boolean copyChecklists = true;
    private Boolean copyInputAttachments = false;
}

package com.qnu.workmanagement.dto.request;

import com.qnu.workmanagement.model.enums.TaskAssignmentDeclineReason;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class TaskAssignmentResponseRequest {
    @NotNull(message = "Vui lòng xác nhận hoặc từ chối tiếp nhận")
    private Boolean accepted;

    @Size(max = 2000, message = "Lý do từ chối tối đa 2000 ký tự")
    private String reason;

    private TaskAssignmentDeclineReason declineCategory;
}

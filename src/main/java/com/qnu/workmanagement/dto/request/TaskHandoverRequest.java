package com.qnu.workmanagement.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class TaskHandoverRequest {
    @NotBlank(message = "Vui lòng ghi nội dung bàn giao")
    @Size(max = 2000, message = "Nội dung bàn giao tối đa 2000 ký tự")
    private String handoverNote;

    private Long recipientId;

    private List<Long> attachmentIds;
}

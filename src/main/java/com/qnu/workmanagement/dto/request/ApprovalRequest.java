package com.qnu.workmanagement.dto.request;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ApprovalRequest {
    @Size(max = 2000, message = "Ghi chú duyệt tối đa 2000 ký tự")
    private String note;
}

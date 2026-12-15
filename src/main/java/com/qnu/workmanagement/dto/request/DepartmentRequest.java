package com.qnu.workmanagement.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class DepartmentRequest {
    @NotBlank(message = "Mã bộ phận không được để trống")
    @Size(max = 50)
    private String departmentCode;

    @NotBlank(message = "Tên bộ phận không được để trống")
    @Size(max = 100)
    private String departmentName;

    @Size(max = 2000)
    private String description;

    private Long managerId;
}

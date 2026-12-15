package com.qnu.workmanagement.dto.response;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class DepartmentDTO {
    private Long id;
    private String departmentCode;
    private String departmentName;
    private String description;
    private Long managerId;
    private String managerName;
    private Boolean active;
    private Long employeeCount;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

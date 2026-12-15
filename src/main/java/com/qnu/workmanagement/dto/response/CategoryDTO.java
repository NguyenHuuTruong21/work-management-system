package com.qnu.workmanagement.dto.response;

import com.qnu.workmanagement.model.enums.TaskType;
import lombok.Data;
import java.time.LocalDateTime;

@Data
public class CategoryDTO {
    private Long id;
    private String code;
    private String name;
    private String description;
    private String color;
    private TaskType defaultTaskType;
    private String defaultDepartment;
    private Boolean active;
    private long taskCount;
    private LocalDateTime createdAt;
}

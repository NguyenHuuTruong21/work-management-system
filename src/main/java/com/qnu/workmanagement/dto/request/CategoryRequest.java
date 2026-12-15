package com.qnu.workmanagement.dto.request;

import com.qnu.workmanagement.model.enums.TaskType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CategoryRequest {
    @NotBlank(message = "Tên danh mục không được để trống")
    private String name;
    private String description;
    private String color;
    @Size(max = 50, message = "Mã danh mục tối đa 50 ký tự")
    private String code;
    private TaskType defaultTaskType;
    @Size(max = 100)
    private String defaultDepartment;
}
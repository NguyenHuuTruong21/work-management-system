package com.qnu.workmanagement.dto.request;

import com.qnu.workmanagement.model.enums.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class UserUpdateRequest {
    @NotBlank
    private String fullName;

    @NotBlank @Email
    private String email;

    private String phone;
    private Role role;
    private String department;
    private String departmentCode;
    private String employeeCode;
    private String position;
    private java.time.LocalDate joinedAt;
    private String avatarUrl;
}

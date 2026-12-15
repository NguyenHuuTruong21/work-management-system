package com.qnu.workmanagement.dto.request;

import com.qnu.workmanagement.model.enums.Role;
import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class UserCreateRequest {
    @NotBlank @Size(min = 3, max = 50)
    private String username;

    @NotBlank @Size(min = 6)
    private String password;

    @NotBlank @Size(max = 100)
    private String fullName;

    @NotBlank @Email
    private String email;

    private String phone;

    @NotNull
    private Role role;

    private String department;
    private String departmentCode;
    private String employeeCode;
    private String position;
    private java.time.LocalDate joinedAt;
}
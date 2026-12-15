package com.qnu.workmanagement.dto.response;

import com.qnu.workmanagement.model.enums.Role;
import lombok.Data;
import java.time.LocalDateTime;

@Data
public class UserDTO {
    private Long id;
    private String username;
    private String fullName;
    private String email;
    private String phone;
    private Role role;
    private String department;
    private String departmentCode;
    private String employeeCode;
    private String position;
    private java.time.LocalDate joinedAt;
    private String avatarUrl;
    private Boolean isActive;
    private Boolean deleted;
    private Boolean accountLocked;
    private LocalDateTime lastLogin;
    private LocalDateTime createdAt;
}
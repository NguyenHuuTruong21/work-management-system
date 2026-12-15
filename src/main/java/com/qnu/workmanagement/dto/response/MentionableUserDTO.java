package com.qnu.workmanagement.dto.response;

import com.qnu.workmanagement.model.enums.Role;
import lombok.Data;

@Data
public class MentionableUserDTO {
    private Long id;
    private String username;
    private String fullName;
    private String avatarUrl;
    private Role role;
    private String department;
}

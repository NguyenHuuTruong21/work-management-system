package com.qnu.workmanagement.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class CommentRequest {
    @NotBlank(message = "Nội dung không được để trống")
    private String content;

    private Long parentCommentId;

    private List<Long> mentionedUserIds;
}
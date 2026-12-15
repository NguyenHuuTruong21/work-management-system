package com.qnu.workmanagement.dto.response;

import lombok.Data;
import java.time.LocalDateTime;
import java.util.List;

@Data
public class CommentDTO {
    private Long id;
    private String content;
    private Long taskId;
    private Long userId;
    private String userName;
    private String userAvatar;
    private Long parentCommentId;
    private String parentCommentUserName;
    private String parentCommentContent;
    private List<MentionableUserDTO> mentionedUsers;
    private boolean deleted;
    private boolean edited;
    private boolean pinned;
    private Long pinnedById;
    private String pinnedByName;
    private LocalDateTime pinnedAt;
    private LocalDateTime unpinnedAt;
    private List<AttachmentDTO> attachments;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

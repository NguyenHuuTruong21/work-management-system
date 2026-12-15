package com.qnu.workmanagement.dto.response;

import com.qnu.workmanagement.model.enums.AttachmentType;
import lombok.Data;
import java.time.LocalDateTime;

@Data
public class AttachmentDTO {
    private Long id;
    private String fileName;
    private String fileUrl;
    private Long fileSize;
    private String mimeType;
    private String note;
    private String outputVersion;
    private AttachmentType attachmentType;
    private Long taskId;
    private Long uploadedById;
    private String uploadedByName;
    private LocalDateTime createdAt;
    private Long commentId;
}

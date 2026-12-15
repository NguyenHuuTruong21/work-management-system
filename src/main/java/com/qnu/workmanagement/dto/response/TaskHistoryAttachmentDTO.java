package com.qnu.workmanagement.dto.response;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class TaskHistoryAttachmentDTO {
    private Long attachmentId;
    private String fileName;
    private String fileUrl;
    private Long fileSize;
    private String mimeType;
    private String outputVersion;
    private String uploadedByName;
    private LocalDateTime uploadedAt;
}

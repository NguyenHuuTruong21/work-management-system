package com.qnu.workmanagement.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TaskHistoryAttachment {
    @Column(name = "attachment_id")
    private Long attachmentId;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "file_url", nullable = false, length = 500)
    private String fileUrl;

    @Column(name = "file_size")
    private Long fileSize;

    @Column(name = "mime_type", length = 100)
    private String mimeType;

    @Column(name = "output_version", length = 50)
    private String outputVersion;

    @Column(name = "uploaded_by_name", length = 100)
    private String uploadedByName;

    @Column(name = "uploaded_at")
    private LocalDateTime uploadedAt;
}

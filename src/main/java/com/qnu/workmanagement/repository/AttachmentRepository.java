package com.qnu.workmanagement.repository;

import com.qnu.workmanagement.model.enums.AttachmentType;
import com.qnu.workmanagement.model.entity.Attachment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AttachmentRepository extends JpaRepository<Attachment, Long> {
    boolean existsByUploadedBy_Id(Long userId);

    List<Attachment> findByTaskId(Long taskId);
    List<Attachment> findByTaskIdAndAttachmentTypeNot(Long taskId, AttachmentType attachmentType);
    List<Attachment> findByTaskIdAndAttachmentType(Long taskId, AttachmentType attachmentType);
    List<Attachment> findByCommentId(Long commentId);

    long countByTaskId(Long taskId);

    void deleteByTaskId(Long taskId);
}

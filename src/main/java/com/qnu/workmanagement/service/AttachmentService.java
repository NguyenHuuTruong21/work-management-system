package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.response.AttachmentDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Attachment;
import com.qnu.workmanagement.model.entity.Comment;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.AttachmentType;
import com.qnu.workmanagement.repository.AttachmentRepository;
import com.qnu.workmanagement.repository.CommentRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AttachmentService {

    private final AttachmentRepository attachmentRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final FileStorageService fileStorageService;
    private final TaskAccessService taskAccessService;
    private final ModelMapper modelMapper;
    private final CommentRepository commentRepository;

    public List<AttachmentDTO> getByTask(Long taskId, Long userId, Role role) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy task"));
        taskAccessService.assertCanView(task, userId, role);
        return attachmentRepository.findByTaskIdAndAttachmentTypeNot(taskId, AttachmentType.COMMENT).stream()
                .map(this::toDTO).collect(Collectors.toList());
    }

    public List<AttachmentDTO> getCommentImagesByTask(Long taskId, Long userId, Role role) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy task"));
        taskAccessService.assertCanView(task, userId, role);
        return attachmentRepository.findByTaskIdAndAttachmentType(taskId, AttachmentType.COMMENT).stream()
                .map(this::toDTO).collect(Collectors.toList());
    }

    public List<AttachmentDTO> getByComment(Long taskId, Long commentId, Long userId, Role role) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy task"));
        taskAccessService.assertCanView(task, userId, role);
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy bình luận"));
        if (!task.getId().equals(comment.getTask().getId())) {
            throw new BusinessException("Bình luận không thuộc công việc");
        }
        return attachmentRepository.findByCommentId(commentId).stream()
                .filter(attachment -> attachment.getAttachmentType() == AttachmentType.COMMENT)
                .map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional
    public AttachmentDTO upload(Long taskId, MultipartFile file, AttachmentType attachmentType,
            String note, String outputVersion, Long commentId, Long userId, Role role) {
        taskAccessService.assertCanContributeToTask(role);
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy task"));
        taskAccessService.assertCanInteractWithTask(task, userId, role);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy user"));

        Comment comment = null;
        if (commentId != null) {
            comment = commentRepository.findById(commentId)
                    .orElseThrow(() -> new BusinessException("Không tìm thấy bình luận"));
            if (!task.getId().equals(comment.getTask().getId())) {
                throw new BusinessException("Ảnh không thuộc bình luận của công việc");
            }
            if (comment.isDeleted()) {
                throw new BusinessException("Không thể đính kèm ảnh vào bình luận đã xóa");
            }
            if (!comment.getUser().getId().equals(userId)) {
                throw new BusinessException("Chỉ tác giả bình luận mới được đính kèm ảnh");
            }
            attachmentType = AttachmentType.COMMENT;
            String contentType = file.getContentType();
            if (contentType == null
                    || !(contentType.equalsIgnoreCase("image/png")
                            || contentType.equalsIgnoreCase("image/jpeg")
                            || contentType.equalsIgnoreCase("image/jpg"))) {
                throw new BusinessException("Chỉ hỗ trợ ảnh PNG, JPG hoặc JPEG");
            }
            if (file.getSize() > 5 * 1024 * 1024) {
                throw new BusinessException("Dung lượng ảnh tối đa là 5MB");
            }
        }

        String fileUrl = fileStorageService.store(file, "tasks/" + taskId);

        Attachment attachment = Attachment.builder()
                .fileName(file.getOriginalFilename())
                .fileUrl(fileUrl)
                .fileSize(file.getSize())
                .mimeType(file.getContentType())
                .note(note != null && !note.isBlank() ? note.trim() : null)
                .outputVersion(attachmentType == AttachmentType.OUTPUT
                        && outputVersion != null && !outputVersion.isBlank()
                                ? outputVersion.trim()
                                : null)
                .attachmentType(attachmentType != null ? attachmentType : AttachmentType.OTHER)
                .task(task)
                .uploadedBy(user)
                .comment(comment)
                .build();

        return toDTO(attachmentRepository.save(attachment));
    }

    @Transactional
    public void delete(Long id, Long userId, Role role) {
        taskAccessService.assertCanContributeToTask(role);
        Attachment a = attachmentRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy file"));
        taskAccessService.assertCanInteractWithTask(a.getTask(), userId, role);
        if (!a.getUploadedBy().getId().equals(userId)) {
            throw new BusinessException("Bạn không có quyền xóa file này");
        }
        fileStorageService.delete(a.getFileUrl());
        attachmentRepository.delete(a);
    }

    private AttachmentDTO toDTO(Attachment a) {
        AttachmentDTO dto = modelMapper.map(a, AttachmentDTO.class);
        dto.setTaskId(a.getTask().getId());
        dto.setUploadedById(a.getUploadedBy().getId());
        dto.setUploadedByName(a.getUploadedBy().getFullName());
        dto.setCommentId(a.getComment() != null ? a.getComment().getId() : null);
        return dto;
    }
}

package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Attachment;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.TaskHistory;
import com.qnu.workmanagement.model.entity.TaskHistoryAttachment;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.repository.AttachmentRepository;
import com.qnu.workmanagement.repository.TaskHistoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class TaskHistoryService {
    private final TaskHistoryRepository taskHistoryRepository;
    private final AttachmentRepository attachmentRepository;

    @Transactional
    public void recordEvent(Task task, User actor, String action, String details) {
        taskHistoryRepository.save(TaskHistory.builder()
                .task(task)
                .actor(actor)
                .action(action)
                .details(details)
                .build());
    }

    @Transactional
    public void recordTransition(Task task, User actor, String action, TaskStatus previousStatus,
            TaskStatus nextStatus, String previousStep, String nextStep, String details) {
        List<TaskHistoryAttachment> attachmentSnapshots = attachmentRepository.findByTaskId(task.getId()).stream()
                .map(this::snapshot)
                .toList();
        taskHistoryRepository.save(TaskHistory.builder()
                .task(task)
                .actor(actor)
                .action(action)
                .details(details)
                .previousStatus(previousStatus)
                .nextStatus(nextStatus)
                .previousStep(previousStep)
                .nextStep(nextStep)
                .attachments(attachmentSnapshots)
                .build());
    }

    @Transactional
    public void recordHandover(Task task, User actor, String details, List<Attachment> attachments) {
        List<TaskHistoryAttachment> attachmentSnapshots = attachments.stream()
                .map(this::snapshot)
                .toList();
        taskHistoryRepository.save(TaskHistory.builder()
                .task(task)
                .actor(actor)
                .action("TASK_HANDOVER")
                .details(details)
                .attachments(attachmentSnapshots)
                .build());
    }

    private TaskHistoryAttachment snapshot(Attachment attachment) {
        return TaskHistoryAttachment.builder()
                .attachmentId(attachment.getId())
                .fileName(attachment.getFileName())
                .fileUrl(attachment.getFileUrl())
                .fileSize(attachment.getFileSize())
                .mimeType(attachment.getMimeType())
                .outputVersion(attachment.getOutputVersion())
                .uploadedByName(attachment.getUploadedBy() != null
                        ? attachment.getUploadedBy().getFullName() : null)
                .uploadedAt(attachment.getCreatedAt())
                .build();
    }
}

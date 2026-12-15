package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Attachment;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.TaskHistory;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.repository.AttachmentRepository;
import com.qnu.workmanagement.repository.TaskHistoryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskHistoryServiceTest {
    @Mock
    private TaskHistoryRepository taskHistoryRepository;
    @Mock
    private AttachmentRepository attachmentRepository;
    @InjectMocks
    private TaskHistoryService taskHistoryService;

    @Test
    void recordsTransitionWithImmutableAttachmentSnapshot() {
        User actor = User.builder().id(2L).fullName("Staff").build();
        Task task = Task.builder().id(32L).build();
        when(attachmentRepository.findByTaskId(32L)).thenReturn(List.of(Attachment.builder()
                .id(41L)
                .fileName("evidence.pdf")
                .fileUrl("/uploads/tasks/evidence.pdf")
                .fileSize(120L)
                .mimeType("application/pdf")
                .uploadedBy(actor)
                .createdAt(LocalDateTime.now())
                .build()));

        taskHistoryService.recordTransition(task, actor, "STATUS_CHANGED", TaskStatus.TODO,
                TaskStatus.CONFIRMED, "TODO", "CONFIRMED", "Đã xác nhận");

        ArgumentCaptor<TaskHistory> historyCaptor = ArgumentCaptor.forClass(TaskHistory.class);
        verify(taskHistoryRepository).save(historyCaptor.capture());
        TaskHistory history = historyCaptor.getValue();
        assertEquals(TaskStatus.TODO, history.getPreviousStatus());
        assertEquals(TaskStatus.CONFIRMED, history.getNextStatus());
        assertEquals("TODO", history.getPreviousStep());
        assertEquals("CONFIRMED", history.getNextStep());
        assertEquals(actor, history.getActor());
        assertEquals("evidence.pdf", history.getAttachments().get(0).getFileName());
        assertEquals(41L, history.getAttachments().get(0).getAttachmentId());
    }

    @Test
    void recordsNonTransitionAuditEvents() {
        User actor = User.builder().id(2L).fullName("Staff").build();
        Task task = Task.builder().id(32L).build();

        taskHistoryService.recordEvent(task, actor, "COMMENT_ADDED", "Bình luận: Đã xử lý");

        ArgumentCaptor<TaskHistory> historyCaptor = ArgumentCaptor.forClass(TaskHistory.class);
        verify(taskHistoryRepository).save(historyCaptor.capture());
        assertEquals(task, historyCaptor.getValue().getTask());
        assertEquals(actor, historyCaptor.getValue().getActor());
        assertEquals("COMMENT_ADDED", historyCaptor.getValue().getAction());
        assertEquals("Bình luận: Đã xử lý", historyCaptor.getValue().getDetails());
    }
}

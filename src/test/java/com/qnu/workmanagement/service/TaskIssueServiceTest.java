package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.TaskIssueRequest;
import com.qnu.workmanagement.dto.response.TaskIssueDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.TaskIssue;
import com.qnu.workmanagement.model.entity.TaskLessonLearned;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskIssueStatus;
import com.qnu.workmanagement.repository.TaskIssueRepository;
import com.qnu.workmanagement.repository.TaskLessonLearnedRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskIssueServiceTest {
    @Mock
    private TaskIssueRepository issueRepository;
    @Mock
    private TaskLessonLearnedRepository lessonRepository;
    @Mock
    private TaskRepository taskRepository;
    @Mock
    private UserRepository userRepository;
    @Spy
    private TaskAccessService taskAccessService = new TaskAccessService();
    @InjectMocks
    private TaskIssueService service;

    @Test
    void createsIssueWithReporterCorrectiveOwnerAndLesson() {
        User reporter = User.builder().id(7L).fullName("Nguyen Van A").build();
        User assignee = User.builder().id(8L).fullName("Tran Van B").build();
        Task task = Task.builder().id(15L).code("TK-15").title("Prepare report")
                .creator(reporter).assignee(reporter).build();
        LocalDateTime discoveredAt = LocalDateTime.of(2026, 12, 1, 9, 0);
        AtomicReference<TaskLessonLearned> savedLesson = new AtomicReference<>();
        when(taskRepository.findById(15L)).thenReturn(Optional.of(task));
        when(userRepository.findById(7L)).thenReturn(Optional.of(reporter));
        when(userRepository.findById(8L)).thenReturn(Optional.of(assignee));
        when(issueRepository.save(any(TaskIssue.class))).thenAnswer(invocation -> {
            TaskIssue issue = invocation.getArgument(0);
            issue.setId(21L);
            return issue;
        });
        when(lessonRepository.findByIssueId(21L)).thenAnswer(invocation -> Optional.ofNullable(savedLesson.get()));
        when(lessonRepository.save(any(TaskLessonLearned.class))).thenAnswer(invocation -> {
            TaskLessonLearned lesson = invocation.getArgument(0);
            savedLesson.set(lesson);
            return lesson;
        });

        TaskIssueRequest request = new TaskIssueRequest();
        request.setTaskId(15L);
        request.setTitle("Missing source data");
        request.setDescription("The source document did not arrive.");
        request.setDiscoveredAt(discoveredAt);
        request.setStatus(TaskIssueStatus.RESOLVED);
        request.setAssignedToId(8L);
        request.setCorrectiveAction("Request and validate the source again.");
        request.setResolutionResult("The report was completed.");
        request.setLesson("Confirm source availability before starting.");
        request.setPreventionMeasure("Add a source checklist.");

        TaskIssueDTO result = service.create(request, 7L, Role.STAFF);

        assertEquals(15L, result.getTaskId());
        assertEquals("Nguyen Van A", result.getReportedByName());
        assertEquals("Tran Van B", result.getAssignedToName());
        assertEquals(discoveredAt, result.getDiscoveredAt());
        assertNotNull(result.getResolvedAt());
        assertEquals("Confirm source availability before starting.", result.getLesson());
        verify(lessonRepository).save(any(TaskLessonLearned.class));
    }

    @Test
    void doesNotCloseIssueWithoutResolutionResult() {
        User reporter = User.builder().id(7L).fullName("Nguyen Van A").build();
        Task task = Task.builder().id(15L).creator(reporter).assignee(reporter).build();
        when(taskRepository.findById(15L)).thenReturn(Optional.of(task));
        when(userRepository.findById(7L)).thenReturn(Optional.of(reporter));

        TaskIssueRequest request = new TaskIssueRequest();
        request.setTaskId(15L);
        request.setTitle("Missing source data");
        request.setDescription("The source document did not arrive.");
        request.setStatus(TaskIssueStatus.CLOSED);

        assertThrows(BusinessException.class, () -> service.create(request, 7L, Role.STAFF));
        verify(issueRepository, never()).save(any(TaskIssue.class));
    }
}

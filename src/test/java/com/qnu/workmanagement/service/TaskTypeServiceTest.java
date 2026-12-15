package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.TaskCreateRequest;
import com.qnu.workmanagement.dto.request.TaskUpdateRequest;
import com.qnu.workmanagement.dto.response.TaskDTO;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.model.enums.TicketAffectedScope;
import com.qnu.workmanagement.repository.AttachmentRepository;
import com.qnu.workmanagement.repository.CategoryRepository;
import com.qnu.workmanagement.repository.CommentRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.TaskHistoryRepository;
import com.qnu.workmanagement.repository.TaskDeadlineExtensionRepository;
import com.qnu.workmanagement.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskTypeServiceTest {

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private TaskHistoryRepository taskHistoryRepository;

    @Mock
    private TaskHistoryService taskHistoryService;

    @Mock
    private TaskDeadlineExtensionRepository deadlineExtensionRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private CommentRepository commentRepository;

    @Mock
    private AttachmentRepository attachmentRepository;

    @Mock
    private NotificationService notificationService;

    @Spy
    private ModelMapper modelMapper = new ModelMapper();

    @Spy
    private TaskWorkflowService workflowService = new TaskWorkflowService();

    @Spy
    private TaskSlaService taskSlaService = new TaskSlaService();

    @Spy
    private TaskAccessService taskAccessService = new TaskAccessService();

    @InjectMocks
    private TaskService taskService;

    private User sampleUser;

    @BeforeEach
    void setUp() {
        sampleUser = User.builder()
                .id(1L)
                .username("testuser")
                .fullName("Test User")
                .role(Role.DIRECTOR)
                .isActive(true)
                .build();
    }

    @Test
    @DisplayName("Tạo task với TaskType cụ thể (SUPPORT)")
    void testCreateTaskWithSpecificType() {
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Hỗ trợ lỗi mạng");
        request.setPriority(Priority.HIGH);
        request.setTaskType(TaskType.SUPPORT);
        request.setSupportImpactLevel(TaskIssueImpact.HIGH);
        request.setAffectedScope(TicketAffectedScope.UNIT);

        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> {
            Task t = invocation.getArgument(0);
            t.setId(100L);
            return t;
        });

        TaskDTO created = taskService.create(request, 1L, Role.DIRECTOR);

        assertNotNull(created);
        assertEquals(TaskType.SUPPORT, created.getTaskType());
        assertEquals("Hỗ trợ lỗi mạng", created.getTitle());
    }

    @Test
    @DisplayName("Tạo task khi không truyền TaskType sẽ mặc định là NORMAL")
    void testCreateTaskWithDefaultNormalType() {
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Soạn tài liệu họp");
        request.setPriority(Priority.MEDIUM);
        request.setTaskType(null); // Không truyền taskType

        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> {
            Task t = invocation.getArgument(0);
            t.setId(101L);
            return t;
        });

        TaskDTO created = taskService.create(request, 1L, Role.DIRECTOR);

        assertNotNull(created);
        assertEquals(TaskType.NORMAL, created.getTaskType());
    }

    @Test
    @DisplayName("Cập nhật TaskType của task thành EMERGENCY")
    void testUpdateTaskType() {
        Task existingTask = Task.builder()
                .id(200L)
                .title("Sự cố sập máy chủ")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.TODO)
                .priority(Priority.URGENT)
                .creator(sampleUser)
                .build();

        TaskUpdateRequest updateRequest = new TaskUpdateRequest();
        updateRequest.setTaskType(TaskType.EMERGENCY);

        when(taskRepository.findById(200L)).thenReturn(Optional.of(existingTask));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO updated = taskService.update(200L, updateRequest, 1L, Role.DIRECTOR);

        assertNotNull(updated);
        assertEquals(TaskType.EMERGENCY, updated.getTaskType());
        assertEquals(TaskStatus.URGENT, updated.getStatus());
        assertEquals(0, updated.getProgress());
    }

    @Test
    @DisplayName("Không cho đổi loại sau khi quy trình đã bắt đầu")
    void testCannotChangeTaskTypeAfterWorkflowStarted() {
        Task existingTask = Task.builder()
                .id(201L)
                .title("Công việc đang thực hiện")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.DOING)
                .priority(Priority.MEDIUM)
                .creator(sampleUser)
                .build();
        TaskUpdateRequest updateRequest = new TaskUpdateRequest();
        updateRequest.setTaskType(TaskType.EMERGENCY);

        when(taskRepository.findById(201L)).thenReturn(Optional.of(existingTask));

        assertThrows(com.qnu.workmanagement.exception.BusinessException.class,
                () -> taskService.update(201L, updateRequest, 1L, Role.DIRECTOR));
    }

    @Test
    @DisplayName("Tìm kiếm task theo TaskType")
    void testSearchTasksByType() {
        Pageable pageable = PageRequest.of(0, 10);
        Task supportTask = Task.builder()
                .id(301L)
                .title("Ticket hỗ trợ 1")
                .taskType(TaskType.SUPPORT)
                .status(TaskStatus.TODO)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .build();

        Page<Task> page = new PageImpl<>(List.of(supportTask));

        when(taskRepository.searchVisibleTasks(eq(null), eq(TaskType.SUPPORT), eq(null), eq(null), eq(null), eq(null),
                eq(null),
                eq(true), eq(false), eq(false), eq(false), eq(null), eq(1L), any(), eq(pageable)))
                .thenReturn(page);

        Page<TaskDTO> result = taskService.search(null, TaskType.SUPPORT, null, null, null, null, null, pageable,
                1L, Role.ADMIN);

        assertNotNull(result);
        assertEquals(1, result.getTotalElements());
        assertEquals(TaskType.SUPPORT, result.getContent().get(0).getTaskType());
        verify(taskRepository).searchVisibleTasks(null, TaskType.SUPPORT, null, null, null, null, null,
                true, false, false, false, null, 1L,
                List.of(TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW,
                        TaskStatus.PENDING_APPROVAL), pageable);
    }
}

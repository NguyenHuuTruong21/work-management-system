package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.TaskCreateRequest;
import com.qnu.workmanagement.dto.request.TaskDuplicateRequest;
import com.qnu.workmanagement.dto.request.TaskUpdateRequest;
import com.qnu.workmanagement.dto.request.DeadlineExtensionRequest;
import com.qnu.workmanagement.dto.request.TaskExecutionUpdateRequest;
import com.qnu.workmanagement.dto.response.DeadlineExtensionDTO;
import com.qnu.workmanagement.model.entity.Category;
import com.qnu.workmanagement.model.entity.Attachment;
import com.qnu.workmanagement.dto.response.TaskDTO;
import com.qnu.workmanagement.dto.response.TaskQueueItemDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.TaskHistory;
import com.qnu.workmanagement.model.entity.TaskDeadlineExtension;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskListView;
import com.qnu.workmanagement.model.enums.TaskWorkQueue;
import com.qnu.workmanagement.model.enums.TaskAssignmentStatus;
import com.qnu.workmanagement.model.enums.TaskAssignmentDeclineReason;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.model.enums.AttachmentType;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.model.enums.TicketAffectedScope;
import com.qnu.workmanagement.model.enums.DeadlineExtensionStatus;
import com.qnu.workmanagement.model.enums.DeadlineExtensionReasonCategory;
import com.qnu.workmanagement.model.enums.DelayNature;
import com.qnu.workmanagement.model.enums.DelayReasonCategory;
import com.qnu.workmanagement.repository.AttachmentRepository;
import com.qnu.workmanagement.repository.CategoryRepository;
import com.qnu.workmanagement.repository.CommentRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.TaskHistoryRepository;
import com.qnu.workmanagement.repository.TaskDeadlineExtensionRepository;
import com.qnu.workmanagement.repository.TicketRatingRepository;
import com.qnu.workmanagement.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskServiceTest {

    @Mock private TaskRepository taskRepository;
    @Mock private UserRepository userRepository;
    @Mock private CategoryRepository categoryRepository;
    @Mock private CommentRepository commentRepository;
    @Mock private AttachmentRepository attachmentRepository;
    @Mock private NotificationService notificationService;
    @Mock private TaskWorkflowService workflowService;
    @Mock private TaskSlaService taskSlaService;
    @Mock private TaskAccessService taskAccessService;
    @Mock private ModelMapper modelMapper;
    @Mock private TaskHistoryRepository taskHistoryRepository;
    @Mock private TaskHistoryService taskHistoryService;
    @Mock private TaskDeadlineExtensionRepository deadlineExtensionRepository;
    @Mock private TicketRatingRepository ticketRatingRepository;
    @Mock private FileStorageService fileStorageService;

    @InjectMocks
    private TaskService taskService;

    @Test
    void directorCanCreateUnassignedTaskWithoutAProject() {
        User director = User.builder().id(1L).role(Role.DIRECTOR).isActive(true).build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(director));
        when(workflowService.getDefaultInitialStatus(TaskType.NORMAL)).thenReturn(TaskStatus.TODO);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenAnswer(invocation -> {
            Task saved = invocation.getArgument(0);
            TaskDTO dto = new TaskDTO();
            dto.setTaskType(saved.getTaskType());
            dto.setAssigneeId(saved.getAssignee() == null ? null : saved.getAssignee().getId());
            return dto;
        });
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Independent task");
        request.setPriority(Priority.HIGH);

        TaskDTO created = taskService.create(request, director.getId(), Role.DIRECTOR);

        assertEquals(TaskType.NORMAL, created.getTaskType());
        assertNull(created.getAssigneeId());
    }

    @Test
    void createsChildWithOnlyItsOwnTaskDataAndRecordsCreation() {
        User director = User.builder().id(1L).role(Role.DIRECTOR).isActive(true).build();
        Task parent = Task.builder()
                .id(10L)
                .title("Parent task")
                .status(TaskStatus.DONE)
                .progress(100)
                .archived(false)
                .build();
        when(userRepository.findById(director.getId())).thenReturn(Optional.of(director));
        when(taskRepository.findById(parent.getId())).thenReturn(Optional.of(parent));
        when(workflowService.getDefaultInitialStatus(TaskType.NORMAL)).thenReturn(TaskStatus.TODO);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Child task");
        request.setPriority(Priority.HIGH);
        request.setParentTaskId(parent.getId());

        taskService.create(request, director.getId(), Role.DIRECTOR);

        org.mockito.ArgumentCaptor<Task> taskCaptor = org.mockito.ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).save(taskCaptor.capture());
        Task child = taskCaptor.getValue();
        assertEquals(parent, child.getParentTask());
        assertEquals(TaskStatus.TODO, child.getStatus());
        assertEquals(0, child.getProgress());
        assertNull(child.getAssignee());
        verify(taskAccessService).assertCanView(parent, director.getId(), Role.DIRECTOR);
        verify(taskHistoryService).recordTransition(
                child, director, "CREATED", null, TaskStatus.TODO, null, "TODO", "Tạo công việc");
    }

    @Test
    void cannotCreateChildOfTaskUserCannotView() {
        User director = User.builder().id(1L).role(Role.DIRECTOR).isActive(true).build();
        Task parent = Task.builder().id(10L).archived(false).build();
        when(userRepository.findById(director.getId())).thenReturn(Optional.of(director));
        when(taskRepository.findById(parent.getId())).thenReturn(Optional.of(parent));
        doThrow(new AccessDeniedException("forbidden"))
                .when(taskAccessService).assertCanView(parent, director.getId(), Role.DIRECTOR);

        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Child task");
        request.setPriority(Priority.HIGH);
        request.setParentTaskId(parent.getId());

        assertThrows(AccessDeniedException.class,
                () -> taskService.create(request, director.getId(), Role.DIRECTOR));
        verify(taskRepository, never()).save(any(Task.class));
    }

    @Test
    void duplicateCreatesFreshTaskAndHonorsSelectedComponents() {
        User director = User.builder().id(1L).role(Role.DIRECTOR).isActive(true).build();
        User assignee = User.builder().id(2L).role(Role.STAFF).isActive(true).build();
        Task source = Task.builder()
                .id(10L)
                .code("TASK-SOURCE")
                .title("Process document")
                .description("Document details\n\nCHECKLIST THỰC HIỆN:\n[ ] Review")
                .taskType(TaskType.DOCUMENT_PROCESSING)
                .priority(Priority.HIGH)
                .requiresApproval(true)
                .status(TaskStatus.DONE)
                .progress(100)
                .department("Operations")
                .sourceType("Incoming letter")
                .referenceCode("REF-1")
                .relatedUnit("Unit A")
                .deliverable("CHECKLIST NGHIỆM THU:\n[ ] Verify")
                .assignee(assignee)
                .archived(false)
                .build();
        TaskDuplicateRequest options = new TaskDuplicateRequest();
        options.setCopyChecklists(false);
        options.setCopyReferences(false);
        options.setCopyDepartment(false);

        when(taskRepository.findById(10L)).thenReturn(Optional.of(source));
        when(userRepository.findById(director.getId())).thenReturn(Optional.of(director));
        when(workflowService.getDefaultInitialStatus(TaskType.DOCUMENT_PROCESSING)).thenReturn(TaskStatus.TODO);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> {
            Task saved = invocation.getArgument(0);
            saved.setId(20L);
            return saved;
        });
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.duplicate(10L, options, director.getId(), Role.DIRECTOR);

        org.mockito.ArgumentCaptor<Task> taskCaptor = org.mockito.ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).save(taskCaptor.capture());
        Task duplicate = taskCaptor.getValue();
        assertEquals(TaskStatus.TODO, duplicate.getStatus());
        assertEquals(0, duplicate.getProgress());
        assertEquals("Document details", duplicate.getDescription());
        assertNull(duplicate.getDeliverable());
        assertNull(duplicate.getSourceType());
        assertNull(duplicate.getDepartment());
        assertNull(duplicate.getAssignee());
        assertNull(duplicate.getAssignedReviewer());
        assertEquals(true, duplicate.getRequiresApproval());
    }

    @Test
    void duplicateCopiesOnlyInputAttachmentsWhenSelected() {
        User director = User.builder().id(1L).role(Role.DIRECTOR).isActive(true).build();
        Task source = Task.builder()
                .id(10L)
                .code("TASK-SOURCE")
                .title("Source")
                .taskType(TaskType.NORMAL)
                .priority(Priority.MEDIUM)
                .archived(false)
                .build();
        Attachment input = Attachment.builder()
                .fileName("brief.pdf")
                .fileUrl("/uploads/tasks/10/brief.pdf")
                .fileSize(120L)
                .attachmentType(AttachmentType.INPUT)
                .task(source)
                .uploadedBy(director)
                .build();
        Attachment output = Attachment.builder()
                .fileName("result.pdf")
                .fileUrl("/uploads/tasks/10/result.pdf")
                .attachmentType(AttachmentType.OUTPUT)
                .task(source)
                .uploadedBy(director)
                .build();
        TaskDuplicateRequest options = new TaskDuplicateRequest();
        options.setCopyInputAttachments(true);

        when(taskRepository.findById(10L)).thenReturn(Optional.of(source));
        when(userRepository.findById(director.getId())).thenReturn(Optional.of(director));
        when(workflowService.getDefaultInitialStatus(TaskType.NORMAL)).thenReturn(TaskStatus.TODO);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> {
            Task saved = invocation.getArgument(0);
            saved.setId(20L);
            return saved;
        });
        when(attachmentRepository.findByTaskId(10L)).thenReturn(List.of(input, output));
        when(fileStorageService.copy(input.getFileUrl(), "tasks/20")).thenReturn("/uploads/tasks/20/copy.pdf");
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.duplicate(10L, options, director.getId(), Role.DIRECTOR);

        org.mockito.ArgumentCaptor<Attachment> attachmentCaptor =
                org.mockito.ArgumentCaptor.forClass(Attachment.class);
        verify(attachmentRepository).save(attachmentCaptor.capture());
        assertEquals(AttachmentType.INPUT, attachmentCaptor.getValue().getAttachmentType());
        assertEquals("/uploads/tasks/20/copy.pdf", attachmentCaptor.getValue().getFileUrl());
    }

    @Test
    void managerTaskAutoAssignsTheOnlyActiveReviewer() {
        User manager = User.builder().id(2L).role(Role.MANAGER).department("Engineering").isActive(true).build();
        User staff = User.builder().id(3L).role(Role.STAFF).department("Engineering").isActive(true).build();
        User reviewer = User.builder().id(4L).role(Role.REVIEWER).isActive(true).build();
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Code API");
        request.setTaskType(TaskType.NORMAL);
        request.setPriority(Priority.HIGH);
        request.setAssigneeId(staff.getId());

        when(userRepository.findById(manager.getId())).thenReturn(Optional.of(manager));
        when(userRepository.findById(staff.getId())).thenReturn(Optional.of(staff));
        when(userRepository.findByRoleAndIsActiveTrue(Role.REVIEWER)).thenReturn(List.of(reviewer));
        when(workflowService.getDefaultInitialStatus(TaskType.NORMAL)).thenReturn(TaskStatus.TODO);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.create(request, manager.getId(), Role.MANAGER);

        org.mockito.ArgumentCaptor<Task> taskCaptor = org.mockito.ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).save(taskCaptor.capture());
        assertEquals(reviewer.getId(), taskCaptor.getValue().getAssignedReviewer().getId());
        assertEquals(BigDecimal.ZERO, taskCaptor.getValue().getActualHours());
    }

    @Test
    void managerCanCreateSupportTicketWithoutAProject() {
        User manager = User.builder().id(2L).role(Role.MANAGER).department("Engineering").isActive(true).build();
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Support ticket");
        request.setTaskType(TaskType.SUPPORT);
        request.setPriority(Priority.URGENT);
        request.setSupportImpactLevel(TaskIssueImpact.HIGH);
        request.setAffectedScope(TicketAffectedScope.UNIT);

        when(userRepository.findById(manager.getId())).thenReturn(Optional.of(manager));
        when(userRepository.findByRoleAndIsActiveTrue(Role.REVIEWER)).thenReturn(List.of());
        when(workflowService.getDefaultInitialStatus(TaskType.SUPPORT)).thenReturn(TaskStatus.OPEN);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.create(request, manager.getId(), Role.MANAGER);

        org.mockito.ArgumentCaptor<Task> taskCaptor = org.mockito.ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).save(taskCaptor.capture());
        Task created = taskCaptor.getValue();
        assertEquals(TaskType.SUPPORT, created.getTaskType());
        assertEquals(TaskStatus.OPEN, created.getStatus());
        assertEquals("Engineering", created.getDepartment());
        assertEquals(BigDecimal.ZERO, created.getActualHours());
        assertEquals(TaskIssueImpact.HIGH, created.getSupportImpactLevel());
        assertEquals(TicketAffectedScope.UNIT, created.getAffectedScope());
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = { "DIRECTOR", "STAFF", "REVIEWER" })
    void supportedRolesCanCreateSupportTickets(Role role) {
        User creator = User.builder().id(8L).role(role).isActive(true).build();
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Support ticket");
        request.setTaskType(TaskType.SUPPORT);
        request.setPriority(Priority.HIGH);
        request.setSupportImpactLevel(TaskIssueImpact.HIGH);
        request.setAffectedScope(TicketAffectedScope.UNIT);

        when(userRepository.findById(creator.getId())).thenReturn(Optional.of(creator));
        when(workflowService.getDefaultInitialStatus(TaskType.SUPPORT)).thenReturn(TaskStatus.OPEN);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.create(request, creator.getId(), role);

        verify(taskRepository).save(any(Task.class));
    }

    @Test
    void supportTicketRequiresImpactDetails() {
        User manager = User.builder().id(2L).role(Role.MANAGER).department("Engineering").isActive(true).build();
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Support ticket");
        request.setTaskType(TaskType.SUPPORT);

        when(userRepository.findById(manager.getId())).thenReturn(Optional.of(manager));

        assertThrows(BusinessException.class, () -> taskService.create(request, manager.getId(), Role.MANAGER));
        verify(taskRepository, never()).save(any(Task.class));
    }

    @Test
    void inactiveCategoryCannotBeAssignedToATask() {
        Task task = Task.builder()
                .id(1L)
                .creator(User.builder().id(2L).build())
                .build();
        TaskUpdateRequest request = new TaskUpdateRequest();
        request.setCategoryId(3L);
        when(taskRepository.findById(1L)).thenReturn(Optional.of(task));
        when(categoryRepository.findById(3L)).thenReturn(Optional.of(
                Category.builder().id(3L).name("Archived").active(false).build()));

        assertThrows(BusinessException.class,
                () -> taskService.update(1L, request, 2L, Role.MANAGER));
    }

    @Test
    void collaboratorChangesAreRecordedWithTheActorAndChangedNames() {
        User actor = User.builder().id(2L).fullName("Manager A").role(Role.MANAGER).build();
        User removedCollaborator = User.builder().id(3L).fullName("Staff B").build();
        User addedCollaborator = User.builder().id(4L).fullName("Staff C").build();
        Task task = Task.builder()
                .id(1L)
                .creator(actor)
                .collaborators(new HashSet<>(Set.of(removedCollaborator)))
                .build();
        TaskUpdateRequest request = new TaskUpdateRequest();
        request.setCollaboratorIds(Set.of(addedCollaborator.getId()));

        when(taskRepository.findById(1L)).thenReturn(Optional.of(task));
        when(userRepository.findById(actor.getId())).thenReturn(Optional.of(actor));
        when(userRepository.findAllById(request.getCollaboratorIds())).thenReturn(List.of(addedCollaborator));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(workflowService.getAllowedNextStatuses(
                any(), any(), org.mockito.ArgumentMatchers.anyBoolean())).thenReturn(Set.of());
        when(taskRepository.findByParentTaskIdAndArchivedFalse(1L)).thenReturn(List.of());
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.update(1L, request, actor.getId(), Role.MANAGER);

        org.mockito.ArgumentCaptor<TaskHistory> historyCaptor = org.mockito.ArgumentCaptor.forClass(TaskHistory.class);
        verify(taskHistoryRepository).save(historyCaptor.capture());
        assertEquals(actor, historyCaptor.getValue().getActor());
        assertEquals("COLLABORATORS_CHANGED", historyCaptor.getValue().getAction());
        assertEquals("Người phối hợp — Thêm: Staff C; Xóa: Staff B", historyCaptor.getValue().getDetails());
    }

    @Test
    void traceHistoryReturnsTaskAndActorDetailsWithinTheRequestedRange() {
        User actor = User.builder().id(8L).fullName("Staff").build();
        Task task = Task.builder()
                .id(10L)
                .code("TASK-10")
                .title("Legacy department")
                .build();
        LocalDateTime from = LocalDateTime.parse("2025-01-01T00:00:00");
        LocalDateTime to = LocalDateTime.parse("2025-12-31T23:59:59");
        TaskHistory event = TaskHistory.builder()
                .id(11L)
                .task(task)
                .actor(actor)
                .action("STATUS_CHANGED")
                .details("Started implementation")
                .previousStatus(TaskStatus.TODO)
                .nextStatus(TaskStatus.IN_PROGRESS)
                .createdAt(LocalDateTime.parse("2025-03-10T09:30:00"))
                .build();
        var pageable = PageRequest.of(0, 20);
        when(taskHistoryRepository.searchTraceEvents(
                eq("Legacy department"), eq(true), eq(from), eq(true), eq(to),
                eq(actor.getId()), eq(false), eq(null), eq(false), eq(false),
                any(), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of(event), pageable, 1));

        var result = taskService.traceHistory(" Legacy department ", from, to, pageable, actor.getId(), Role.STAFF);

        assertEquals(1, result.getTotalElements());
        assertEquals(10L, result.getContent().get(0).getTaskId());
        assertEquals("Staff", result.getContent().get(0).getActorName());
        assertEquals("Started implementation", result.getContent().get(0).getDetails());
        assertEquals(TaskStatus.TODO, result.getContent().get(0).getPreviousStatus());
        assertEquals(TaskStatus.IN_PROGRESS, result.getContent().get(0).getNextStatus());
    }

    @Test
    void traceHistoryRejectsAnInvalidDateRange() {
        LocalDateTime from = LocalDateTime.parse("2025-12-31T00:00:00");
        LocalDateTime to = LocalDateTime.parse("2025-01-01T00:00:00");

        assertThrows(BusinessException.class, () -> taskService.traceHistory(
                null, from, to, PageRequest.of(0, 20), 8L, Role.STAFF));
    }

    @Test
    void directorCanAssignTaskDirectlyToAnEmployee() {
        User director = User.builder().id(1L).role(Role.DIRECTOR).isActive(true).build();
        User staff = User.builder().id(10L).role(Role.STAFF).department("Engineering").isActive(true).build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(director));
        when(userRepository.findById(10L)).thenReturn(Optional.of(staff));
        when(workflowService.getDefaultInitialStatus(TaskType.NORMAL)).thenReturn(TaskStatus.TODO);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Assigned independently");
        request.setAssigneeId(10L);

        taskService.create(request, director.getId(), Role.DIRECTOR);

        org.mockito.ArgumentCaptor<Task> taskCaptor = org.mockito.ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).save(taskCaptor.capture());
        assertEquals(staff, taskCaptor.getValue().getAssignee());
        assertEquals("Engineering", taskCaptor.getValue().getDepartment());
    }

    @Test
    void directorCanAssignReviewerWhenCreatingTask() {
        User director = User.builder().id(1L).role(Role.DIRECTOR).isActive(true).build();
        User reviewer = User.builder().id(4L).role(Role.REVIEWER).isActive(true).build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(director));
        when(userRepository.findById(4L)).thenReturn(Optional.of(reviewer));
        when(workflowService.getDefaultInitialStatus(TaskType.NORMAL)).thenReturn(TaskStatus.TODO);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Reviewer assignment");
        request.setReviewerId(4L);

        taskService.create(request, 1L, Role.DIRECTOR);

        org.mockito.ArgumentCaptor<Task> taskCaptor = org.mockito.ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).save(taskCaptor.capture());
        assertEquals(reviewer, taskCaptor.getValue().getAssignedReviewer());
    }

    @Test
    void managerCreatedEmployeeTaskInheritsDepartmentAndSupervisor() {
        User manager = User.builder()
                .id(2L)
                .role(Role.MANAGER)
                .department("Engineering")
                .isActive(true)
                .build();
        User staff = User.builder()
                .id(3L)
                .role(Role.STAFF)
                .department("Engineering")
                .isActive(true)
                .build();
        TaskCreateRequest request = new TaskCreateRequest();
        request.setTitle("Department task");
        request.setPriority(Priority.HIGH);
        request.setAssigneeId(staff.getId());

        when(userRepository.findById(manager.getId())).thenReturn(Optional.of(manager));
        when(userRepository.findById(staff.getId())).thenReturn(Optional.of(staff));
        when(userRepository.findByRoleAndIsActiveTrue(Role.REVIEWER)).thenReturn(List.of());
        when(workflowService.getDefaultInitialStatus(any())).thenReturn(TaskStatus.TODO);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.create(request, manager.getId(), Role.MANAGER);

        org.mockito.ArgumentCaptor<Task> taskCaptor = org.mockito.ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).save(taskCaptor.capture());
        assertEquals(manager.getId(), taskCaptor.getValue().getSupervisor().getId());
        assertEquals("Engineering", taskCaptor.getValue().getDepartment());
        assertEquals(staff.getId(), taskCaptor.getValue().getAssignee().getId());
    }

    @Test
    void deletingTaskArchivesItInsteadOfRemovingItsHistory() {
        Task task = Task.builder()
                .id(11L)
                .creator(User.builder().id(2L).build())
                .archived(false)
                .build();
        User director = User.builder().id(1L).role(Role.DIRECTOR).build();
        when(taskRepository.findById(11L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(director));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        taskService.archive(11L, 1L, Role.DIRECTOR);

        assertTrue(task.getArchived());
        verify(taskRepository).save(task);
        verify(taskRepository, org.mockito.Mockito.never()).delete(any(Task.class));
        verify(taskHistoryRepository).save(any());
    }

    @Test
    void permanentlyDeletesTaskAndItsRelatedRecordsForDirector() {
        Task task = Task.builder()
                .id(11L)
                .creator(User.builder().id(2L).build())
                .archived(false)
                .build();
        when(taskRepository.findById(11L)).thenReturn(Optional.of(task));
        when(attachmentRepository.findByTaskId(11L)).thenReturn(List.of());
        when(taskHistoryRepository.findByTaskIdOrderByCreatedAtDesc(11L)).thenReturn(List.of());
        when(deadlineExtensionRepository.findByTaskIdOrderByCreatedAtDesc(11L)).thenReturn(List.of());

        taskService.deletePermanently(11L, Role.DIRECTOR);

        verify(taskRepository).detachChildren(11L);
        verify(taskRepository).deleteDependencyLinks(11L);
        verify(commentRepository).detachReplies(11L);
        verify(commentRepository).deleteByTaskId(11L);
        verify(attachmentRepository).deleteAll(List.of());
        verify(taskHistoryRepository).deleteAll(List.of());
        verify(deadlineExtensionRepository).deleteAll(List.of());
        verify(ticketRatingRepository).deleteByTaskId(11L);
        verify(taskRepository).delete(task);
        verify(taskRepository).flush();
    }

    @Test
    void permanentlyDeletingTaskIsRestrictedToDirectors() {
        assertThrows(AccessDeniedException.class,
                () -> taskService.deletePermanently(11L, Role.MANAGER));
    }

    @Test
    void changingAnExistingDeadlineMustUseTheExtensionWorkflow() {
        Task task = Task.builder()
                .id(12L)
                .dueDate(LocalDateTime.now().plusDays(1))
                .creator(User.builder().id(2L).build())
                .build();
        TaskUpdateRequest request = new TaskUpdateRequest();
        request.setDueDate(task.getDueDate().plusDays(2));
        when(taskRepository.findById(12L)).thenReturn(Optional.of(task));

        assertThrows(BusinessException.class,
                () -> taskService.update(12L, request, 2L, Role.MANAGER));
        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));
    }

    @Test
    void changingPriorityRecordsTheOldAndNewValuesInHistory() {
        Task task = Task.builder()
                .id(23L)
                .priority(Priority.MEDIUM)
                .build();
        User manager = User.builder().id(2L).role(Role.MANAGER).build();
        TaskUpdateRequest request = new TaskUpdateRequest();
        request.setPriority(Priority.URGENT);
        when(taskRepository.findById(23L)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.findById(2L)).thenReturn(Optional.of(manager));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.update(23L, request, 2L, Role.MANAGER);

        org.mockito.ArgumentCaptor<TaskHistory> historyCaptor =
                org.mockito.ArgumentCaptor.forClass(TaskHistory.class);
        verify(taskHistoryRepository).save(historyCaptor.capture());
        assertEquals("PRIORITY_CHANGED", historyCaptor.getValue().getAction());
        assertEquals("Mức độ ưu tiên: MEDIUM -> URGENT", historyCaptor.getValue().getDetails());
        assertEquals(Priority.URGENT, task.getPriority());
    }

    @Test
    void requestingDeadlineExtensionKeepsCurrentDeadlineUntilDecision() {
        LocalDateTime currentDueDate = LocalDateTime.now().plusDays(1);
        Task task = Task.builder()
                .id(13L)
                .dueDate(currentDueDate)
                .status(TaskStatus.DOING)
                .assignee(User.builder().id(3L).build())
                .build();
        User staff = User.builder().id(3L).fullName("Staff").role(Role.STAFF).build();
        DeadlineExtensionRequest request = new DeadlineExtensionRequest();
        request.setProposedDueDate(LocalDateTime.now().plusDays(5));
        request.setReason("Chờ dữ liệu đầu vào");
        when(taskRepository.findById(13L)).thenReturn(Optional.of(task));
        when(userRepository.findById(3L)).thenReturn(Optional.of(staff));
        when(deadlineExtensionRepository.existsByTaskIdAndStatus(13L, DeadlineExtensionStatus.PENDING))
                .thenReturn(false);
        when(deadlineExtensionRepository.save(any(TaskDeadlineExtension.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(TaskDeadlineExtension.class), eq(DeadlineExtensionDTO.class)))
                .thenAnswer(invocation -> {
                    DeadlineExtensionDTO dto = new DeadlineExtensionDTO();
                    dto.setStatus(((TaskDeadlineExtension) invocation.getArgument(0)).getStatus());
                    return dto;
                });

        DeadlineExtensionDTO result = taskService.requestDeadlineExtension(13L, request, 3L, Role.STAFF);

        assertEquals(currentDueDate, task.getDueDate());
        assertEquals(DeadlineExtensionStatus.PENDING, result.getStatus());
        verify(taskHistoryRepository).save(any());
    }

    @Test
    void deadlineExtensionMayUseAnEarlierTimeOnToday() {
        LocalDateTime currentDueDate = LocalDate.now().minusDays(1).atTime(23, 59);
        Task task = Task.builder()
                .id(15L)
                .dueDate(currentDueDate)
                .status(TaskStatus.DOING)
                .assignee(User.builder().id(3L).build())
                .build();
        User staff = User.builder().id(3L).fullName("Staff").role(Role.STAFF).build();
        DeadlineExtensionRequest request = new DeadlineExtensionRequest();
        request.setProposedDueDate(LocalDate.now().atStartOfDay());
        request.setReason("Chờ dữ liệu đầu vào");
        when(taskRepository.findById(15L)).thenReturn(Optional.of(task));
        when(userRepository.findById(3L)).thenReturn(Optional.of(staff));
        when(deadlineExtensionRepository.existsByTaskIdAndStatus(15L, DeadlineExtensionStatus.PENDING))
                .thenReturn(false);
        when(deadlineExtensionRepository.save(any(TaskDeadlineExtension.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(TaskDeadlineExtension.class), eq(DeadlineExtensionDTO.class)))
                .thenAnswer(invocation -> {
                    DeadlineExtensionDTO dto = new DeadlineExtensionDTO();
                    dto.setStatus(((TaskDeadlineExtension) invocation.getArgument(0)).getStatus());
                    return dto;
                });

        assertEquals(DeadlineExtensionStatus.PENDING,
                taskService.requestDeadlineExtension(15L, request, 3L, Role.STAFF).getStatus());
    }

    @Test
    void deadlineExtensionRejectsDatesBeforeToday() {
        Task task = Task.builder()
                .id(16L)
                .dueDate(LocalDate.now().minusDays(2).atStartOfDay())
                .status(TaskStatus.DOING)
                .assignee(User.builder().id(3L).build())
                .build();
        DeadlineExtensionRequest request = new DeadlineExtensionRequest();
        request.setProposedDueDate(LocalDate.now().minusDays(1).atTime(23, 59));
        request.setReason("Chờ dữ liệu đầu vào");
        when(taskRepository.findById(16L)).thenReturn(Optional.of(task));

        assertThrows(BusinessException.class,
                () -> taskService.requestDeadlineExtension(16L, request, 3L, Role.STAFF));
        verify(deadlineExtensionRepository, org.mockito.Mockito.never()).save(any(TaskDeadlineExtension.class));
    }

    @Test
    void managerCanRequestDeadlineExtensionWithinManagedTaskScope() {
        LocalDateTime currentDueDate = LocalDateTime.now().plusDays(1);
        Task task = Task.builder()
                .id(14L)
                .dueDate(currentDueDate)
                .status(TaskStatus.DOING)
                .build();
        User manager = User.builder().id(2L).fullName("Manager").role(Role.MANAGER).build();
        DeadlineExtensionRequest request = new DeadlineExtensionRequest();
        request.setProposedDueDate(LocalDateTime.now().plusDays(5));
        request.setReason("Chờ dữ liệu đầu vào");
        when(taskRepository.findById(14L)).thenReturn(Optional.of(task));
        when(userRepository.findById(2L)).thenReturn(Optional.of(manager));
        when(deadlineExtensionRepository.existsByTaskIdAndStatus(14L, DeadlineExtensionStatus.PENDING))
                .thenReturn(false);
        when(deadlineExtensionRepository.save(any(TaskDeadlineExtension.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(TaskDeadlineExtension.class), eq(DeadlineExtensionDTO.class)))
                .thenAnswer(invocation -> {
                    DeadlineExtensionDTO dto = new DeadlineExtensionDTO();
                    dto.setStatus(((TaskDeadlineExtension) invocation.getArgument(0)).getStatus());
                    return dto;
                });
        when(taskAccessService.canEditTask(task, 2L, Role.MANAGER)).thenReturn(true);

        assertEquals(DeadlineExtensionStatus.PENDING,
                taskService.requestDeadlineExtension(14L, request, 2L, Role.MANAGER).getStatus());

        verify(taskAccessService).canEditTask(task, 2L, Role.MANAGER);
    }

    @Test
    void managerCannotRequestDeadlineExtensionOutsideManagedTaskScope() {
        Task task = Task.builder().id(140L).dueDate(LocalDateTime.now().plusDays(1))
                .status(TaskStatus.DOING).build();
        DeadlineExtensionRequest request = new DeadlineExtensionRequest();
        request.setProposedDueDate(LocalDateTime.now().plusDays(5));
        request.setReason("Chờ dữ liệu đầu vào");
        when(taskRepository.findById(140L)).thenReturn(Optional.of(task));
        when(taskAccessService.canEditTask(task, 2L, Role.MANAGER)).thenReturn(false);

        assertThrows(AccessDeniedException.class,
                () -> taskService.requestDeadlineExtension(140L, request, 2L, Role.MANAGER));
        verify(deadlineExtensionRepository, org.mockito.Mockito.never()).save(any(TaskDeadlineExtension.class));
    }

    @Test
    void overdueRequestIsRecordedWithoutChangingTaskDeadline() {
        LocalDateTime overdueDeadline = LocalDateTime.now().minusDays(2);
        User assignee = User.builder().id(3L).fullName("Staff").build();
        Task task = Task.builder().id(141L).assignee(assignee).dueDate(overdueDeadline)
                .status(TaskStatus.DOING).build();
        DeadlineExtensionRequest request = new DeadlineExtensionRequest();
        request.setProposedDueDate(LocalDateTime.now().plusDays(3));
        request.setReason("Chờ đơn vị khác cung cấp thông tin");
        request.setReasonCategory(DeadlineExtensionReasonCategory.WAITING_FOR_OTHER_UNIT);
        when(taskRepository.findById(141L)).thenReturn(Optional.of(task));
        when(userRepository.findById(3L)).thenReturn(Optional.of(assignee));
        when(deadlineExtensionRepository.existsByTaskIdAndStatus(141L, DeadlineExtensionStatus.PENDING))
                .thenReturn(false);
        when(deadlineExtensionRepository.save(any(TaskDeadlineExtension.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(TaskDeadlineExtension.class), eq(DeadlineExtensionDTO.class)))
                .thenReturn(new DeadlineExtensionDTO());

        taskService.requestDeadlineExtension(141L, request, 3L, Role.STAFF);

        org.mockito.ArgumentCaptor<TaskDeadlineExtension> extensionCaptor =
                org.mockito.ArgumentCaptor.forClass(TaskDeadlineExtension.class);
        verify(deadlineExtensionRepository).save(extensionCaptor.capture());
        assertTrue(extensionCaptor.getValue().getSubmittedAfterDeadline());
        assertEquals(DeadlineExtensionReasonCategory.WAITING_FOR_OTHER_UNIT,
                extensionCaptor.getValue().getReasonCategory());
        assertEquals(overdueDeadline, task.getDueDate());
    }

    @Test
    void deadlineExtensionQueueReturnsOnlyAuthorizedMatchingRequests() {
        LocalDateTime createdAt = LocalDateTime.now();
        User requester = User.builder().id(5L).fullName("Staff").build();
        User assignee = User.builder().id(6L).fullName("Assignee").build();
        Task task = Task.builder().id(142L).code("TASK-142").title("Báo cáo")
                .department("Kế hoạch").assignee(assignee)
                .initialDueDate(createdAt.minusDays(8)).dueDate(createdAt.minusDays(3)).build();
        TaskDeadlineExtension extension = TaskDeadlineExtension.builder()
                .id(20L).task(task).requestedBy(requester)
                .previousDueDate(task.getDueDate()).proposedDueDate(createdAt.plusDays(2))
                .reason("Thiếu dữ liệu").status(DeadlineExtensionStatus.PENDING)
                .createdAt(createdAt).build();
        when(deadlineExtensionRepository.findByStatusOrderByCreatedAtDesc(DeadlineExtensionStatus.PENDING))
                .thenReturn(List.of(extension));
        when(taskAccessService.canEditTask(task, 2L, Role.MANAGER)).thenReturn(true);
        when(deadlineExtensionRepository.findByTaskIdInOrderByCreatedAtDesc(List.of(142L)))
                .thenReturn(List.of(extension));
        when(modelMapper.map(any(TaskDeadlineExtension.class), eq(DeadlineExtensionDTO.class)))
                .thenReturn(new DeadlineExtensionDTO());

        List<DeadlineExtensionDTO> result = taskService.getDeadlineExtensionQueue(
                DeadlineExtensionStatus.PENDING, "Kế hoạch", 6L,
                createdAt.minusMinutes(1), createdAt.plusMinutes(1), 2L, Role.MANAGER);

        assertEquals(1, result.size());
        assertEquals("TASK-142", result.get(0).getTaskCode());
        assertEquals(1, result.get(0).getRequestCount());
        assertEquals(5, result.get(0).getTotalApprovedExtensionDays());
    }

    @Test
    void rejectingDeadlineExtensionRequiresDecisionReason() {
        Task task = Task.builder().id(143L).dueDate(LocalDateTime.now().plusDays(1)).build();
        TaskDeadlineExtension extension = TaskDeadlineExtension.builder()
                .id(21L).task(task).status(DeadlineExtensionStatus.PENDING).build();
        when(deadlineExtensionRepository.findById(21L)).thenReturn(Optional.of(extension));

        assertThrows(BusinessException.class,
                () -> taskService.decideDeadlineExtension(21L, false, " ", 2L, Role.MANAGER));
        verify(taskAccessService, org.mockito.Mockito.never()).assertCanEditTask(task, 2L, Role.MANAGER);
    }

    @Test
    void approvedDeadlineChangeRecordsPreviousAndNewDeadlineAndReason() {
        LocalDateTime previousDueDate = LocalDateTime.now().plusDays(1);
        LocalDateTime proposedDueDate = previousDueDate.plusDays(2);
        Task task = Task.builder().id(36L).dueDate(previousDueDate).build();
        task.setInitialDueDate(previousDueDate.minusDays(8));
        User requester = User.builder().id(4L).fullName("Staff").build();
        User decider = User.builder().id(3L).fullName("Manager").build();
        TaskDeadlineExtension extension = TaskDeadlineExtension.builder()
                .id(15L).task(task).requestedBy(requester).previousDueDate(previousDueDate)
                .proposedDueDate(proposedDueDate).reason("Chờ dữ liệu đầu vào")
                .status(DeadlineExtensionStatus.PENDING).build();
        when(deadlineExtensionRepository.findById(15L)).thenReturn(Optional.of(extension));
        when(userRepository.findById(3L)).thenReturn(Optional.of(decider));
        when(modelMapper.map(any(TaskDeadlineExtension.class), eq(DeadlineExtensionDTO.class)))
                .thenReturn(new DeadlineExtensionDTO());

        taskService.decideDeadlineExtension(15L, true, "Đồng ý", 3L, Role.MANAGER);

        assertEquals(proposedDueDate, task.getDueDate());
        assertEquals(previousDueDate.minusDays(8), task.getInitialDueDate());
        verify(taskSlaService).updateDeadlineAfterExtension(task);
        org.mockito.ArgumentCaptor<TaskHistory> historyCaptor =
                org.mockito.ArgumentCaptor.forClass(TaskHistory.class);
        verify(taskHistoryRepository).save(historyCaptor.capture());
        assertEquals("DEADLINE_EXTENSION_APPROVED", historyCaptor.getValue().getAction());
        assertTrue(historyCaptor.getValue().getDetails().contains(previousDueDate + " -> " + proposedDueDate));
        assertTrue(historyCaptor.getValue().getDetails().contains("Chờ dữ liệu đầu vào"));
    }

    @Test
    void taskEditsRecordOldAndNewTitleAndDescription() {
        Task task = Task.builder().id(35L).title("Tiêu đề cũ").description("Mô tả cũ")
                .status(TaskStatus.TODO).build();
        User actor = User.builder().id(3L).fullName("Manager").build();
        TaskUpdateRequest request = new TaskUpdateRequest();
        request.setTitle("Tiêu đề mới");
        request.setDescription("Mô tả mới");
        when(taskRepository.findById(35L)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.findById(3L)).thenReturn(Optional.of(actor));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.update(35L, request, 3L, Role.MANAGER);

        org.mockito.ArgumentCaptor<TaskHistory> historyCaptor =
                org.mockito.ArgumentCaptor.forClass(TaskHistory.class);
        verify(taskHistoryRepository).save(historyCaptor.capture());
        assertTrue(historyCaptor.getValue().getDetails().contains("Tiêu đề cũ -> Tiêu đề mới"));
        assertTrue(historyCaptor.getValue().getDetails().contains("Mô tả cũ -> Mô tả mới"));
    }

    @Test
    void cannotStartTaskWhileItsDependenciesAreUnconfirmed() {
        Task dependency = Task.builder().id(20L).status(TaskStatus.TODO).build();
        Task task = Task.builder()
                .id(21L)
                .status(TaskStatus.TODO)
                .taskType(TaskType.NORMAL)
                .dependencies(java.util.Set.of(dependency))
                .build();
        when(taskRepository.findById(21L)).thenReturn(Optional.of(task));
        when(workflowService.isDependencyReadyToStart(TaskStatus.TODO)).thenReturn(false);

        assertThrows(BusinessException.class,
                () -> taskService.updateStatus(21L, TaskStatus.DOING, 1L, Role.MANAGER));
        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));
    }

    @Test
    void canStartTaskWhenItsDependenciesAreConfirmed() {
        Task dependency = Task.builder().id(20L).status(TaskStatus.CONFIRMED).build();
        Task task = Task.builder()
                .id(21L)
                .status(TaskStatus.TODO)
                .taskType(TaskType.NORMAL)
                .dependencies(Set.of(dependency))
                .build();
        when(taskRepository.findById(21L)).thenReturn(Optional.of(task));
        when(workflowService.isDependencyReadyToStart(TaskStatus.CONFIRMED)).thenReturn(true);
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.updateStatus(21L, TaskStatus.DOING, 1L, Role.MANAGER);

        assertEquals(TaskStatus.DOING, task.getStatus());
        verify(taskRepository).save(task);
    }

    @Test
    void supportStaffCanAcceptTicketEvenWhenItHasDependencies() {
        Task dependency = Task.builder().id(20L).status(TaskStatus.DOING).build();
        Task task = Task.builder()
                .id(22L)
                .status(TaskStatus.OPEN)
                .taskType(TaskType.SUPPORT)
                .dependencies(java.util.Set.of(dependency))
                .progress(0)
                .archived(false)
                .build();
        User staff = User.builder().id(3L).fullName("Staff").role(Role.STAFF).build();

        when(taskRepository.findById(22L)).thenReturn(Optional.of(task));
        when(userRepository.findById(3L)).thenReturn(Optional.of(staff));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        TaskDTO result = taskService.updateStatus(22L, TaskStatus.IN_PROGRESS, 3L, Role.STAFF);

        assertEquals(TaskStatus.IN_PROGRESS, task.getStatus());
        assertEquals(3L, task.getAssignee().getId());
        verify(taskRepository).save(task);
    }

    @Test
    void assignedStaffCanUpdateTaskStatusWithoutAConfiguredWorkflow() {
        User staff = User.builder().id(3L).fullName("Staff").role(Role.STAFF).build();
        Task task = Task.builder()
                .id(23L)
                .assignee(staff)
                .status(TaskStatus.TODO)
                .taskType(TaskType.NORMAL)
                .dependencies(Set.of())
                .build();
        when(taskRepository.findById(23L)).thenReturn(Optional.of(task));
        when(userRepository.findById(3L)).thenReturn(Optional.of(staff));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.updateStatus(23L, TaskStatus.DOING, 3L, Role.STAFF);

        assertEquals(TaskStatus.DOING, task.getStatus());
        verify(taskAccessService).assertCanUpdateStatus(task, 3L, Role.STAFF, TaskStatus.DOING);
    }

    @Test
    void assignedStaffCanSaveExecutionDetails() {
        User staff = User.builder().id(3L).fullName("Staff").role(Role.STAFF).build();
        Task task = Task.builder()
                .id(22L)
                .assignee(staff)
                .status(TaskStatus.DOING)
                .build();
        TaskExecutionUpdateRequest request = new TaskExecutionUpdateRequest();
        request.setDeliverable("Bàn giao tài liệu");
        request.setActualHours(new java.math.BigDecimal("3.50"));
        request.setDelayReason("Chờ đầu vào");
        request.setDelayReasonCategory(DelayReasonCategory.MISSING_INPUT);
        request.setDelayNature(DelayNature.OBJECTIVE);
        request.setUpdateNote("Đã kiểm tra hồ sơ và đang chờ tài liệu đầu vào.");
        request.setProgress(100);
        when(taskRepository.findById(22L)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.findById(3L)).thenReturn(Optional.of(staff));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.updateExecutionDetails(22L, request, 3L, Role.STAFF);

        assertEquals("Bàn giao tài liệu", task.getDeliverable());
        assertEquals(new java.math.BigDecimal("3.50"), task.getActualHours());
        assertEquals("Chờ đầu vào", task.getDelayReason());
        assertEquals(100, task.getProgress());
        assertEquals(TaskStatus.DOING, task.getStatus());
        org.mockito.ArgumentCaptor<TaskHistory> historyCaptor = org.mockito.ArgumentCaptor.forClass(TaskHistory.class);
        verify(taskHistoryRepository).save(historyCaptor.capture());
        assertTrue(historyCaptor.getValue().getDetails().contains("Tiến độ: 0% -> 100%"));
        assertTrue(historyCaptor.getValue().getDetails().contains("Lý do chậm/trễ: (trống) -> Chờ đầu vào"));
        assertTrue(historyCaptor.getValue().getDetails().contains("Nhóm nguyên nhân: (trống) -> MISSING_INPUT"));
        assertTrue(historyCaptor.getValue().getDetails().contains("Tính chất nguyên nhân: (trống) -> OBJECTIVE"));
        assertTrue(historyCaptor.getValue().getDetails()
                .contains("Nội dung cập nhật: Đã kiểm tra hồ sơ và đang chờ tài liệu đầu vào."));
    }

    @Test
    void changingProgressRequiresAnUpdateNote() {
        Task task = Task.builder()
                .id(22L)
                .assignee(User.builder().id(3L).build())
                .status(TaskStatus.DOING)
                .progress(20)
                .build();
        TaskExecutionUpdateRequest request = new TaskExecutionUpdateRequest();
        request.setProgress(40);
        when(taskRepository.findById(22L)).thenReturn(Optional.of(task));

        assertThrows(BusinessException.class,
                () -> taskService.updateExecutionDetails(22L, request, 3L, Role.STAFF));
        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));
    }

    @Test
    void cancellationRequiresReasonAndRecordsItWithTheActor() {
        Task task = Task.builder().id(34L).taskType(TaskType.NORMAL).status(TaskStatus.DOING).build();
        User actor = User.builder().id(2L).fullName("Manager").build();
        when(taskRepository.findById(34L)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.findById(2L)).thenReturn(Optional.of(actor));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        assertThrows(BusinessException.class,
                () -> taskService.updateStatus(34L, TaskStatus.CANCELLED, 2L, Role.MANAGER));
        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));

        taskService.updateStatus(34L, TaskStatus.CANCELLED, "Không còn nhu cầu", 2L, Role.MANAGER);

        verify(taskHistoryService).recordTransition(eq(task), eq(actor), eq("CANCELLED"),
                eq(TaskStatus.DOING), eq(TaskStatus.CANCELLED), eq("DOING"), eq("CANCELLED"),
                org.mockito.ArgumentMatchers.contains("Lý do hủy: Không còn nhu cầu"));
    }

    @Test
    void rejectedTaskDoesNotReceiveACompletionTimestamp() {
        Task task = Task.builder()
                .id(24L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.PENDING_APPROVAL)
                .requiresApproval(true)
                .build();
        User director = User.builder().id(1L).build();
        when(taskRepository.findById(24L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(director));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.reject(24L, 1L, "Không đạt nghiệm thu", Role.DIRECTOR);

        assertEquals(TaskStatus.REJECTED, task.getStatus());
        assertNull(task.getCompletedAt());
    }

    @Test
    void rejectionAndRevisionRequireAReason() {
        Task task = Task.builder()
                .id(27L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.IN_REVIEW)
                .build();
        when(taskRepository.findById(27L)).thenReturn(Optional.of(task));

        assertThrows(BusinessException.class,
                () -> taskService.reject(27L, 1L, "  ", Role.REVIEWER));
        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));
    }

    @Test
    void returnedApprovalMovesTaskBackToExecution() {
        Task task = Task.builder()
                .id(28L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.PENDING_APPROVAL)
                .requiresApproval(true)
                .assignee(User.builder().id(3L).build())
                .progress(100)
                .build();
        User director = User.builder().id(1L).fullName("Director").build();
        when(taskRepository.findById(28L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(director));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.returnTask(28L, 1L, "Cần tiếp tục xử lý", Role.DIRECTOR);

        assertEquals(TaskStatus.IN_PROGRESS, task.getStatus());
        assertEquals("Cần tiếp tục xử lý", task.getApprovalNote());
        assertNull(task.getCompletedAt());
        assertEquals(50, task.getProgress());
    }

    @Test
    void reviewerCanReturnTaskToExecutionWithAReason() {
        Task task = Task.builder()
                .id(30L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.IN_REVIEW)
                .requiresApproval(true)
                .assignee(User.builder().id(3L).build())
                .build();
        User reviewer = User.builder().id(4L).fullName("Reviewer").build();
        when(taskRepository.findById(30L)).thenReturn(Optional.of(task));
        when(userRepository.findById(4L)).thenReturn(Optional.of(reviewer));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.returnForExecution(30L, 4L, "Cần kiểm tra lại phương án", Role.REVIEWER);

        assertEquals(TaskStatus.IN_PROGRESS, task.getStatus());
        assertEquals("Cần kiểm tra lại phương án", task.getReviewNote());
    }

    @Test
    void holdAndResumeRestoreThePreviousTaskStatus() {
        Task task = Task.builder()
                .id(29L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.DOING)
                .build();
        when(taskRepository.findById(29L)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.updateStatus(29L, TaskStatus.ON_HOLD, "Chờ tài liệu đầu vào", 2L, Role.STAFF);

        assertEquals(TaskStatus.ON_HOLD, task.getStatus());
        assertEquals(TaskStatus.DOING, task.getStatusBeforeHold());

        taskService.updateStatus(29L, TaskStatus.DOING, 2L, Role.STAFF);

        assertEquals(TaskStatus.DOING, task.getStatus());
        assertNull(task.getStatusBeforeHold());
        org.mockito.ArgumentCaptor<String> detailsCaptor = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(taskHistoryService, org.mockito.Mockito.times(2)).recordTransition(
                eq(task), isNull(), eq("STATUS_CHANGED"), any(), any(), any(), any(), detailsCaptor.capture());
        assertTrue(detailsCaptor.getAllValues().get(0).contains("Lý do tạm dừng: Chờ tài liệu đầu vào"));
        assertTrue(detailsCaptor.getAllValues().get(1).contains("Lý do tạm dừng: Chờ tài liệu đầu vào"));
        assertTrue(detailsCaptor.getAllValues().get(1).contains("Thời gian tạm dừng:"));
    }

    @Test
    void statusTransitionHistoryCapturesBeforeAndAfter() {
        User actor = User.builder().id(2L).fullName("Staff").build();
        Task task = Task.builder()
                .id(32L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.TODO)
                .build();
        when(taskRepository.findById(32L)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.findById(2L)).thenReturn(Optional.of(actor));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.updateStatus(32L, TaskStatus.CONFIRMED, 2L, Role.STAFF);

        verify(taskHistoryService).recordTransition(
                eq(task), eq(actor), eq("STATUS_CHANGED"), eq(TaskStatus.TODO), eq(TaskStatus.CONFIRMED),
                eq("TODO"), eq("CONFIRMED"), any());
    }

    @Test
    void heldTaskCannotBeUpdatedAsIfItWereStillInExecution() {
        Task task = Task.builder()
                .id(31L)
                .status(TaskStatus.ON_HOLD)
                .assignee(User.builder().id(3L).build())
                .build();
        TaskExecutionUpdateRequest request = new TaskExecutionUpdateRequest();
        request.setProgress(50);
        when(taskRepository.findById(31L)).thenReturn(Optional.of(task));

        assertThrows(BusinessException.class,
                () -> taskService.updateExecutionDetails(31L, request, 3L, Role.STAFF));
        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));
    }

    @Test
    void completedTaskCannotBeMovedBackToPartialProgress() {
        Task task = Task.builder()
                .id(25L)
                .assignee(User.builder().id(3L).build())
                .status(TaskStatus.DONE)
                .build();
        TaskExecutionUpdateRequest request = new TaskExecutionUpdateRequest();
        request.setProgress(50);
        request.setUpdateNote("Cập nhật tiến độ");
        when(taskRepository.findById(25L)).thenReturn(Optional.of(task));
        when(workflowService.isCompletedStatus(TaskStatus.DONE)).thenReturn(true);

        assertThrows(BusinessException.class,
                () -> taskService.updateExecutionDetails(25L, request, 3L, Role.STAFF));
        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));
    }

    @Test
    void assignedStaffCanAcceptTaskOnlyOnce() {
        User staff = User.builder().id(3L).fullName("Staff").role(Role.STAFF).build();
        Task task = Task.builder()
                .id(23L)
                .assignee(staff)
                .assignmentResponseStatus(TaskAssignmentStatus.PENDING)
                .build();
        when(taskRepository.findById(23L)).thenReturn(Optional.of(task));
        when(userRepository.findById(3L)).thenReturn(Optional.of(staff));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        TaskDTO result = taskService.respondToAssignment(23L, true, null, null, 3L, Role.STAFF);

        assertEquals(TaskAssignmentStatus.ACCEPTED, result.getAssignmentResponseStatus());
        assertEquals(TaskAssignmentStatus.ACCEPTED, task.getAssignmentResponseStatus());
        assertEquals(TaskStatus.CONFIRMED, task.getStatus());
        assertTrue(task.getAssignmentResponseAt() != null);
        assertThrows(BusinessException.class,
                () -> taskService.respondToAssignment(23L, false, "Không thể nhận",
                        TaskAssignmentDeclineReason.OTHER, 3L, Role.STAFF));
        verify(taskHistoryRepository).save(any());
    }

    @Test
    void decliningAssignmentRequiresAReason() {
        User staff = User.builder().id(3L).role(Role.STAFF).build();
        Task task = Task.builder()
                .id(24L)
                .assignee(staff)
                .assignmentResponseStatus(TaskAssignmentStatus.PENDING)
                .build();
        when(taskRepository.findById(24L)).thenReturn(Optional.of(task));

        assertThrows(BusinessException.class,
                () -> taskService.respondToAssignment(24L, false, "   ",
                        TaskAssignmentDeclineReason.OTHER, 3L, Role.STAFF));
        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));
    }

    @Test
    void decliningAssignmentRequiresAReasonCategory() {
        User staff = User.builder().id(3L).role(Role.STAFF).build();
        Task task = Task.builder()
                .id(24L)
                .assignee(staff)
                .assignmentResponseStatus(TaskAssignmentStatus.PENDING)
                .build();
        when(taskRepository.findById(24L)).thenReturn(Optional.of(task));

        assertThrows(BusinessException.class,
                () -> taskService.respondToAssignment(24L, false, "Quá tải", null, 3L, Role.STAFF));
        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));
    }

    @Test
    void declinedAssignmentStoresTheReason() {
        User staff = User.builder().id(3L).fullName("Staff").role(Role.STAFF).build();
        User manager = User.builder().id(4L).fullName("Manager").role(Role.MANAGER).build();
        Task task = Task.builder()
                .id(25L)
                .assignee(staff)
                .creator(manager)
                .supervisor(manager)
                .assignmentResponseStatus(TaskAssignmentStatus.PENDING)
                .build();
        when(taskRepository.findById(25L)).thenReturn(Optional.of(task));
        when(userRepository.findById(3L)).thenReturn(Optional.of(staff));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        TaskDTO result = taskService.respondToAssignment(25L, false, "Không đủ nguồn lực",
                TaskAssignmentDeclineReason.OVERLOADED, 3L, Role.STAFF);

        assertEquals(TaskAssignmentStatus.DECLINED, result.getAssignmentResponseStatus());
        assertEquals("Không đủ nguồn lực", result.getAssignmentDeclineReason());
        assertEquals(TaskAssignmentDeclineReason.OVERLOADED, result.getAssignmentDeclineCategory());
        verify(taskHistoryRepository).save(any());
        verify(notificationService).send(eq(4L), eq("Công việc cần điều phối lại"), any(),
                eq(NotificationType.TASK_UPDATED), eq(25L), eq("Task"));
    }

    @Test
    void reviewerAcceptanceDoesNotChangeTaskLifecycleStatus() {
        User reviewer = User.builder().id(31L).fullName("Reviewer").role(Role.REVIEWER).build();
        User manager = User.builder().id(9L).fullName("Manager").role(Role.MANAGER).build();
        Task task = Task.builder()
                .id(27L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.PENDING_REVIEW)
                .assignedReviewer(reviewer)
                .creator(manager)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.PENDING)
                .build();
        when(taskRepository.findById(27L)).thenReturn(Optional.of(task));
        when(userRepository.findById(31L)).thenReturn(Optional.of(reviewer));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.respondToReviewerAssignment(27L, true, null, null, 31L, Role.REVIEWER);

        assertEquals(TaskStatus.PENDING_REVIEW, task.getStatus());
        assertEquals(TaskAssignmentStatus.ACCEPTED, task.getReviewerAssignmentResponseStatus());
        verify(taskHistoryRepository).save(any());
        verify(notificationService).send(eq(9L), eq("Reviewer đã tiếp nhận kiểm duyệt"), any(),
                eq(NotificationType.TASK_UPDATED), eq(27L), eq("Task"));
    }

    @Test
    void reviewerDeclineRequiresReasonCategoryAndExplanation() {
        User reviewer = User.builder().id(32L).role(Role.REVIEWER).build();
        Task task = Task.builder()
                .id(28L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.PENDING_REVIEW)
                .assignedReviewer(reviewer)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.PENDING)
                .build();
        when(taskRepository.findById(28L)).thenReturn(Optional.of(task));

        assertThrows(BusinessException.class,
                () -> taskService.respondToReviewerAssignment(
                        28L, false, "Không phù hợp", null, 32L, Role.REVIEWER));
        assertThrows(BusinessException.class,
                () -> taskService.respondToReviewerAssignment(
                        28L, false, "  ", TaskAssignmentDeclineReason.OTHER, 32L, Role.REVIEWER));

        verify(taskRepository, org.mockito.Mockito.never()).save(any(Task.class));
    }

    @Test
    void reassigningDeclinedReviewerResetsCurrentResponseAndNotifiesNewReviewer() {
        User director = User.builder().id(9L).role(Role.DIRECTOR).build();
        User previousReviewer = User.builder().id(30L).fullName("Previous").role(Role.REVIEWER).build();
        User nextReviewer = User.builder().id(31L).fullName("Next").role(Role.REVIEWER).isActive(true).build();
        Task task = Task.builder()
                .id(29L)
                .title("Review result")
                .status(TaskStatus.IN_REVIEW)
                .assignedReviewer(previousReviewer)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.DECLINED)
                .reviewerAssignmentResponseAt(LocalDateTime.now())
                .reviewerAssignmentDeclineReason("Không đúng chuyên môn")
                .reviewerAssignmentDeclineCategory(TaskAssignmentDeclineReason.SKILL_MISMATCH)
                .build();
        when(taskRepository.findById(29L)).thenReturn(Optional.of(task));
        when(userRepository.findById(31L)).thenReturn(Optional.of(nextReviewer));
        when(userRepository.findById(9L)).thenReturn(Optional.of(director));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.assignReviewer(29L, 31L, 9L, Role.DIRECTOR);

        assertEquals(nextReviewer, task.getAssignedReviewer());
        assertEquals(TaskAssignmentStatus.PENDING, task.getReviewerAssignmentResponseStatus());
        assertNull(task.getReviewerAssignmentResponseAt());
        assertNull(task.getReviewerAssignmentDeclineReason());
        assertNull(task.getReviewerAssignmentDeclineCategory());
        verify(notificationService).send(eq(31L), eq("Bạn được giao kiểm thử công việc"), any(),
                eq(NotificationType.TASK_ASSIGNED), eq(29L), eq("Task"));
    }

    @Test
    void reassigningDeclinedTaskToSamePersonResetsOnlyCurrentResponse() {
        User manager = User.builder().id(9L).role(Role.MANAGER).department("IT").build();
        User staff = User.builder().id(3L).fullName("Staff").role(Role.STAFF)
                .department("IT").isActive(true).build();
        Task task = Task.builder()
                .id(26L)
                .assignee(staff)
                .assignmentResponseStatus(TaskAssignmentStatus.DECLINED)
                .assignmentResponseAt(LocalDateTime.now())
                .assignmentDeclineReason("Thiếu tài liệu")
                .assignmentDeclineCategory(TaskAssignmentDeclineReason.MISSING_INPUT)
                .build();
        when(taskRepository.findById(26L)).thenReturn(Optional.of(task));
        when(userRepository.findById(3L)).thenReturn(Optional.of(staff));
        when(userRepository.findById(9L)).thenReturn(Optional.of(manager));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(modelMapper.map(any(Task.class), eq(TaskDTO.class))).thenReturn(new TaskDTO());

        taskService.assign(26L, 3L, 9L, Role.MANAGER);

        assertEquals(TaskAssignmentStatus.PENDING, task.getAssignmentResponseStatus());
        assertNull(task.getAssignmentResponseAt());
        assertNull(task.getAssignmentDeclineReason());
        assertNull(task.getAssignmentDeclineCategory());
    }

    @Test
    void staffCannotOpenTheReviewQueueView() {
        assertThrows(AccessDeniedException.class,
                () -> taskService.getMyTasks(TaskListView.NEEDS_REVIEW, 7, 3L, Role.STAFF));
        verify(taskRepository, org.mockito.Mockito.never()).findTasksForUserView(
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyList(), org.mockito.ArgumentMatchers.anyBoolean(),
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyList(), org.mockito.ArgumentMatchers.anyList());
    }

    @Test
    void reviewQueueIsEmptyForRolesThatCannotReview() {
        List<TaskQueueItemDTO> queue = taskService.getWorkQueue(
                TaskWorkQueue.REVIEW, null, null, null, null, null, null, 3L, Role.STAFF);

        assertTrue(queue.isEmpty());
        verify(taskRepository, org.mockito.Mockito.never()).findByStatusIn(any());
    }

    @Test
    void reviewQueueIncludesSubmissionDetailsAndWaitingTime() {
        LocalDateTime submittedAt = LocalDateTime.now().minusHours(2);
        User staff = User.builder().id(3L).fullName("Nhân viên A").role(Role.STAFF).build();
        User reviewer = User.builder().id(4L).fullName("Kiểm duyệt viên").role(Role.REVIEWER).build();
        Task task = Task.builder()
                .id(27L)
                .code("TASK-27")
                .title("Kiểm tra hạng mục")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.PENDING_REVIEW)
                .assignee(staff)
                .assignedReviewer(reviewer)
                .updatedAt(submittedAt)
                .createdAt(submittedAt.minusDays(1))
                .build();
        TaskHistory submission = TaskHistory.builder()
                .task(task)
                .actor(staff)
                .action("STATUS_CHANGED")
                .details("Trạng thái: DOING -> PENDING_REVIEW")
                .createdAt(submittedAt)
                .build();
        when(taskRepository.findByStatusIn(any())).thenReturn(List.of(task));
        when(taskHistoryRepository.findByTaskIdInOrderByCreatedAtDesc(List.of(task.getId())))
                .thenReturn(List.of(submission));
        when(taskAccessService.canView(task, reviewer.getId(), Role.REVIEWER)).thenReturn(true);
        when(taskRepository.findByParentTaskIdAndArchivedFalse(task.getId())).thenReturn(List.of());
        when(workflowService.getAllowedNextStatuses(task.getTaskType(), task.getStatus(), false))
                .thenReturn(Set.of());
        when(modelMapper.map(task, TaskDTO.class)).thenReturn(new TaskDTO());

        List<TaskQueueItemDTO> queue = taskService.getWorkQueue(
                TaskWorkQueue.REVIEW, null, null, null, null, null, null,
                reviewer.getId(), Role.REVIEWER);

        assertEquals(1, queue.size());
        assertEquals("Nhân viên A", queue.get(0).getSubmittedByName());
        assertEquals(submittedAt, queue.get(0).getSentForReviewAt());
        assertTrue(queue.get(0).getWaitingSeconds() >= 2 * 60 * 60);
    }

    @Test
    void workQueueRejectsAnInvalidDateRange() {
        assertThrows(BusinessException.class, () -> taskService.getWorkQueue(
                TaskWorkQueue.PROCESSING, null, null, null, null,
                LocalDate.now(), LocalDate.now().minusDays(1),
                3L, Role.STAFF));
        verify(taskRepository, org.mockito.Mockito.never()).findByAssigneeIdAndArchivedFalse(3L);
    }

    @Test
    void watchingIsStoredOnTheTaskAndCanBeRemoved() {
        User user = User.builder().id(3L).role(Role.STAFF).isActive(true).build();
        Task task = Task.builder().id(26L).build();
        when(taskRepository.findById(26L)).thenReturn(Optional.of(task));
        when(userRepository.findById(3L)).thenReturn(Optional.of(user));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        assertTrue(taskService.setWatching(26L, true, 3L, Role.STAFF));
        assertTrue(task.getWatchers().contains(user));
        assertEquals(false, taskService.setWatching(26L, false, 3L, Role.STAFF));
        assertTrue(task.getWatchers().isEmpty());
    }

    @Test
    void directorCanAddAndRemoveTaskFromWatchingList() {
        User director = User.builder().id(4L).role(Role.DIRECTOR).isActive(true).build();
        Task task = Task.builder().id(27L).build();
        when(taskRepository.findById(27L)).thenReturn(Optional.of(task));
        when(userRepository.findById(4L)).thenReturn(Optional.of(director));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        assertTrue(taskService.setWatching(27L, true, 4L, Role.DIRECTOR));
        assertTrue(task.getWatchers().contains(director));
        assertEquals(false, taskService.setWatching(27L, false, 4L, Role.DIRECTOR));
        assertTrue(task.getWatchers().isEmpty());
    }

    @Test
    void watchingTaskDetailsIncludeTaskAssignmentResponse() {
        User watcher = User.builder().id(8L).role(Role.MANAGER).build();
        User creator = User.builder().id(10L).fullName("Người tạo").build();
        User assignee = User.builder().id(11L).fullName("Người thực hiện").build();
        LocalDateTime responseAt = LocalDateTime.parse("2025-03-10T09:30:00");
        Task task = Task.builder()
                .id(28L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.TODO)
                .creator(creator)
                .assignee(assignee)
                .assignmentResponseStatus(com.qnu.workmanagement.model.enums.TaskAssignmentStatus.ACCEPTED)
                .assignmentResponseAt(responseAt)
                .build();
        when(taskRepository.findTasksForUserView(
                eq("WATCHING"), eq(watcher.getId()), any(), eq(false), any(), any(), any(), any()))
                .thenReturn(List.of(task));
        when(taskAccessService.canView(task, watcher.getId(), Role.MANAGER)).thenReturn(true);
        when(modelMapper.map(task, TaskDTO.class)).thenReturn(new TaskDTO());
        when(taskRepository.findByParentTaskIdAndArchivedFalse(task.getId())).thenReturn(List.of());
        when(workflowService.getAllowedNextStatuses(any(), any(), org.mockito.ArgumentMatchers.anyBoolean()))
                .thenReturn(Set.of());

        TaskDTO result = taskService.getMyTasks(TaskListView.WATCHING, 7, watcher.getId(), Role.MANAGER).get(0);

        assertEquals("Người tạo", result.getCreatorName());
        assertEquals("Người thực hiện", result.getAssigneeName());
        assertEquals(responseAt, result.getAssignmentResponseAt());
    }
}

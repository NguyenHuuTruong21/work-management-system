package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.response.TaskDTO;
import com.qnu.workmanagement.dto.request.TaskCreateRequest;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskAssignmentStatus;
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

import java.util.Optional;
import java.util.List;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskWorkflowServiceTest {

    private TaskWorkflowService workflowService = new TaskWorkflowService();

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
    private TaskWorkflowService spyWorkflowService = new TaskWorkflowService();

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
                .build();
    }

    // ========================================================
    // TEST WORKFLOW 1: NORMAL
    // ========================================================
    @Test
    @DisplayName("Workflow NORMAL: công việc có thể qua kiểm duyệt trước khi hoàn thành")
    void testNormalWorkflowSuccess() {
        assertEquals(TaskStatus.TODO, workflowService.getDefaultInitialStatus(TaskType.NORMAL));

        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.TODO, TaskStatus.CONFIRMED));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.CONFIRMED, TaskStatus.DOING));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.NORMAL, TaskStatus.TODO, TaskStatus.DOING));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.NORMAL, TaskStatus.DOING, TaskStatus.REVIEW));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.NORMAL, TaskStatus.REVIEW, TaskStatus.DONE));
    }

    @Test
    @DisplayName("Dependency is ready after confirmation or when work has started")
    void dependencyCanBeConfirmedOrInProgressBeforeStartingDependentTask() {
        assertTrue(workflowService.isDependencyReadyToStart(TaskStatus.CONFIRMED));
        assertTrue(workflowService.isDependencyReadyToStart(TaskStatus.DOING));
        assertTrue(workflowService.isDependencyReadyToStart(TaskStatus.DONE));
        assertFalse(workflowService.isDependencyReadyToStart(TaskStatus.TODO));
        assertFalse(workflowService.isDependencyReadyToStart(TaskStatus.CANCELLED));
        assertFalse(workflowService.isDependencyReadyToStart(TaskStatus.REJECTED));
    }

    @Test
    @DisplayName("Workflow NORMAL: Chuyển từ TODO trực tiếp sang DONE sẽ ném BusinessException")
    void testNormalWorkflowInvalidTransition() {
        BusinessException ex = assertThrows(BusinessException.class, () ->
                workflowService.validateTransition(TaskType.NORMAL, TaskStatus.TODO, TaskStatus.DONE));
        assertTrue(ex.getMessage().contains("Quy trình không hợp lệ"));
    }

    // ========================================================
    // TEST WORKFLOW 2: NORMAL TASK REVIEW AND APPROVAL
    // ========================================================
    @Test
    @DisplayName("Workflow NORMAL: TODO -> DOING -> REVIEW -> PENDING_APPROVAL -> DONE")
    void testNormalTaskWorkflowSuccess() {
        assertEquals(TaskStatus.TODO, workflowService.getDefaultInitialStatus(TaskType.NORMAL));

        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.TODO, TaskStatus.CONFIRMED));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.CONFIRMED, TaskStatus.DOING));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.NORMAL, TaskStatus.TODO, TaskStatus.DOING));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.NORMAL, TaskStatus.DOING, TaskStatus.REVIEW));
        // Review fail -> về lại TODO
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.NORMAL, TaskStatus.REVIEW, TaskStatus.TODO));
        // Làm lại
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.NORMAL, TaskStatus.TODO, TaskStatus.DOING));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.NORMAL, TaskStatus.DOING, TaskStatus.REVIEW));
        // QC pass -> Ban Giám Đốc phê duyệt -> hoàn thành
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.REVIEW, TaskStatus.PENDING_APPROVAL, true));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.PENDING_APPROVAL, TaskStatus.DONE, true));
    }

    @Test
    @DisplayName("Workflow NORMAL: Ban Giám Đốc trả việc -> làm lại -> kiểm thử -> duyệt hoàn thành")
    void testNormalTaskWorkflowReturnLoopSuccess() {
        // PENDING_APPROVAL -> RETURNED (BGD trả việc)
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.PENDING_APPROVAL, TaskStatus.RETURNED, true));
        // RETURNED -> DOING (nhân viên sửa tiếp) hoặc REVIEW (gửi kiểm thử lại)
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.RETURNED, TaskStatus.DOING));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.RETURNED, TaskStatus.REVIEW));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.DOING, TaskStatus.REVIEW));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.REVIEW, TaskStatus.PENDING_APPROVAL, true));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.PENDING_APPROVAL, TaskStatus.DONE, true));
    }

    @Test
    @DisplayName("Workflow NORMAL: Ban Giám Đốc từ chối là trạng thái kết thúc")
    void testNormalTaskWorkflowDirectorRejectIsTerminal() {
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.PENDING_APPROVAL, TaskStatus.REJECTED));
        // REJECTED không thể chuyển tiếp sang bất kỳ trạng thái nào nữa
        assertThrows(BusinessException.class, () -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.REJECTED, TaskStatus.DOING));
    }

    @Test
    @DisplayName("Workflow NORMAL: Chuyển từ DOING trực tiếp sang DONE sẽ bị chặn")
    void testNormalTaskWorkflowBypassReview() {
        assertThrows(BusinessException.class, () ->
                workflowService.validateTransition(TaskType.NORMAL, TaskStatus.DOING, TaskStatus.DONE));
    }

    // ========================================================
    // TEST WORKFLOW 3: SUPPORT (Ticket kỹ thuật)
    // ========================================================
    @Test
    @DisplayName("Workflow SUPPORT: Khởi tạo OPEN -> IN_PROGRESS -> RESOLVED -> CLOSED")
    void testSupportWorkflowSuccess() {
        assertEquals(TaskStatus.OPEN, workflowService.getDefaultInitialStatus(TaskType.SUPPORT));

        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.OPEN, TaskStatus.IN_PROGRESS));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.IN_PROGRESS, TaskStatus.RESOLVED));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.RESOLVED, TaskStatus.CLOSED));
    }

    @Test
    @DisplayName("Workflow SUPPORT: OPEN -> REJECTED hoặc RESOLVED -> IN_PROGRESS khi người dùng chưa hài lòng")
    void testSupportWorkflowRejectAndReopen() {
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.OPEN, TaskStatus.REJECTED));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.RESOLVED, TaskStatus.IN_PROGRESS));
    }

    @Test
    @DisplayName("Workflow SUPPORT: OPEN không thể trực tiếp CLOSED (phải xử lý và RESOLVED trước)")
    void testSupportWorkflowInvalidOpenToClosed() {
        assertThrows(BusinessException.class, () ->
                workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.OPEN, TaskStatus.CLOSED));
    }

    // ========================================================
    // TEST WORKFLOW 4: MAINTENANCE (Bảo trì)
    // ========================================================
    @Test
    @DisplayName("Workflow MAINTENANCE: Khởi tạo SCHEDULED -> POSTPONED -> DOING -> DONE")
    void testMaintenanceWorkflowSuccess() {
        assertEquals(TaskStatus.SCHEDULED, workflowService.getDefaultInitialStatus(TaskType.MAINTENANCE));

        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.MAINTENANCE, TaskStatus.SCHEDULED, TaskStatus.POSTPONED));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.MAINTENANCE, TaskStatus.POSTPONED, TaskStatus.DOING));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.MAINTENANCE, TaskStatus.DOING, TaskStatus.DONE));
    }

    // ========================================================
    // TEST WORKFLOW 5: EMERGENCY (Khẩn cấp)
    // ========================================================
    @Test
    @DisplayName("Workflow EMERGENCY: Khởi tạo URGENT -> ESCALATED -> IN_PROGRESS -> RESOLVED")
    void testEmergencyWorkflowSuccess() {
        assertEquals(TaskStatus.URGENT, workflowService.getDefaultInitialStatus(TaskType.EMERGENCY));

        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.EMERGENCY, TaskStatus.URGENT, TaskStatus.ESCALATED));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.EMERGENCY, TaskStatus.ESCALATED, TaskStatus.IN_PROGRESS));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.EMERGENCY, TaskStatus.IN_PROGRESS, TaskStatus.RESOLVED));
    }

    // ========================================================
    // INTEGRATION WITH TaskService.updateStatus
    // ========================================================
    @Test
    @DisplayName("TaskService.updateStatus chặn chuyển đổi sai quy trình và ném BusinessException")
    void testTaskServiceUpdateStatusEnforcesWorkflow() {
        Task supportTask = Task.builder()
                .id(500L)
                .title("Ticket mạng")
                .taskType(TaskType.SUPPORT)
                .status(TaskStatus.OPEN)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignee(sampleUser)
                .assignedReviewer(sampleUser)
                .deliverable("Kết quả hỗ trợ đã ghi nhận")
                .handoverNote("Bàn giao kết quả xử lý")
                .handoverAt(LocalDateTime.now())
                .build();

        when(taskRepository.findById(500L)).thenReturn(Optional.of(supportTask));

        // Không thể chuyển từ OPEN sang CLOSED trực tiếp
        BusinessException ex = assertThrows(BusinessException.class, () ->
                taskService.updateStatus(500L, TaskStatus.CLOSED, 1L, Role.MANAGER));

        assertTrue(ex.getMessage().contains("Quy trình không hợp lệ"));
    }

    @Test
    @DisplayName("TaskService.updateStatus chuyển trạng thái hợp lệ và cập nhật progress 100% khi hoàn thành")
    void testTaskServiceUpdateStatusSuccess() {
        Task supportTask = Task.builder()
                .id(501L)
                .title("Ticket mạng")
                .taskType(TaskType.SUPPORT)
                .status(TaskStatus.IN_PROGRESS)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignee(sampleUser)
                .assignedReviewer(sampleUser)
                .deliverable("Kết quả xử lý ticket")
                .handoverNote("Bàn giao kết quả")
                .handoverAt(LocalDateTime.now())
                .deliverable("Kết quả xử lý ticket")
                .handoverNote("Bàn giao kết quả")
                .handoverAt(LocalDateTime.now())
                .build();

        when(taskRepository.findById(501L)).thenReturn(Optional.of(supportTask));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.updateStatus(501L, TaskStatus.RESOLVED, 1L, Role.MANAGER);

        assertNotNull(result);
        assertEquals(TaskStatus.RESOLVED, result.getStatus());
        assertEquals(100, result.getProgress());
        assertNotNull(result.getCompletedAt());
    }


    @Test
    @DisplayName("Cùng trạng thái không hợp lệ với TaskType hiện tại vẫn bị từ chối")
    void testSameStatusMustBelongToWorkflow() {
        assertThrows(BusinessException.class, () ->
                workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.TODO, TaskStatus.TODO));
    }

    @Test
    @DisplayName("TaskType null dùng quy trình mặc định NORMAL")
    void testNullTaskTypeUsesNormalWorkflow() {
        assertEquals(TaskStatus.TODO, workflowService.getDefaultInitialStatus(null));
        assertTrue(workflowService.getAllowedNextStatuses(null, TaskStatus.TODO).contains(TaskStatus.DOING));
        assertEquals(TaskStatus.DONE, workflowService.getCompletionStatus(null));
    }

    @Test
    @DisplayName("NORMAL chỉ qua bước phê duyệt khi được cấu hình")
    void testNormalTaskApprovalWorkflow() {
        assertTrue(workflowService.getAllowedNextStatuses(TaskType.NORMAL, TaskStatus.REVIEW, true)
                .contains(TaskStatus.PENDING_APPROVAL));
        assertFalse(workflowService.getAllowedNextStatuses(TaskType.NORMAL, TaskStatus.REVIEW, true)
                .contains(TaskStatus.DONE));
        assertThrows(BusinessException.class, () -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.REVIEW, TaskStatus.DONE, true));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.REVIEW, TaskStatus.PENDING_APPROVAL, true));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.PENDING_APPROVAL, TaskStatus.DONE, true));
        assertTrue(workflowService.getAllowedNextStatuses(TaskType.NORMAL, TaskStatus.REVIEW, false)
                .contains(TaskStatus.DONE));
        assertFalse(workflowService.getAllowedNextStatuses(TaskType.NORMAL, TaskStatus.REVIEW, false)
                .contains(TaskStatus.PENDING_APPROVAL));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.REVIEW, TaskStatus.DONE, false));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.RETURNED, TaskStatus.DOING, true));
        assertThrows(BusinessException.class, () -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.REJECTED, TaskStatus.DOING, true));
    }

    @Test
    @DisplayName("NORMAL tách biệt gửi kiểm duyệt, bắt đầu kiểm duyệt và yêu cầu chỉnh sửa")
    void taskReviewLifecycleUsesDistinctStatuses() {
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.DOING, TaskStatus.PENDING_REVIEW, true));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW, true));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.IN_REVIEW, TaskStatus.PENDING_APPROVAL, true));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.IN_REVIEW, TaskStatus.REVISION_REQUIRED, true));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.REVISION_REQUIRED, TaskStatus.DOING, true));
        assertThrows(BusinessException.class, () -> workflowService.validateTransition(
                TaskType.NORMAL, TaskStatus.IN_REVIEW, TaskStatus.DONE, true));
    }

    @Test
    @DisplayName("Gửi công việc để kiểm duyệt sẽ yêu cầu reviewer và gửi thông báo")
    void submittingNormalTaskForReviewRequiresReviewerAndNotifiesThem() {
        Task task = Task.builder()
                .id(513L)
                .title("Bàn giao dự án")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.DOING)
                .requiresApproval(true)
                .assignee(sampleUser)
                .assignedReviewer(User.builder().id(2L).fullName("Reviewer").build())
                .creator(sampleUser)
                .build();
        when(taskRepository.findById(513L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.updateStatus(513L, TaskStatus.PENDING_REVIEW, 1L, Role.STAFF);

        assertEquals(TaskStatus.PENDING_REVIEW, result.getStatus());
        verify(notificationService).send(eq(2L), eq("Công việc đang chờ kiểm duyệt"),
                any(String.class), eq(NotificationType.TASK_UPDATED), eq(513L), eq("Task"));
    }

    @Test
    @DisplayName("Không cho gửi kiểm duyệt nếu chưa được gán reviewer")
    void submittingNormalTaskWithoutReviewerIsRejected() {
        Task task = Task.builder()
                .id(516L)
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.DOING)
                .requiresApproval(true)
                .assignee(sampleUser)
                .creator(sampleUser)
                .build();
        when(taskRepository.findById(516L)).thenReturn(Optional.of(task));

        assertThrows(BusinessException.class,
                () -> taskService.updateStatus(516L, TaskStatus.PENDING_REVIEW, 1L, Role.STAFF));
    }

    @Test
    @DisplayName("Kiểm tra viên bắt đầu kiểm duyệt và chuyển công việc sang IN_REVIEW")
    void assignedReviewerCanStartReview() {
        Task task = Task.builder()
                .id(514L)
                .title("Bàn giao dự án")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.PENDING_REVIEW)
                .requiresApproval(true)
                .assignedReviewer(sampleUser)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED)
                .creator(sampleUser)
                .build();
        when(taskRepository.findById(514L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.startReview(514L, 1L, Role.REVIEWER);

        assertEquals(TaskStatus.IN_REVIEW, result.getStatus());
    }

    @Test
    @DisplayName("QC không đạt chuyển công việc đang kiểm duyệt sang REVISION_REQUIRED")
    void reviewerRequestsRevisionForNormalTaskInReview() {
        Task task = Task.builder()
                .id(515L)
                .title("Bàn giao dự án")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.IN_REVIEW)
                .requiresApproval(true)
                .assignedReviewer(sampleUser)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED)
                .assignee(sampleUser)
                .creator(sampleUser)
                .build();
        when(taskRepository.findById(515L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.reject(515L, 1L, "Thiếu tài liệu", Role.REVIEWER);

        assertEquals(TaskStatus.REVISION_REQUIRED, result.getStatus());
        assertEquals("Thiếu tài liệu", result.getReviewNote());
    }

    @Test
    @DisplayName("Ban Giám Đốc phê duyệt task NORMAL sẽ hoàn thành công việc")
    void testApprovalRecordsApprover() {
        Task task = Task.builder()
                .id(504L)
                .title("Số hóa hồ sơ")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.PENDING_APPROVAL)
                .requiresApproval(true)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .deliverable("Biên bản kết quả")
                .handoverNote("Bàn giao kết quả phê duyệt")
                .handoverAt(LocalDateTime.now())
                .build();
        when(taskRepository.findById(504L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.approve(504L, 1L, "Đạt yêu cầu", Role.DIRECTOR);

        assertEquals(TaskStatus.DONE, result.getStatus());
        assertEquals(1L, result.getApprovedById());
        assertNotNull(result.getApprovedAt());
        assertEquals("Đạt yêu cầu", result.getApprovalNote());
        assertEquals(100, result.getProgress());
    }

    @Test
    @DisplayName("Kiểm tra viên xác nhận QC, chuyển tiếp dự án tới bước phê duyệt cuối")
    void testReviewerApprovalSendsNormalTaskToDirectorApproval() {
        Task task = Task.builder()
                .id(506L)
                .title("Kiểm thử dự án")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.REVIEW)
                .requiresApproval(true)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignedReviewer(sampleUser)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED)
                .deliverable("Bộ tài liệu đã kiểm thử")
                .handoverNote("Bàn giao kết quả kiểm thử")
                .handoverAt(LocalDateTime.now())
                .build();
        when(taskRepository.findById(506L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.reviewApprove(506L, 1L, "Đạt kiểm thử", Role.REVIEWER);

        assertEquals(TaskStatus.PENDING_APPROVAL, result.getStatus());
        assertTrue(result.getRequiresApproval());
        assertEquals(1L, result.getReviewedById());
        assertEquals("Đạt kiểm thử", result.getReviewNote());
        assertNull(result.getApprovedById());
        assertEquals(100, result.getProgress());
        assertNull(result.getCompletedAt());
    }

    @Test
    @DisplayName("Xác nhận kiểm thử báo rõ khi chưa ghi nhận thông tin bàn giao")
    void reviewerApprovalExplainsMissingHandoverInformation() {
        Task task = Task.builder()
                .id(516L)
                .title("Kiểm thử dự án thiếu bàn giao")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.REVIEW)
                .requiresApproval(true)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignedReviewer(sampleUser)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED)
                .deliverable("Bộ tài liệu đã kiểm thử")
                .build();
        when(taskRepository.findById(516L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> taskService.reviewApprove(516L, 1L, "Đạt kiểm thử", Role.REVIEWER));

        assertEquals(
                "Không thể xác nhận kiểm thử khi chưa hoàn tất thông tin bàn giao. Vui lòng ghi nhận nội dung bàn giao trước.",
                exception.getMessage());
    }

    @Test
    @DisplayName("Kiểm tra viên có thể hoàn tất dự án không yêu cầu Ban Giám Đốc phê duyệt")
    void testReviewerApprovalCompletesNormalTaskWithoutDirectorApproval() {
        Task task = Task.builder()
                .id(512L)
                .title("Đầu việc dự án không cần duyệt cuối")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.REVIEW)
                .requiresApproval(false)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignedReviewer(sampleUser)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED)
                .deliverable("Bản hoàn thành")
                .handoverNote("Bàn giao cho người tiếp nhận")
                .handoverAt(LocalDateTime.now())
                .build();
        when(taskRepository.findById(512L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.reviewApprove(512L, 1L, "Đạt kiểm thử", Role.REVIEWER);

        assertEquals(TaskStatus.DONE, result.getStatus());
        assertFalse(result.getRequiresApproval());
        assertEquals(100, result.getProgress());
        assertNotNull(result.getCompletedAt());
    }

    @Test
    @DisplayName("Kiểm tra viên yêu cầu chỉnh sửa sẽ trả công việc về TODO")
    void testReviewerRejectionReturnsNormalTaskTaskForChanges() {
        Task task = Task.builder()
                .id(507L)
                .title("Kiểm thử dự án")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.REVIEW)
                .requiresApproval(true)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignedReviewer(sampleUser)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED)
                .build();
        when(taskRepository.findById(507L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.reject(507L, 1L, "Cần chỉnh sửa", Role.REVIEWER);

        assertEquals(TaskStatus.TODO, result.getStatus());
        assertEquals(1L, result.getReviewedById());
        assertEquals("Cần chỉnh sửa", result.getReviewNote());
    }

    @Test
    @DisplayName("Nhân viên và Kiểm tra viên đều gửi được ticket hỗ trợ")
    void staffAndReviewerCanCreateSupportTickets() {
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(userRepository.findByRoleAndIsActiveTrue(Role.MANAGER)).thenReturn(List.of());
        when(userRepository.findByRoleAndIsActiveTrue(Role.REVIEWER)).thenReturn(List.of());
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        for (Role role : List.of(Role.STAFF, Role.REVIEWER)) {
            TaskCreateRequest request = new TaskCreateRequest();
            request.setTitle("Không thể đăng nhập");
            request.setTaskType(TaskType.SUPPORT);
            request.setPriority(Priority.HIGH);
            request.setSupportImpactLevel(TaskIssueImpact.HIGH);
            request.setAffectedScope(TicketAffectedScope.UNIT);

            TaskDTO result = taskService.create(request, 1L, role);

            assertEquals(TaskType.SUPPORT, result.getTaskType());
            assertEquals(TaskStatus.OPEN, result.getStatus());
            assertEquals(1L, result.getCreatorId());
        }
    }


    @Test
    @DisplayName("Ban Giám Đốc trả công việc về IN_PROGRESS để tiếp tục xử lý")
    void testDirectorReturnTask() {
        Task task = Task.builder()
                .id(508L)
                .title("Kiểm thử nghiệm thu")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.PENDING_APPROVAL)
                .requiresApproval(true)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignee(sampleUser)
                .assignedReviewer(sampleUser)
                .deliverable("Kết quả xử lý ticket")
                .handoverNote("Bàn giao ticket đã xử lý")
                .handoverAt(LocalDateTime.now())
                .build();
        when(taskRepository.findById(508L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.returnTask(508L, 1L, "Yêu cầu sửa lại module A", Role.DIRECTOR);

        assertEquals(TaskStatus.IN_PROGRESS, result.getStatus());
        assertEquals(1L, result.getApprovedById());
        assertEquals("Yêu cầu sửa lại module A", result.getApprovalNote());
        assertNull(result.getCompletedAt());
    }

    @Test
    @DisplayName("Ban Giám Đốc từ chối công việc chuyển sang REJECTED và kết thúc làm việc")
    void testDirectorRejectTaskTerminatesWork() {
        Task task = Task.builder()
                .id(509L)
                .title("Dự án hủy bỏ")
                .taskType(TaskType.NORMAL)
                .status(TaskStatus.PENDING_APPROVAL)
                .requiresApproval(true)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignee(sampleUser)
                .assignedReviewer(sampleUser)
                .build();
        when(taskRepository.findById(509L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.reject(509L, 1L, "Không đạt tiêu chuẩn công ty", Role.DIRECTOR);

        assertEquals(TaskStatus.REJECTED, result.getStatus());
        assertEquals("Không đạt tiêu chuẩn công ty", result.getApprovalNote());
        assertNull(result.getCompletedAt());
    }

    @Test
    @DisplayName("Workflow SUPPORT: Chuyển đổi qua QC (IN_PROGRESS -> REVIEW -> RESOLVED -> CLOSED) thành công")
    void testSupportWorkflowWithQcReviewLoop() {
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.IN_PROGRESS, TaskStatus.REVIEW));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.REVIEW, TaskStatus.RESOLVED));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.REVIEW, TaskStatus.IN_PROGRESS));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.SUPPORT, TaskStatus.REVIEW, TaskStatus.REVISION_REQUIRED));
        assertDoesNotThrow(() -> workflowService.validateTransition(
                TaskType.SUPPORT, TaskStatus.REVISION_REQUIRED, TaskStatus.IN_PROGRESS));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.REVIEW, TaskStatus.RETURNED));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.RETURNED, TaskStatus.IN_PROGRESS));
        assertDoesNotThrow(() -> workflowService.validateTransition(TaskType.SUPPORT, TaskStatus.RESOLVED, TaskStatus.CLOSED));
    }

    @Test
    @DisplayName("Reviewer phê duyệt ticket SUPPORT chuyển trực tiếp sang RESOLVED (hoàn thành xử lý)")
    void testReviewerApproveSupportTicketResolvesDirectly() {
        Task ticket = Task.builder()
                .id(510L)
                .title("Lỗi server kết nối AI")
                .taskType(TaskType.SUPPORT)
                .status(TaskStatus.REVIEW)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignee(sampleUser)
                .assignedReviewer(sampleUser)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED)
                .deliverable("Kết quả xử lý AI")
                .handoverNote("Bàn giao ticket đã xử lý")
                .handoverAt(LocalDateTime.now())
                .build();
        when(taskRepository.findById(510L)).thenReturn(Optional.of(ticket));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.reviewApprove(510L, 1L, "Kiểm thử đạt yêu cầu", Role.REVIEWER);

        assertEquals(TaskStatus.RESOLVED, result.getStatus());
        assertEquals(100, result.getProgress());
        assertNotNull(result.getCompletedAt());
        assertEquals("Kiểm thử đạt yêu cầu", result.getReviewNote());
    }

    @Test
    @DisplayName("Reviewer yêu cầu chỉnh sửa ticket SUPPORT chuyển sang REVISION_REQUIRED")
    void testReviewerRejectSupportTicketRequiresRevision() {
        Task ticket = Task.builder()
                .id(511L)
                .title("Lỗi kết nối CSDL")
                .taskType(TaskType.SUPPORT)
                .status(TaskStatus.REVIEW)
                .priority(Priority.HIGH)
                .creator(sampleUser)
                .assignee(sampleUser)
                .assignedReviewer(sampleUser)
                .reviewerAssignmentResponseStatus(TaskAssignmentStatus.ACCEPTED)
                .build();
        when(taskRepository.findById(511L)).thenReturn(Optional.of(ticket));
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskDTO result = taskService.reject(511L, 1L, "Vẫn phát sinh mã lỗi 500", Role.REVIEWER);

        assertEquals(TaskStatus.REVISION_REQUIRED, result.getStatus());
        assertEquals("Vẫn phát sinh mã lỗi 500", result.getReviewNote());
    }
}

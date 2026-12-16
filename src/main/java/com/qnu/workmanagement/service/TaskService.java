package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.TaskCreateRequest;
import com.qnu.workmanagement.dto.request.TaskDuplicateRequest;
import com.qnu.workmanagement.dto.request.TaskUpdateRequest;
import com.qnu.workmanagement.dto.request.DeadlineExtensionRequest;
import com.qnu.workmanagement.dto.request.TaskExecutionUpdateRequest;
import com.qnu.workmanagement.dto.response.TaskHistoryDTO;
import com.qnu.workmanagement.dto.response.TaskHistoryAttachmentDTO;
import com.qnu.workmanagement.dto.response.TaskTraceDTO;
import com.qnu.workmanagement.dto.response.DeadlineExtensionDTO;
import com.qnu.workmanagement.dto.response.AttachmentDTO;
import com.qnu.workmanagement.dto.response.TaskDTO;
import com.qnu.workmanagement.dto.response.TaskRelationDTO;
import com.qnu.workmanagement.dto.response.TaskQueueItemDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.*;
import com.qnu.workmanagement.model.enums.DeadlineExtensionStatus;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.SlaStatus;
import com.qnu.workmanagement.model.enums.AttachmentType;
import com.qnu.workmanagement.model.enums.TaskAssignmentStatus;
import com.qnu.workmanagement.model.enums.TaskAssignmentDeclineReason;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.model.enums.TaskListView;
import com.qnu.workmanagement.model.enums.TaskWorkQueue;
import com.qnu.workmanagement.repository.*;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.LocalDate;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TaskService {
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final CommentRepository commentRepository;
    private final AttachmentRepository attachmentRepository;
    private final NotificationService notificationService;
    private final TaskWorkflowService workflowService;
    private final TaskSlaService taskSlaService;
    private final TaskAccessService taskAccessService;
    private final ModelMapper modelMapper;
    private final TaskHistoryRepository taskHistoryRepository;
    private final TaskHistoryService taskHistoryService;
    private final TaskDeadlineExtensionRepository deadlineExtensionRepository;
    private final TicketRatingRepository ticketRatingRepository;
    private final FileStorageService fileStorageService;

    @Transactional(readOnly = true)
    public Page<TaskDTO> search(String keyword, TaskType taskType, TaskStatus status, Priority priority,
            Long assigneeId, String department, Long categoryId, Pageable pageable, Long userId, Role role) {
        return search(keyword, taskType, status, priority, assigneeId, department, categoryId,
                null, null, pageable, userId, role);
    }

    @Transactional(readOnly = true)
    public Page<TaskDTO> search(String keyword, TaskType taskType, TaskStatus status, Priority priority,
            Long assigneeId, String department, Long categoryId, String relationLevel, Long parentTaskId,
            Pageable pageable, Long userId, Role role) {
        String cleanKeyword = (keyword != null && !keyword.trim().isEmpty()) ? keyword.trim() : null;
        String cleanDepartment = (department != null && !department.trim().isEmpty()) ? department.trim() : null;
        String cleanRelationLevel = relationLevel == null ? null : relationLevel.trim().toUpperCase();
        if (cleanRelationLevel != null && !cleanRelationLevel.isEmpty()
                && !Set.of("PARENT", "CHILD", "INDEPENDENT").contains(cleanRelationLevel)) {
            throw new BusinessException("Cấp độ công việc không hợp lệ");
        }
        String managerDepartment = role == Role.MANAGER ? resolveUserDepartment(userId) : null;
        List<TaskStatus> reviewerQueueStatuses = role == Role.REVIEWER
                ? List.of(TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW)
                : List.of(TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW,
                        TaskStatus.PENDING_APPROVAL);
        if (cleanRelationLevel == null && parentTaskId == null) {
            return taskRepository.searchVisibleTasks(cleanKeyword, taskType, status, priority, assigneeId,
                    cleanDepartment, categoryId,
                    role == Role.ADMIN || role == Role.DIRECTOR,
                    role == Role.MANAGER, role == Role.STAFF, role == Role.REVIEWER,
                    managerDepartment, userId, reviewerQueueStatuses, pageable)
                    .map(this::toDTO);
        }
        return taskRepository.searchVisibleTasksByRelation(cleanKeyword, taskType, status, priority, assigneeId,
                cleanDepartment, categoryId, cleanRelationLevel, parentTaskId,
                role == Role.ADMIN || role == Role.DIRECTOR,
                role == Role.MANAGER, role == Role.STAFF, role == Role.REVIEWER,
                managerDepartment, userId, reviewerQueueStatuses, pageable)
                .map(this::toDTO);
    }

    public Page<TaskDTO> search(String keyword, TaskType taskType, TaskStatus status, Priority priority,
            Long assigneeId, Pageable pageable, Long userId, Role role) {
        return search(keyword, taskType, status, priority, assigneeId, null, null, pageable, userId, role);
    }

    @Transactional(readOnly = true)
    public TaskDTO getById(Long id, Long userId, Role role) {
        Task task = findById(id);
        taskAccessService.assertCanView(task, userId, role);
        return toDTO(task, userId);
    }

    @Transactional(readOnly = true)
    public List<TaskHistoryDTO> getHistory(Long id, Long userId, Role role) {
        Task task = findById(id);
        taskAccessService.assertCanView(task, userId, role);
        return taskHistoryRepository.findByTaskIdOrderByCreatedAtDesc(id).stream().map(history -> {
            TaskHistoryDTO dto = new TaskHistoryDTO();
            dto.setId(history.getId());
            dto.setAction(history.getAction());
            dto.setDetails(history.getDetails());
            dto.setPreviousStatus(history.getPreviousStatus());
            dto.setNextStatus(history.getNextStatus());
            dto.setPreviousStep(history.getPreviousStep());
            dto.setNextStep(history.getNextStep());
            dto.setCreatedAt(history.getCreatedAt());
            dto.setAttachments(history.getAttachments().stream().map(attachment -> {
                TaskHistoryAttachmentDTO attachmentDTO = new TaskHistoryAttachmentDTO();
                attachmentDTO.setAttachmentId(attachment.getAttachmentId());
                attachmentDTO.setFileName(attachment.getFileName());
                attachmentDTO.setFileUrl(attachment.getFileUrl());
                attachmentDTO.setFileSize(attachment.getFileSize());
                attachmentDTO.setMimeType(attachment.getMimeType());
                attachmentDTO.setUploadedByName(attachment.getUploadedByName());
                attachmentDTO.setUploadedAt(attachment.getUploadedAt());
                return attachmentDTO;
            }).toList());
            if (history.getActor() != null) {
                dto.setActorId(history.getActor().getId());
                dto.setActorName(history.getActor().getFullName());
            }
            return dto;
        }).toList();
    }

    @Transactional(readOnly = true)
    public Page<TaskTraceDTO> traceHistory(String keyword, LocalDateTime from, LocalDateTime to,
            Pageable pageable, Long userId, Role role) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BusinessException("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc");
        }
        String cleanKeyword = keyword == null || keyword.isBlank() ? null : keyword.trim();
        String managerDepartment = role == Role.MANAGER ? resolveUserDepartment(userId) : null;
        List<TaskStatus> reviewStatuses = List.of(
                TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW);
        return taskHistoryRepository.searchTraceEvents(cleanKeyword == null ? "" : cleanKeyword,
                        from != null, from, to != null, to, userId, role == Role.MANAGER, managerDepartment,
                        role == Role.ADMIN || role == Role.DIRECTOR,
                        role == Role.REVIEWER, reviewStatuses, pageable)
                .map(history -> {
                    TaskTraceDTO dto = new TaskTraceDTO();
                    Task task = history.getTask();
                    dto.setHistoryId(history.getId());
                    dto.setTaskId(task.getId());
                    dto.setTaskCode(task.getCode());
                    dto.setTaskTitle(task.getTitle());
                    dto.setTaskType(task.getTaskType());
                    if (task.getParentTask() != null) {
                        dto.setParentTaskId(task.getParentTask().getId());
                        dto.setParentTaskCode(task.getParentTask().getCode());
                        dto.setParentTaskTitle(task.getParentTask().getTitle());
                    }
                    dto.setDepartment(resolveTaskDepartment(task));
                    dto.setAction(history.getAction());
                    dto.setDetails(history.getDetails());
                    dto.setPreviousStatus(history.getPreviousStatus());
                    dto.setNextStatus(history.getNextStatus());
                    dto.setPreviousStep(history.getPreviousStep());
                    dto.setNextStep(history.getNextStep());
                    dto.setCreatedAt(history.getCreatedAt());
                    if (history.getActor() != null) {
                        dto.setActorId(history.getActor().getId());
                        dto.setActorName(history.getActor().getFullName());
                    }
                    return dto;
                });
    }

    @Transactional(readOnly = true)
    public List<DeadlineExtensionDTO> getDeadlineExtensions(Long id, Long userId, Role role) {
        Task task = findById(id);
        taskAccessService.assertCanView(task, userId, role);
        List<TaskDeadlineExtension> extensions = deadlineExtensionRepository.findByTaskIdOrderByCreatedAtDesc(id);
        return extensions.stream()
                .map(extension -> toDeadlineExtensionDTO(extension, extensions)).toList();
    }

    @Transactional(readOnly = true)
    public List<DeadlineExtensionDTO> getDeadlineExtensionQueue(DeadlineExtensionStatus status, String department,
            Long assigneeId, LocalDateTime from, LocalDateTime to, Long userId, Role role) {
        if (role != Role.DIRECTOR && role != Role.MANAGER) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Manager hoặc Ban Giám Đốc được xem hàng đợi gia hạn");
        }
        if (from != null && to != null && from.isAfter(to)) {
            throw new BusinessException("Thời điểm bắt đầu phải trước hoặc bằng thời điểm kết thúc");
        }
        List<TaskDeadlineExtension> extensions = deadlineExtensionRepository
                .findByStatusOrderByCreatedAtDesc(status == null ? DeadlineExtensionStatus.PENDING : status)
                .stream()
                .filter(extension -> taskAccessService.canEditTask(extension.getTask(), userId, role))
                .filter(extension -> department == null || department.isBlank()
                        || resolveTaskDepartment(extension.getTask()) != null
                                && resolveTaskDepartment(extension.getTask()).equalsIgnoreCase(department.trim()))
                .filter(extension -> assigneeId == null || extension.getTask().getAssignee() != null
                        && assigneeId.equals(extension.getTask().getAssignee().getId()))
                .filter(extension -> from == null || !extension.getCreatedAt().isBefore(from))
                .filter(extension -> to == null || !extension.getCreatedAt().isAfter(to))
                .toList();
        List<Long> taskIds = extensions.stream().map(extension -> extension.getTask().getId()).distinct().toList();
        Map<Long, List<TaskDeadlineExtension>> historyByTask = taskIds.isEmpty()
                ? Map.of()
                : deadlineExtensionRepository.findByTaskIdInOrderByCreatedAtDesc(taskIds).stream()
                        .collect(Collectors.groupingBy(extension -> extension.getTask().getId()));
        return extensions.stream()
                .map(extension -> toDeadlineExtensionDTO(extension,
                        historyByTask.getOrDefault(extension.getTask().getId(), List.of())))
                .toList();
    }

    @Transactional
    public TaskDTO create(TaskCreateRequest request, Long creatorId, Role role) {
        User creator = userRepository.findById(creatorId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy creator"));

        Category selectedCategory = null;
        if (request.getCategoryId() != null) {
            selectedCategory = categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new BusinessException("Không tìm thấy danh mục"));
            if (!Boolean.TRUE.equals(selectedCategory.getActive())) {
                throw new BusinessException("Danh mục đã bị vô hiệu hóa");
            }
        }
        TaskType taskType = request.getTaskType() != null
                ? request.getTaskType()
                : selectedCategory != null && selectedCategory.getDefaultTaskType() != null
                        ? selectedCategory.getDefaultTaskType()
                        : TaskType.NORMAL;
        if (role == Role.ADMIN) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "ADMIN chỉ quản trị hệ thống, không được giao công việc");
        }
        // Chỉ DIRECTOR và MANAGER tạo công việc thường; STAFF và REVIEWER chỉ gửi
        // ticket hỗ trợ
        if ((role == Role.STAFF || role == Role.REVIEWER) && taskType != TaskType.SUPPORT) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ được phép tạo Ticket hỗ trợ");
        }
        if (taskType == TaskType.SUPPORT
                && (request.getSupportImpactLevel() == null || request.getAffectedScope() == null)) {
            throw new BusinessException("Vui lòng cung cấp mức độ và phạm vi ảnh hưởng của Ticket");
        }
        if (request.getReviewerId() != null
                && role != Role.MANAGER && role != Role.DIRECTOR) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Quản lý được gán Kiểm tra viên");
        }
        if (role != Role.DIRECTOR && role != Role.MANAGER
                && (request.getCollaboratorIds() != null && !request.getCollaboratorIds().isEmpty()
                        || request.getDependencyIds() != null && !request.getDependencyIds().isEmpty())) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Manager hoặc Ban Giám Đốc được thiết lập người phối hợp và công việc phụ thuộc");
        }
        boolean requestedApproval = Boolean.TRUE.equals(request.getRequiresApproval());
        if (requestedApproval && taskType == TaskType.SUPPORT) {
            throw new BusinessException("Ticket hỗ trợ không sử dụng bước phê duyệt của Ban Giám đốc");
        }
        TaskStatus initialStatus = workflowService.getDefaultInitialStatus(taskType);

        Task task = Task.builder()
                .code("TASK-" + java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase())
                .title(request.getTitle())
                .description(request.getDescription())
                .taskType(taskType)
                .requiresApproval(requestedApproval)
                .escalated(false)
                .archived(false)
                .creator(creator)
                .priority(request.getPriority())
                .supportImpactLevel(request.getSupportImpactLevel())
                .affectedScope(request.getAffectedScope())
                .status(initialStatus)
                .startDate(request.getStartDate())
                .dueDate(request.getDueDate())
                .estimatedHours(request.getEstimatedHours())
                .actualHours(request.getActualHours() != null
                        ? request.getActualHours() : BigDecimal.ZERO)
                .progress(0)
                .build();

        task.setSourceType(normalizeOptionalText(request.getSourceType(), 100));
        task.setReferenceCode(normalizeOptionalText(request.getReferenceCode(), 200));
        task.setRelatedUnit(normalizeOptionalText(request.getRelatedUnit(), 200));

        String creatorDepartment = normalizeDepartment(creator.getDepartment());
        String requestedDepartment = normalizeDepartment(request.getDepartment());
        if (requestedDepartment == null && selectedCategory != null) {
            requestedDepartment = normalizeDepartment(selectedCategory.getDefaultDepartment());
        }
        if (role == Role.MANAGER && requestedDepartment != null
                && !requestedDepartment.equalsIgnoreCase(creatorDepartment == null ? "" : creatorDepartment)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Trưởng bộ phận chỉ được tạo công việc trong bộ phận của mình");
        }
        task.setDepartment(role == Role.MANAGER ? creatorDepartment : requestedDepartment);
        task.setDepartmentCode(normalizeOptionalText(request.getDepartmentCode(), 50));
        if (role == Role.MANAGER) {
            task.setSupervisor(creator);
        }

        if (request.getAssigneeId() != null) {
            User assignee = userRepository.findById(request.getAssigneeId())
                    .orElseThrow(() -> new BusinessException("Không tìm thấy assignee"));
            if (role == Role.MANAGER && !creatorId.equals(assignee.getId())) {
                assertActiveStaffAssignee(assignee);
                assertSameDepartment(assignee, creatorDepartment);
            } else if (role == Role.DIRECTOR) {
                assertActiveManagerOrStaffAssignee(assignee);
            }
            if (task.getDepartment() == null) {
                task.setDepartment(normalizeDepartment(assignee.getDepartment()));
            }
            if (role == Role.DIRECTOR && assignee.getRole() == Role.MANAGER) {
                task.setSupervisor(assignee);
            }
            task.setAssignee(assignee);
            task.setAssignmentResponseStatus(TaskAssignmentStatus.PENDING);
        }

        if (selectedCategory != null) {
            task.setCategory(selectedCategory);
        }

        task.setAssignedReviewer(resolveReviewer(request.getReviewerId()));
        if (task.getAssignedReviewer() != null) {
            task.setReviewerAssignmentResponseStatus(TaskAssignmentStatus.PENDING);
        }

        if (request.getParentTaskId() != null) {
            Task parentTask = findById(request.getParentTaskId());
            assertNotArchived(parentTask);
            taskAccessService.assertCanView(parentTask, creatorId, role);
            task.setParentTask(parentTask);
        }
        if (request.getRequiredSubtask() != null) {
            task.setRequiredSubtask(request.getRequiredSubtask());
        } else {
            task.setRequiredSubtask(true);
        }

        if (request.getDeliverable() != null) {
            task.setDeliverable(request.getDeliverable());
        }
        taskSlaService.initialize(task);
        Task saved = taskRepository.save(task);
        recordWorkflowHistory(saved, creator, "CREATED", null, saved.getStatus(),
                null, saved.getStatus().name(), "Tạo công việc");
        if (request.getCollaboratorIds() != null || request.getDependencyIds() != null) {
            setCollaborators(saved, request.getCollaboratorIds());
            setDependencies(saved, request.getDependencyIds(), creatorId, role);
            taskRepository.save(saved);
            if (!saved.getCollaborators().isEmpty()) {
                recordHistory(saved, creator, "COLLABORATORS_CHANGED",
                        "Thêm người phối hợp: " + collaboratorNames(saved.getCollaborators()));
            }
        }
        if (saved.getAssignee() != null) {
            recordHistory(saved, creator, "ASSIGNED", "Giao cho " + saved.getAssignee().getFullName());
        }
        if (saved.getAssignedReviewer() != null) {
            recordHistory(saved, creator, "REVIEWER_ASSIGNED",
                    "Giao kiểm thử cho " + saved.getAssignedReviewer().getFullName());
        }

        if (saved.getAssignee() != null) {
            notificationService.send(
                    saved.getAssignee().getId(),
                    "Bạn được giao công việc mới",
                    "Công việc: " + saved.getTitle(),
                    NotificationType.TASK_ASSIGNED,
                    saved.getId(), "Task");
        }
        if (saved.getAssignedReviewer() != null) {
            notificationService.send(
                    saved.getAssignedReviewer().getId(),
                    "Bạn được giao duyệt Task",
                    "Công việc: " + saved.getTitle(),
                    NotificationType.TASK_ASSIGNED, saved.getId(), "Task");
        }
        if (taskType == TaskType.EMERGENCY) {
            userRepository.findByRoleAndIsActiveTrue(Role.DIRECTOR)
                    .forEach(director -> notificationService.send(director.getId(), "Cảnh báo: Sự cố khẩn cấp",
                            "Sự cố '" + saved.getTitle() + "' cần được xử lý ngay.",
                            NotificationType.ESCALATION, saved.getId(), "Task"));
        }
        if (taskType == TaskType.SUPPORT) {
            userRepository.findByRoleAndIsActiveTrue(Role.MANAGER)
                    .forEach(manager -> notificationService.send(manager.getId(), "Ticket hỗ trợ mới",
                            "Ticket '" + saved.getTitle() + "' đang chờ phân công.",
                            NotificationType.TASK_ASSIGNED, saved.getId(), "Task"));
        }

        return toDTO(saved);
    }

    @Transactional
    public TaskDTO update(Long id, TaskUpdateRequest request, Long userId, Role role) {
        Task task = findById(id);
        assertNotArchived(task);
        taskAccessService.assertCanEditTask(task, userId, role);
        String changeSummary = describeChanges(task, request);
        Priority previousPriority = task.getPriority();
        Long previousAssigneeId = task.getAssignee() != null ? task.getAssignee().getId() : null;
        String previousAssigneeName = task.getAssignee() != null ? task.getAssignee().getFullName() : null;
        boolean workflowChanged = request.getTaskType() != null && request.getTaskType() != task.getTaskType();
        if (workflowChanged) {
            TaskType currentType = task.getTaskType() != null ? task.getTaskType() : TaskType.NORMAL;
            boolean hasStarted = task.getStatus() != workflowService.getDefaultInitialStatus(currentType)
                    || task.getActualStartedAt() != null
                    || task.getActualEndedAt() != null
                    || task.getCompletedAt() != null
                    || task.getApprovedAt() != null
                    || task.getReviewedAt() != null;
            if (hasStarted) {
                throw new BusinessException("Chỉ có thể đổi loại công việc trước khi bắt đầu quy trình");
            }
        }
        if (request.getDueDate() != null && task.getDueDate() != null
                && !request.getDueDate().equals(task.getDueDate())) {
            throw new BusinessException("Hạn hoàn thành cần được thay đổi qua đề xuất gia hạn");
        }
        boolean slaChanged = workflowChanged
                || request.getPriority() != null && request.getPriority() != task.getPriority()
                || request.getDueDate() != null && !request.getDueDate().equals(task.getDueDate());

        if (request.getTitle() != null)
            task.setTitle(request.getTitle());
        if (request.getDescription() != null)
            task.setDescription(request.getDescription());
        if (request.getSourceType() != null)
            task.setSourceType(normalizeOptionalText(request.getSourceType(), 100));
        if (request.getReferenceCode() != null)
            task.setReferenceCode(normalizeOptionalText(request.getReferenceCode(), 200));
        if (request.getRelatedUnit() != null)
            task.setRelatedUnit(normalizeOptionalText(request.getRelatedUnit(), 200));
        TaskType updatedTaskType = request.getTaskType() != null ? request.getTaskType() : task.getTaskType();
        if (updatedTaskType == TaskType.SUPPORT && request.getSupportImpactLevel() != null)
            task.setSupportImpactLevel(request.getSupportImpactLevel());
        if (updatedTaskType == TaskType.SUPPORT && request.getAffectedScope() != null)
            task.setAffectedScope(request.getAffectedScope());
        if (workflowChanged) {
            task.setTaskType(request.getTaskType());
            task.setStatus(workflowService.getDefaultInitialStatus(request.getTaskType()));
            task.setProgress(0);
            task.setCompletedAt(null);
        }
        if (request.getRequiresApproval() != null
                && request.getRequiresApproval() != Boolean.TRUE.equals(task.getRequiresApproval())) {
            if (task.getTaskType() == TaskType.SUPPORT) {
                throw new BusinessException("Ticket hỗ trợ không sử dụng bước phê duyệt của Ban Giám đốc");
            }
            if (!workflowChanged && task.getStatus() != TaskStatus.TODO) {
                throw new BusinessException("Không thể thay đổi yêu cầu phê duyệt sau khi bắt đầu công việc");
            }
            task.setRequiresApproval(request.getRequiresApproval());
        }
        if (request.getPriority() != null)
            task.setPriority(request.getPriority());
        if (request.getStartDate() != null)
            task.setStartDate(request.getStartDate());
        if (request.getDueDate() != null)
            task.setDueDate(request.getDueDate());
        if (request.getEstimatedHours() != null) {
            if (request.getEstimatedHours().compareTo(BigDecimal.ZERO) < 0) {
                throw new BusinessException("Thời lượng dự kiến không được âm");
            }
            task.setEstimatedHours(request.getEstimatedHours());
        }
        if (request.getActualHours() != null) {
            if (request.getActualHours().compareTo(BigDecimal.ZERO) < 0) {
                throw new BusinessException("Thời lượng thực tế không được âm");
            }
            task.setActualHours(request.getActualHours());
        }
        if (request.getDeliverable() != null)
            task.setDeliverable(request.getDeliverable());
        if (request.getDelayReason() != null)
            task.setDelayReason(request.getDelayReason());
        if (request.getDelayReasonCategory() != null)
            task.setDelayReasonCategory(request.getDelayReasonCategory());
        if (request.getDelayNature() != null)
            task.setDelayNature(request.getDelayNature());

        if (request.getParentTaskId() != null) {
            if (request.getParentTaskId().equals(id)) {
                throw new BusinessException("Công việc không thể là công việc cha của chính nó");
            }
            Task parent = findById(request.getParentTaskId());
            assertNotArchived(parent);
            taskAccessService.assertCanView(parent, userId, role);
            if (isParentOf(parent, task.getId())) {
                throw new BusinessException("Không thể tạo vòng lặp công việc cha-con");
            }
            task.setParentTask(parent);
        } else if (Boolean.TRUE.equals(request.getClearParentTask())) {
            task.setParentTask(null);
        }
        if (request.getRequiredSubtask() != null) {
            task.setRequiredSubtask(request.getRequiredSubtask());
        }

        boolean assigneeChanged = false;
        boolean resendingAfterDecline = false;
        if (request.getAssigneeId() != null) {
            assigneeChanged = !java.util.Objects.equals(previousAssigneeId, request.getAssigneeId());
            resendingAfterDecline = task.getAssignmentResponseStatus() == TaskAssignmentStatus.DECLINED;
            if (assigneeChanged) {
                String reason = request.getReassignmentReason();
                if (reason == null || reason.isBlank()) {
                    throw new BusinessException("Vui lòng nhập lý do khi điều chỉnh người phụ trách");
                }
            }
            User newAssignee = userRepository.findById(request.getAssigneeId())
                    .orElseThrow(() -> new BusinessException("Không tìm thấy assignee"));
            if (role == Role.MANAGER && !userId.equals(newAssignee.getId())) {
                assertActiveStaffAssignee(newAssignee);
                assertSameDepartment(newAssignee, resolveUserDepartment(userId));
            } else if (role == Role.DIRECTOR) {
                assertActiveManagerOrStaffAssignee(newAssignee);
            }
            if (assigneeChanged || resendingAfterDecline) {
                task.setAssignmentResponseStatus(TaskAssignmentStatus.PENDING);
                task.setAssignmentResponseAt(null);
                task.setAssignmentDeclineReason(null);
                task.setAssignmentDeclineCategory(null);
            }
            task.setAssignee(newAssignee);
            if (task.getDepartment() == null) {
                task.setDepartment(normalizeDepartment(newAssignee.getDepartment()));
            }
            if (role == Role.MANAGER && task.getSupervisor() == null) {
                task.setSupervisor(userRepository.findById(userId).orElse(null));
            }
            if (role == Role.DIRECTOR && newAssignee.getRole() == Role.MANAGER) {
                task.setSupervisor(newAssignee);
            }
            notificationService.send(
                    newAssignee.getId(), "Bạn được giao công việc",
                    "Công việc: " + task.getTitle(),
                    NotificationType.TASK_ASSIGNED, task.getId(), "Task");
        }

        if (request.getReviewerId() != null) {
            taskAccessService.assertCanAssignReviewer(task, userId, role);
            User reviewer = resolveReviewer(request.getReviewerId());
            boolean reviewerChanged = !java.util.Objects.equals(
                    task.getAssignedReviewer() != null ? task.getAssignedReviewer().getId() : null,
                    reviewer != null ? reviewer.getId() : null);
            boolean reviewerDeclined =
                    task.getReviewerAssignmentResponseStatus() == TaskAssignmentStatus.DECLINED;
            boolean reviewerResponseMissing = task.getReviewerAssignmentResponseStatus() == null;
            if (reviewerChanged || reviewerDeclined || reviewerResponseMissing) {
                task.setAssignedReviewer(reviewer);
                task.setReviewerAssignmentResponseStatus(
                        reviewer == null ? null : TaskAssignmentStatus.PENDING);
                task.setReviewerAssignmentResponseAt(null);
                task.setReviewerAssignmentDeclineReason(null);
                task.setReviewerAssignmentDeclineCategory(null);
                if (reviewer != null) {
                    notificationService.send(reviewer.getId(),
                            "Bạn được giao kiểm thử công việc",
                            "Công việc: " + task.getTitle(),
                            NotificationType.TASK_ASSIGNED, task.getId(), "Task");
                }
            }
        }

        if (request.getCategoryId() != null) {
            var category = categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new BusinessException("Không tìm thấy danh mục"));
            boolean alreadyAssigned = task.getCategory() != null
                    && task.getCategory().getId().equals(category.getId());
            if (!Boolean.TRUE.equals(category.getActive()) && !alreadyAssigned) {
                throw new BusinessException("Danh mục đã bị vô hiệu hóa");
            }
            task.setCategory(category);
        }

        if (request.getDepartment() != null) {
            String department = normalizeDepartment(request.getDepartment());
            if (role == Role.MANAGER
                    && !java.util.Objects.equals(department, resolveUserDepartment(userId))) {
                throw new org.springframework.security.access.AccessDeniedException(
                        "Trưởng bộ phận chỉ được quản lý công việc trong bộ phận của mình");
            }
            task.setDepartment(department);
        }

        if (slaChanged) {
            taskSlaService.initialize(task);
        }
        Map<Long, String> previousCollaborators = request.getCollaboratorIds() != null
                ? collaboratorNameMap(task.getCollaborators())
                : Map.of();
        if (request.getCollaboratorIds() != null)
            setCollaborators(task, request.getCollaboratorIds());
        if (request.getDependencyIds() != null)
            setDependencies(task, request.getDependencyIds(), userId, role);
        Task saved = taskRepository.save(task);
        User actor = userRepository.findById(userId).orElse(null);
        if (request.getCollaboratorIds() != null) {
            String collaboratorChanges = describeCollaboratorChanges(previousCollaborators,
                    collaboratorNameMap(saved.getCollaborators()));
            if (collaboratorChanges != null) {
                recordHistory(saved, actor, "COLLABORATORS_CHANGED", collaboratorChanges);
            }
        }
        if (saved.getAssignee() != null && (assigneeChanged || resendingAfterDecline)) {
            recordHistory(saved, actor, "ASSIGNED",
                    (resendingAfterDecline ? "Giao lại sau khi từ chối: " : "Phân công: ")
                            + auditValue(previousAssigneeName) + " -> " + saved.getAssignee().getFullName()
                            + (request.getReassignmentReason() == null ? ""
                            : "; Lý do: " + request.getReassignmentReason().trim()));
        }
        if (request.getPriority() != null && request.getPriority() != previousPriority) {
            recordHistory(saved, actor, "PRIORITY_CHANGED",
                    "Mức độ ưu tiên: " + previousPriority + " -> " + saved.getPriority());
        }
        if (!changeSummary.isBlank()) {
            recordHistory(saved, actor, "UPDATED", "Cập nhật: " + changeSummary);
        }
        return toDTO(saved);
    }

    @Transactional
    public TaskDTO updateStatus(Long id, TaskStatus status, Long userId, Role role) {
        return updateStatus(id, status, null, userId, role);
    }

    @Transactional
    public TaskDTO updateStatus(Long id, TaskStatus status, String reason, Long userId, Role role) {
        Task task = findById(id);
        assertNotArchived(task);
        taskAccessService.assertCanUpdateStatus(task, userId, role, status);
        String cancellationReason = status == TaskStatus.CANCELLED ? requireActionReason(reason) : null;

        boolean resumingHeldStatus = task.getStatus() == TaskStatus.ON_HOLD
                && task.getStatusBeforeHold() == status;
        String resumedHoldReason = null;
        Long resumedHoldMinutes = null;
        if (status == TaskStatus.APPROVED
                || (status == TaskStatus.RETURNED && !resumingHeldStatus)
                || status == TaskStatus.IN_REVIEW
                || (status == TaskStatus.REVISION_REQUIRED && !resumingHeldStatus)
                || task.getStatus() == TaskStatus.PENDING_APPROVAL
                || status == TaskStatus.REJECTED && Boolean.TRUE.equals(task.getRequiresApproval())) {
            throw new BusinessException("Dùng thao tác phê duyệt, trả việc hoặc từ chối để xử lý bước duyệt");
        }
        if (status == TaskStatus.PENDING_REVIEW && task.getTaskType() != TaskType.SUPPORT
                && task.getAssignedReviewer() == null) {
            throw new BusinessException("Vui lòng gán kiểm tra viên trước khi gửi công việc đi kiểm duyệt");
        }
        if (task.getTaskType() != TaskType.SUPPORT
                && (status == TaskStatus.IN_PROGRESS || status == TaskStatus.DOING)
                && task.getDependencies().stream()
                        .anyMatch(dependency -> !workflowService.isDependencyReadyToStart(dependency.getStatus()))) {
            throw new BusinessException(
                    "Cần xác nhận hoặc bắt đầu các công việc phụ thuộc trước khi bắt đầu công việc này");
        }
        if (workflowService.isCompletedStatus(status) && status != TaskStatus.CANCELLED) {
            validateRequiredSubtasksCompleted(task);
        }
        TaskStatus currentStatus = task.getStatus();
        if (status == TaskStatus.ON_HOLD) {
            if (!isHoldableStatus(currentStatus)) {
                throw new BusinessException("Chỉ có thể tạm dừng công việc đang thực hiện");
            }
            task.setStatusBeforeHold(currentStatus);
            task.setPausedAt(LocalDateTime.now());
            task.setHoldReason(normalizeOptionalText(reason, 500));
        } else if (currentStatus == TaskStatus.ON_HOLD) {
            if (task.getStatusBeforeHold() == null || status != task.getStatusBeforeHold()) {
                throw new BusinessException("Công việc đang tạm dừng chỉ có thể tiếp tục trạng thái trước đó");
            }
            resumedHoldReason = task.getHoldReason();
            if (task.getPausedAt() != null) {
                long minutes = Math.max(0L, Duration.between(task.getPausedAt(), LocalDateTime.now()).toMinutes());
                task.setPausedMinutes(task.getPausedMinutes() == null ? minutes : task.getPausedMinutes() + minutes);
                resumedHoldMinutes = minutes;
            }
            task.setPausedAt(null);
            task.setHoldReason(null);
            task.setStatusBeforeHold(null);
        } else {
            workflowService.validateTransition(task.getTaskType(), currentStatus, status,
                    Boolean.TRUE.equals(task.getRequiresApproval()));
        }

        if (task.getTaskType() == TaskType.SUPPORT && role == Role.STAFF && task.getStatus() == TaskStatus.OPEN
                && status == TaskStatus.IN_PROGRESS) {
            userRepository.findById(userId).ifPresent(task::setAssignee);
        }
        TaskStatus previousStatus = task.getStatus();
        task.setStatus(status);

        if (workflowService.isCompletedStatus(status)) {
            validateHandoverForCompletion(task, "kết thúc công việc");
            task.setCompletedAt(LocalDateTime.now());
            task.setActualEndedAt(LocalDateTime.now());
            if (task.getActualStartedAt() != null && task.getActualHours() == null) {
                long minutes = java.time.Duration.between(task.getActualStartedAt(), task.getActualEndedAt()).toMinutes();
                if (task.getPausedMinutes() != null) {
                    minutes -= task.getPausedMinutes();
                }
                if (task.getStatus() == TaskStatus.ON_HOLD && task.getPausedAt() != null) {
                    minutes -= Math.max(0L, java.time.Duration.between(task.getPausedAt(), task.getActualEndedAt()).toMinutes());
                }
                minutes = Math.max(0L, minutes);
                task.setActualHours(BigDecimal.valueOf(minutes).divide(BigDecimal.valueOf(60), 2,
                        java.math.RoundingMode.HALF_UP));
            }
            task.setProgress(100);
            updateCompletionSla(task);
        } else if (status == TaskStatus.TODO || status == TaskStatus.OPEN) {
            task.setCompletedAt(null);
            task.setActualEndedAt(null);
            task.setProgress(0);
        } else if (status == TaskStatus.IN_PROGRESS || status == TaskStatus.DOING) {
            if (task.getActualStartedAt() == null) {
                task.setActualStartedAt(LocalDateTime.now());
            }
            task.setActualEndedAt(null);
            task.setCompletedAt(null);
        }

        Task saved = taskRepository.save(task);
        if (status == TaskStatus.CANCELLED) {
            cancelDirectSubtasks(saved, userRepository.findById(userId).orElse(null));
        }
        String statusDetails = "Trạng thái: " + previousStatus.name() + " -> " + status.name()
                + (cancellationReason == null ? "" : "; Lý do hủy: " + cancellationReason);
        if (status == TaskStatus.ON_HOLD && saved.getHoldReason() != null) {
            statusDetails += "; Lý do tạm dừng: " + saved.getHoldReason();
        } else if (currentStatus == TaskStatus.ON_HOLD && resumedHoldReason != null) {
            statusDetails += "; Lý do tạm dừng: " + resumedHoldReason;
            if (resumedHoldMinutes != null) {
                statusDetails += "; Thời gian tạm dừng: " + resumedHoldMinutes + " phút";
            }
        }
        recordWorkflowHistory(saved, userRepository.findById(userId).orElse(null),
                status == TaskStatus.CANCELLED ? "CANCELLED" : "STATUS_CHANGED",
                previousStatus, status, previousStatus.name(), status.name(),
                statusDetails);

        if (Set.of(TaskStatus.IN_PROGRESS, TaskStatus.ON_HOLD, TaskStatus.RETURNED,
                TaskStatus.RESOLVED, TaskStatus.DONE, TaskStatus.CLOSED,
                TaskStatus.CANCELLED).contains(status)) {
            NotificationType type = (status == TaskStatus.RESOLVED || status == TaskStatus.DONE
                    || status == TaskStatus.CLOSED)
                    ? NotificationType.TASK_COMPLETED
                    : NotificationType.TASK_UPDATED;
            notifyWatchers(saved, userId,
                    status == TaskStatus.CANCELLED ? "Công việc đã bị hủy"
                            : "Công việc có thay đổi trạng thái",
                    "Công việc '" + saved.getTitle() + "' chuyển sang trạng thái "
                            + status.name() + ".", type);
        }

        if (status == TaskStatus.PENDING_APPROVAL) {
            userRepository.findByRoleAndIsActiveTrue(Role.DIRECTOR).forEach(director -> notificationService.send(
                    director.getId(),
                    "Công việc cần Ban Giám Đốc phê duyệt",
                    "Công việc '" + saved.getTitle() + "' đang chờ phê duyệt.",
                    NotificationType.APPROVAL_NEEDED, saved.getId(), "Task"));
        }
        if (status == TaskStatus.PENDING_REVIEW && saved.getAssignedReviewer() != null) {
            notificationService.send(
                    saved.getAssignedReviewer().getId(),
                    "Công việc đang chờ kiểm duyệt",
                    "Công việc '" + saved.getTitle() + "' đã được gửi để kiểm tra.",
                    NotificationType.TASK_UPDATED, saved.getId(), "Task");
        }
        if (saved.getTaskType() == TaskType.SUPPORT && status == TaskStatus.RESOLVED && saved.getCreator() != null) {
            notificationService.send(saved.getCreator().getId(),
                    "Ticket sự cố đã được xử lý",
                    "Ticket '" + saved.getTitle()
                            + "' đã được đánh dấu là đã giải quyết. Bạn có thể kiểm tra và đánh giá.",
                    NotificationType.TASK_COMPLETED, saved.getId(), "Task");
        }
        if (saved.getTaskType() == TaskType.SUPPORT && status == TaskStatus.CLOSED && saved.getAssignee() != null) {
            notificationService.send(saved.getAssignee().getId(),
                    "Ticket đã đóng",
                    "Trưởng bộ phận đã đóng ticket '" + saved.getTitle() + "'.",
                    NotificationType.TASK_COMPLETED, saved.getId(), "Task");
        }

        return toDTO(saved);
    }

    @Transactional
    public TaskDTO updateExecutionDetails(Long id, TaskExecutionUpdateRequest request, Long userId, Role role) {
        Task task = findById(id);
        assertNotArchived(task);
        if (role == Role.STAFF) {
            taskAccessService.assertCanUpdateProgress(task, userId, role);
        } else if (role == Role.MANAGER) {
            taskAccessService.assertCanEditTask(task, userId, role);
        } else if (role == Role.DIRECTOR) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Ban Giám đốc không trực tiếp cập nhật kết quả thực hiện");
        } else {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Bạn không có quyền cập nhật kết quả thực hiện");
        }
        if (task.getStatus() == TaskStatus.ON_HOLD) {
            throw new BusinessException("Công việc đang tạm dừng; hãy tiếp tục công việc trước khi cập nhật kết quả");
        }
        if (request.getProgress() != null
                && !java.util.Objects.equals(task.getProgress(), request.getProgress())
                && (request.getUpdateNote() == null || request.getUpdateNote().isBlank())) {
            throw new BusinessException("Vui lòng nhập nội dung cập nhật khi thay đổi tiến độ");
        }
        Integer previousProgress = task.getProgress();
        String previousDeliverable = task.getDeliverable();
        String previousDelayReason = task.getDelayReason();
        var previousDelayReasonCategory = task.getDelayReasonCategory();
        var previousDelayNature = task.getDelayNature();
        BigDecimal previousActualHours = task.getActualHours();
        if (request.getDeliverable() != null) {
            task.setDeliverable(request.getDeliverable());
        }
        if (request.getDelayReason() != null) {
            task.setDelayReason(request.getDelayReason());
        }
        if (request.getDelayReasonCategory() != null) {
            task.setDelayReasonCategory(request.getDelayReasonCategory());
        }
        if (request.getDelayNature() != null) {
            task.setDelayNature(request.getDelayNature());
        }
        if (request.getActualHours() != null) {
            if (request.getActualHours().compareTo(BigDecimal.ZERO) < 0) {
                throw new BusinessException("Thời lượng thực tế không được âm");
            }
            task.setActualHours(request.getActualHours());
        }
        if (request.getProgress() != null) {
            if (workflowService.isCompletedStatus(task.getStatus()) && request.getProgress() != 100) {
                throw new BusinessException("Công việc đã hoàn thành phải giữ tiến độ 100%");
            }
            task.setProgress(request.getProgress());
        }
        Task saved = taskRepository.save(task);
        User actor = userRepository.findById(userId).orElse(null);
        List<String> changes = new java.util.ArrayList<>();
        if (request.getProgress() != null && !java.util.Objects.equals(previousProgress, saved.getProgress())) {
            changes.add("Tiến độ: " + previousProgress + "% -> " + saved.getProgress() + "%");
        }
        if (request.getDelayReason() != null
                && !java.util.Objects.equals(previousDelayReason, saved.getDelayReason())) {
            changes.add("Lý do chậm/trễ: " + auditValue(previousDelayReason) + " -> "
                    + auditValue(saved.getDelayReason()));
        }
        if (request.getDelayReasonCategory() != null
                && !java.util.Objects.equals(previousDelayReasonCategory, saved.getDelayReasonCategory())) {
            changes.add("Nhóm nguyên nhân: " + auditValue(previousDelayReasonCategory) + " -> "
                    + auditValue(saved.getDelayReasonCategory()));
        }
        if (request.getDelayNature() != null
                && !java.util.Objects.equals(previousDelayNature, saved.getDelayNature())) {
            changes.add("Tính chất nguyên nhân: " + auditValue(previousDelayNature) + " -> "
                    + auditValue(saved.getDelayNature()));
        }
        if (request.getDeliverable() != null
                && !java.util.Objects.equals(previousDeliverable, saved.getDeliverable())) {
            changes.add("Kết quả bàn giao: " + auditValue(previousDeliverable) + " -> "
                    + auditValue(saved.getDeliverable()));
        }
        if (request.getActualHours() != null
                && !java.util.Objects.equals(previousActualHours, saved.getActualHours())) {
            changes.add("Thời lượng thực tế: " + auditValue(previousActualHours) + " -> "
                    + auditValue(saved.getActualHours()));
        }
        if (request.getUpdateNote() != null && !request.getUpdateNote().isBlank()) {
            changes.add("Nội dung cập nhật: " + request.getUpdateNote().trim());
        }
        if (!changes.isEmpty()) {
            recordHistory(saved, actor, "EXECUTION_DETAILS_UPDATED", String.join("; ", changes));
        }
        return toDTO(saved);
    }

    @Transactional
    public TaskDTO handover(Long id, com.qnu.workmanagement.dto.request.TaskHandoverRequest request,
            Long userId, Role role) {
        Task task = findById(id);
        assertNotArchived(task);
        if (TaskRepository.COMPLETED_STATUSES.contains(task.getStatus())) {
            throw new BusinessException("Công việc đã kết thúc, không thể ghi nhận bàn giao mới");
        }
        boolean isAssignee = task.getAssignee() != null && task.getAssignee().getId().equals(userId);
        boolean isCreator = task.getCreator() != null && task.getCreator().getId().equals(userId);
        if (role != Role.DIRECTOR && role != Role.MANAGER && !isAssignee && !isCreator) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ người thực hiện, người giao việc hoặc người có thẩm quyền mới được bàn giao công việc");
        }
        if (task.getDeliverable() == null || task.getDeliverable().isBlank()) {
            throw new BusinessException("Vui lòng ghi nhận kết quả cần bàn giao trước khi bàn giao công việc");
        }
        String note = request.getHandoverNote() == null ? "" : request.getHandoverNote().trim();
        if (note.isEmpty()) {
            throw new BusinessException("Vui lòng ghi nội dung bàn giao");
        }
        User actor = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người bàn giao"));
        User recipient = null;
        if (request.getRecipientId() != null) {
            recipient = userRepository.findById(request.getRecipientId())
                    .orElseThrow(() -> new BusinessException("Không tìm thấy người tiếp nhận"));
            if (!Boolean.TRUE.equals(recipient.getIsActive())) {
                throw new BusinessException("Người tiếp nhận không còn hoạt động");
            }
        }
        task.setHandoverNote(note);
        task.setHandoverAt(LocalDateTime.now());
        task.setHandedOverBy(actor);
        task.setHandoverRecipient(recipient);
        Task saved = taskRepository.save(task);
        List<Attachment> handoverAttachments = List.of();
        if (request.getAttachmentIds() != null && !request.getAttachmentIds().isEmpty()) {
            Set<Long> requestedIds = new HashSet<>(request.getAttachmentIds());
            handoverAttachments = attachmentRepository.findByTaskId(saved.getId()).stream()
                    .filter(attachment -> requestedIds.contains(attachment.getId()))
                    .filter(attachment -> attachment.getAttachmentType() == AttachmentType.OUTPUT)
                    .toList();
            if (handoverAttachments.size() != requestedIds.size()) {
                throw new BusinessException("Chỉ được chọn tài liệu kết quả đầu ra thuộc công việc này");
            }
        }
        String attachmentSummary = handoverAttachments.isEmpty()
                ? ""
                : "; Tài liệu bàn giao: " + handoverAttachments.stream()
                        .map(Attachment::getFileName)
                        .collect(Collectors.joining(", "));
        taskHistoryService.recordHandover(saved, actor,
                "Nội dung bàn giao: " + note
                        + (recipient != null ? "; Người tiếp nhận: " + recipient.getFullName() : "")
                        + attachmentSummary,
                handoverAttachments);
        if (recipient != null) {
            notificationService.send(recipient.getId(),
                    "Bạn được tiếp nhận kết quả công việc",
                    "Công việc '" + saved.getTitle() + "' đã được bàn giao.",
                    NotificationType.TASK_UPDATED, saved.getId(), "Task");
        }
        return toDTO(saved);
    }

    private void validateHandoverForCompletion(Task task, String action) {
        if (task.getDeliverable() == null || task.getDeliverable().isBlank()) {
            throw new BusinessException("Không thể " + action + " khi chưa ghi nhận kết quả bàn giao");
        }
        if (task.getHandoverNote() == null || task.getHandoverNote().isBlank()
                || task.getHandoverAt() == null) {
            throw new BusinessException("Không thể " + action
                    + " khi chưa hoàn tất thông tin bàn giao. Vui lòng ghi nhận nội dung bàn giao trước.");
        }
    }

    private void updateCompletionSla(Task task) {
        if (task.getSlaDeadline() == null) {
            task.setSlaStatus(null);
        } else {
            task.setSlaStatus(task.getCompletedAt().isAfter(task.getSlaDeadline())
                    ? SlaStatus.OVERDUE
                    : SlaStatus.ON_TIME);
        }
    }

    @Transactional(readOnly = true)
    public Set<TaskStatus> getAllowedNextStatuses(Long id, Long userId, Role role) {
        Task task = findById(id);
        taskAccessService.assertCanView(task, userId, role);
        boolean assignedStaff = role == Role.STAFF
                && task.getAssignee() != null
                && task.getAssignee().getId().equals(userId);
        boolean canControlHold = role == Role.DIRECTOR || role == Role.MANAGER || assignedStaff;
        if (task.getStatus() == TaskStatus.ON_HOLD) {
            return canControlHold && task.getStatusBeforeHold() != null
                    ? Set.of(task.getStatusBeforeHold())
                    : Set.of();
        }
        Set<TaskStatus> allowed = workflowService.getAllowedNextStatuses(task.getTaskType(), task.getStatus(),
                Boolean.TRUE.equals(task.getRequiresApproval()));
        if (canControlHold && isHoldableStatus(task.getStatus())) {
            allowed = new HashSet<>(allowed);
            allowed.add(TaskStatus.ON_HOLD);
        }
        if (role == Role.MANAGER && (task.getTaskType() == null || task.getTaskType() == TaskType.NORMAL)) {
            if (task.getStatus() == TaskStatus.TODO) {
                return allowed.stream()
                        .filter(status -> status == TaskStatus.CONFIRMED
                                || status == TaskStatus.CANCELLED || status == TaskStatus.ON_HOLD)
                        .collect(Collectors.toSet());
            }
            if (task.getStatus() == TaskStatus.CONFIRMED) {
                return allowed.stream()
                        .filter(status -> status == TaskStatus.CANCELLED || status == TaskStatus.ON_HOLD)
                        .collect(Collectors.toSet());
            }
            return isHoldableStatus(task.getStatus()) ? Set.of(TaskStatus.ON_HOLD) : Set.of();
        }
        if (role == Role.MANAGER && task.getTaskType() == TaskType.SUPPORT) {
            if (task.getStatus() == TaskStatus.RESOLVED) {
                return Set.of(TaskStatus.CLOSED);
            }
            return isHoldableStatus(task.getStatus()) ? Set.of(TaskStatus.ON_HOLD) : Set.of();
        }
        if (role == Role.REVIEWER && task.getTaskType() == TaskType.SUPPORT) {
            if (task.getStatus() == TaskStatus.IN_PROGRESS) {
                return Set.of(TaskStatus.REVIEW);
            }
            if (task.getStatus() == TaskStatus.REVIEW) {
                return Set.of(TaskStatus.RESOLVED, TaskStatus.IN_PROGRESS);
            }
            return Set.of();
        }
        if (role == Role.STAFF && task.getTaskType() == TaskType.SUPPORT) {
            if (task.getStatus() == TaskStatus.OPEN) {
                return Set.of(TaskStatus.IN_PROGRESS);
            }
            if (task.getStatus() == TaskStatus.IN_PROGRESS) {
                return Set.of(TaskStatus.RESOLVED, TaskStatus.REVIEW, TaskStatus.ON_HOLD);
            }
            if (task.getStatus() == TaskStatus.RETURNED) {
                return Set.of(TaskStatus.IN_PROGRESS, TaskStatus.REVIEW, TaskStatus.ON_HOLD);
            }
            if (task.getStatus() == TaskStatus.REVISION_REQUIRED) {
                return Set.of(TaskStatus.IN_PROGRESS, TaskStatus.ON_HOLD);
            }
            return Set.of();
        }
        return allowed;
    }

    @Transactional(readOnly = true)
    public List<TaskDTO> getReviewQueue(Long userId, Role role) {
        List<TaskStatus> statuses = role == Role.REVIEWER
                ? List.of(TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW)
                : role == Role.DIRECTOR ? List.of(TaskStatus.PENDING_APPROVAL) : List.of();
        return taskRepository.findByStatusIn(statuses)
                .stream()
                .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                .filter(task -> taskAccessService.canView(task, userId, role))
                .filter(task -> role != Role.REVIEWER
                        || task.getAssignedReviewer() != null
                                && task.getAssignedReviewer().getId().equals(userId))
                .map(this::toDTO).toList();
    }

    @Transactional(readOnly = true)
    public List<TaskQueueItemDTO> getWorkQueue(TaskWorkQueue queue, String department,
            Long assigneeId, TaskType taskType, Priority priority, LocalDate dateFrom, LocalDate dateTo,
            Long userId, Role role) {
        if (dateFrom != null && dateTo != null && dateFrom.isAfter(dateTo)) {
            throw new BusinessException("Khoảng thời gian không hợp lệ");
        }

        List<Task> candidates = switch (queue) {
            case REVIEW -> role == Role.REVIEWER
                    ? taskRepository.findByStatusIn(List.of(
                            TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW))
                    : List.of();
            case APPROVAL -> role == Role.DIRECTOR
                    ? taskRepository.findByStatus(TaskStatus.PENDING_APPROVAL)
                    : List.of();
            case PROCESSING -> taskRepository.findByAssigneeIdAndArchivedFalse(userId).stream()
                    .filter(task -> isProcessingQueueStatus(task.getStatus()))
                    .toList();
            case PROCESSED -> getTasksProcessedBy(userId);
            case RETURNED -> {
                List<Task> returnedTasks = new java.util.ArrayList<>(taskRepository.findByStatusIn(
                        List.of(TaskStatus.RETURNED, TaskStatus.REVISION_REQUIRED)));
                returnedTasks.addAll(taskRepository.findByStatus(TaskStatus.TODO));
                yield returnedTasks;
            }
            case OVERDUE -> taskRepository.findOverdueTasks(
                    LocalDateTime.now(), TaskRepository.COMPLETED_STATUSES);
        };

        LocalDateTime now = LocalDateTime.now();
        Map<Long, List<TaskHistory>> historiesByTask = loadQueueHistories(candidates);
        return candidates.stream()
                .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                .filter(task -> taskAccessService.canView(task, userId, role))
                .filter(task -> queue != TaskWorkQueue.REVIEW
                        || role != Role.REVIEWER
                        || task.getAssignedReviewer() != null
                                && task.getAssignedReviewer().getId().equals(userId))
                .filter(task -> queue != TaskWorkQueue.PROCESSING
                        || task.getAssignee() != null && task.getAssignee().getId().equals(userId))
                .filter(task -> queue != TaskWorkQueue.RETURNED
                        || (task.getAssignee() != null && task.getAssignee().getId().equals(userId))
                                && isReturnedQueueItem(task, historiesByTask.getOrDefault(task.getId(), List.of())))
                .filter(task -> queue != TaskWorkQueue.OVERDUE
                        || role == Role.ADMIN || role == Role.DIRECTOR || role == Role.MANAGER
                        || task.getAssignee() != null && task.getAssignee().getId().equals(userId))
                .filter(task -> department == null || department.isBlank()
                        || matchesDepartment(task, department.trim()))
                .filter(task -> assigneeId == null
                        || task.getAssignee() != null && assigneeId.equals(task.getAssignee().getId()))
                .filter(task -> taskType == null || taskType == task.getTaskType())
                .filter(task -> priority == null || priority == task.getPriority())
                .map(task -> toQueueItem(task, queue, historiesByTask.getOrDefault(task.getId(), List.of()),
                        userId, now))
                .filter(item -> isWithinDateRange(
                        item.getQueuedAt(),
                        dateFrom, dateTo))
                .sorted(Comparator.comparing(TaskQueueItemDTO::getWaitingSeconds,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    private List<Task> getTasksProcessedBy(Long userId) {
        List<String> processingActions = List.of("STATUS_CHANGED", "REVIEW_STARTED", "WORKFLOW_UPDATED");
        Set<Long> taskIds = taskHistoryRepository
                .findByActorIdAndActionInOrderByCreatedAtDesc(userId, processingActions).stream()
                .map(history -> history.getTask().getId())
                .collect(Collectors.toSet());
        taskRepository.findByAssigneeIdAndArchivedFalse(userId).stream()
                .filter(task -> workflowService.isCompletedStatus(task.getStatus()))
                .map(Task::getId)
                .forEach(taskIds::add);
        return taskRepository.findByIdInAndArchivedFalse(taskIds);
    }

    private Map<Long, List<TaskHistory>> loadQueueHistories(List<Task> tasks) {
        List<Long> taskIds = tasks.stream().map(Task::getId).toList();
        if (taskIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, List<TaskHistory>> historiesByTask = new HashMap<>();
        taskHistoryRepository.findByTaskIdInOrderByCreatedAtDesc(taskIds)
                .forEach(history -> historiesByTask
                        .computeIfAbsent(history.getTask().getId(), ignored -> new java.util.ArrayList<>())
                        .add(history));
        return historiesByTask;
    }

    private TaskQueueItemDTO toQueueItem(Task task, TaskWorkQueue queue, List<TaskHistory> histories,
            Long userId, LocalDateTime now) {
        TaskQueueItemDTO item = new TaskQueueItemDTO();
        item.setTask(toDTO(task, userId));
        item.setCurrentStep(task.getStatus() != null ? task.getStatus().name() : null);
        item.setNextAction(switch (queue) {
            case REVIEW -> "Kiểm tra";
            case APPROVAL -> "Phê duyệt";
            case PROCESSING -> "Tiếp tục xử lý";
            case PROCESSED -> "Xem lịch sử";
            case RETURNED -> "Xem nội dung trả lại";
            case OVERDUE -> "Xử lý quá hạn";
        });

        TaskHistory submission = histories.stream()
                .filter(history -> isReviewSubmission(history, task.getStatus()))
                .findFirst()
                .orElse(null);
        LocalDateTime queueStartedAt = switch (queue) {
            case REVIEW -> submission != null ? submission.getCreatedAt() : task.getUpdatedAt();
            case APPROVAL -> task.getReviewedAt() != null
                    ? task.getReviewedAt()
                    : findHistoryTime(histories, "PENDING_APPROVAL", task.getUpdatedAt());
            case PROCESSED -> task.getCompletedAt() != null
                    ? task.getCompletedAt()
                    : histories.isEmpty() ? task.getCreatedAt() : histories.get(0).getCreatedAt();
            case OVERDUE -> task.getDueDate() != null ? task.getDueDate() : task.getUpdatedAt();
            case PROCESSING, RETURNED -> findHistoryTime(
                    histories, "-> " + task.getStatus().name(), task.getUpdatedAt());
        };
        item.setQueuedAt(queueStartedAt);
        item.setSentForReviewAt(submission != null ? submission.getCreatedAt() : null);
        if (submission != null) {
            item.setSubmittedByName(submission.getActor() != null
                    ? submission.getActor().getFullName()
                    : task.getAssignee() != null ? task.getAssignee().getFullName() : null);
        } else if (queue == TaskWorkQueue.REVIEW && task.getAssignee() != null) {
            item.setSubmittedByName(task.getAssignee().getFullName());
        }
        item.setWaitingSeconds(queueStartedAt == null
                ? 0L
                : Math.max(0L, Duration.between(queueStartedAt, now).getSeconds()));
        return item;
    }

    private boolean isReviewSubmission(TaskHistory history, TaskStatus currentStatus) {
        String details = history.getDetails();
        if (details == null) {
            return false;
        }
        return details.contains("-> PENDING_REVIEW")
                || details.contains("-> REVIEW")
                || currentStatus == TaskStatus.PENDING_REVIEW && details.contains("PENDING_REVIEW");
    }

    private LocalDateTime findHistoryTime(List<TaskHistory> histories, String status, LocalDateTime fallback) {
        return histories.stream()
                .filter(history -> history.getDetails() != null && history.getDetails().contains(status))
                .map(TaskHistory::getCreatedAt)
                .filter(java.util.Objects::nonNull)
                .findFirst()
                .orElse(fallback);
    }

    private boolean isReturnedQueueItem(Task task, List<TaskHistory> histories) {
        if (task.getStatus() == TaskStatus.RETURNED || task.getStatus() == TaskStatus.REVISION_REQUIRED) {
            return true;
        }
        return task.getStatus() == TaskStatus.TODO
                && histories.stream().filter(history -> "WORKFLOW_UPDATED".equals(history.getAction()))
                        .findFirst()
                        .map(history -> history.getDetails() != null
                                && history.getDetails().endsWith("TODO")
                                && history.getActor() != null
                                && history.getActor().getRole() == Role.REVIEWER)
                        .orElse(false);
    }

    private boolean matchesDepartment(Task task, String department) {
        return task.getDepartment() != null && department.equalsIgnoreCase(task.getDepartment().trim())
                || task.getAssignee() != null && task.getAssignee().getDepartment() != null
                        && department.equalsIgnoreCase(task.getAssignee().getDepartment().trim())
                || task.getSupervisor() != null && task.getSupervisor().getDepartment() != null
                        && department.equalsIgnoreCase(task.getSupervisor().getDepartment().trim());
    }

    private String resolveUserDepartment(Long userId) {
        return userRepository.findById(userId)
                .map(User::getDepartment)
                .map(this::normalizeDepartment)
                .orElse(null);
    }

    private String resolveTaskDepartment(Task task) {
        if (normalizeDepartment(task.getDepartment()) != null) {
            return normalizeDepartment(task.getDepartment());
        }
        if (task.getAssignee() != null && normalizeDepartment(task.getAssignee().getDepartment()) != null) {
            return normalizeDepartment(task.getAssignee().getDepartment());
        }
        return task.getSupervisor() != null ? normalizeDepartment(task.getSupervisor().getDepartment()) : null;
    }

    private String normalizeDepartment(String department) {
        return department == null || department.isBlank() ? null : department.trim();
    }

    private String normalizeOptionalText(String value, int maxLength) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String normalized = value.trim();
        return normalized.length() > maxLength ? normalized.substring(0, maxLength) : normalized;
    }

    private boolean isWithinDateRange(LocalDateTime date, LocalDate dateFrom, LocalDate dateTo) {
        if (date == null) {
            return dateFrom == null && dateTo == null;
        }
        return (dateFrom == null || !date.toLocalDate().isBefore(dateFrom))
                && (dateTo == null || !date.toLocalDate().isAfter(dateTo));
    }

    private boolean isProcessingQueueStatus(TaskStatus status) {
        return status != null && Set.of(
                TaskStatus.TODO, TaskStatus.CONFIRMED, TaskStatus.DOING, TaskStatus.OPEN,
                TaskStatus.IN_PROGRESS, TaskStatus.SCHEDULED, TaskStatus.POSTPONED,
                TaskStatus.URGENT, TaskStatus.ESCALATED, TaskStatus.ON_HOLD).contains(status);
    }

    @Transactional
    public TaskDTO startReview(Long id, Long reviewerId, Role role) {
        if (role != Role.REVIEWER) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Kiểm tra viên được bắt đầu kiểm duyệt");
        }
        Task task = findById(id);
        assertNotArchived(task);
        taskAccessService.assertCanReview(task, reviewerId, role);
        if (task.getTaskType() == TaskType.SUPPORT || task.getStatus() != TaskStatus.PENDING_REVIEW) {
            throw new BusinessException("Chỉ công việc đang chờ kiểm duyệt mới có thể bắt đầu kiểm tra");
        }
        workflowService.validateTransition(task.getTaskType(), task.getStatus(), TaskStatus.IN_REVIEW,
                Boolean.TRUE.equals(task.getRequiresApproval()));
        task.setStatus(TaskStatus.IN_REVIEW);
        Task saved = taskRepository.save(task);
        User reviewer = userRepository.findById(reviewerId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy kiểm tra viên"));
        recordWorkflowHistory(saved, reviewer, "REVIEW_STARTED", TaskStatus.PENDING_REVIEW,
                TaskStatus.IN_REVIEW, TaskStatus.PENDING_REVIEW.name(), TaskStatus.IN_REVIEW.name(),
                "Bắt đầu kiểm duyệt công việc");
        if (saved.getAssignee() != null) {
            notificationService.send(saved.getAssignee().getId(),
                    "Công việc đang được kiểm duyệt",
                    "Kiểm tra viên đã bắt đầu kiểm tra công việc '" + saved.getTitle() + "'.",
                    NotificationType.TASK_UPDATED, saved.getId(), "Task");
        }
        return toDTO(saved);
    }

    /** Ban Giám Đốc xử lý các công việc đang ở bước PENDING_APPROVAL. */
    @Transactional
    public TaskDTO approve(Long id, Long approverId, String note, Role role) {
        if (role != Role.DIRECTOR) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Ban Giám Đốc được phê duyệt hoàn thành công việc");
        }
        Task task = findById(id);
        taskAccessService.assertCanReview(task, approverId, role);
        validateApprovalPending(task);
        TaskStatus previousStatus = task.getStatus();
        validateRequiredSubtasksCompleted(task);
        User approver = userRepository.findById(approverId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người phê duyệt"));
        workflowService.validateTransition(task.getTaskType(), task.getStatus(), TaskStatus.DONE,
                Boolean.TRUE.equals(task.getRequiresApproval()));
        validateHandoverForCompletion(task, "kết thúc công việc");
        task.setStatus(TaskStatus.DONE);
        task.setApprovedBy(approver);
        task.setApprovedAt(LocalDateTime.now());
        task.setApprovalNote(note);
        task.setCompletedAt(LocalDateTime.now());
        task.setProgress(100);
        updateCompletionSla(task);
        // Thông báo assignee được phê duyệt
        if (task.getAssignee() != null) {
            notificationService.send(task.getAssignee().getId(),
                    "Công việc được phê duyệt",
                    "Ban Giám Đốc đã phê duyệt công việc '" + task.getTitle() + "'",
                    NotificationType.APPROVAL_NEEDED, task.getId(), "Task");
        }
        return saveTaskAndRecordHistory(task, previousStatus, approver, "APPROVED", note);
    }

    /**
     * Kiểm tra viên phê duyệt kết quả kiểm thử (QC Testing Step).
     * Với công việc dự án, review phải được bắt đầu trước khi xác nhận kết quả.
     * Sau khi xác nhận kiểm thử, công việc dự án hoàn thành.
     */
    @Transactional
    public TaskDTO reviewApprove(Long id, Long reviewerId, String note, Role role) {
        if (role != Role.REVIEWER) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Kiểm tra viên được xác nhận kết quả kiểm thử");
        }
        Task task = findById(id);
        TaskStatus previousStatus = task.getStatus();
        if (task.getStatus() != TaskStatus.IN_REVIEW && task.getStatus() != TaskStatus.REVIEW) {
            throw new BusinessException("Chỉ công việc đang được kiểm duyệt mới có thể xác nhận kết quả");
        }
        taskAccessService.assertCanReview(task, reviewerId, role);
        User reviewer = userRepository.findById(reviewerId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy kiểm tra viên"));
        validateRequiredSubtasksCompleted(task);

        if (task.getTaskType() == TaskType.SUPPORT) {
            TaskStatus nextStatus = TaskStatus.RESOLVED;
            workflowService.validateTransition(task.getTaskType(), task.getStatus(), nextStatus, false);
            validateHandoverForCompletion(task, "xác nhận kiểm thử");
            task.setStatus(nextStatus);
            task.setReviewedBy(reviewer);
            task.setReviewedAt(LocalDateTime.now());
            task.setReviewNote(note);
            task.setCompletedAt(LocalDateTime.now());
            task.setProgress(100);
            updateCompletionSla(task);

            if (task.getCreator() != null) {
                notificationService.send(task.getCreator().getId(),
                        "Ticket sự cố đã được giải quyết",
                        "Ticket '" + task.getTitle()
                                + "' đã được kiểm thử và giải quyết xong. Bạn có thể đánh giá chất lượng hỗ trợ.",
                        NotificationType.TASK_COMPLETED, task.getId(), "Task");
            }
            if (task.getAssignee() != null
                    && (task.getCreator() == null || !task.getAssignee().getId().equals(task.getCreator().getId()))) {
                notificationService.send(task.getAssignee().getId(),
                        "Ticket sự cố đã qua kiểm thử thành công",
                        "Kiểm tra viên đã xác nhận xử lý thành công ticket '" + task.getTitle() + "'.",
                        NotificationType.TASK_COMPLETED, task.getId(), "Task");
            }
            return saveTaskAndRecordHistory(task, previousStatus, reviewer, "REVIEW_APPROVED", note);
        }

        boolean requiresDirectorApproval = Boolean.TRUE.equals(task.getRequiresApproval());
        TaskStatus nextStatus = requiresDirectorApproval ? TaskStatus.PENDING_APPROVAL : TaskStatus.DONE;
        workflowService.validateTransition(task.getTaskType(), task.getStatus(), nextStatus,
                Boolean.TRUE.equals(task.getRequiresApproval()));
        validateHandoverForCompletion(task, "xác nhận kiểm thử");
        task.setStatus(nextStatus);
        task.setReviewedBy(reviewer);
        task.setReviewedAt(LocalDateTime.now());
        task.setReviewNote(note);
        if (requiresDirectorApproval) {
            task.setCompletedAt(null);
            task.setProgress(100);
            userRepository.findByRoleAndIsActiveTrue(Role.DIRECTOR).forEach(director -> notificationService.send(
                    director.getId(),
                    "Công việc cần Ban Giám Đốc phê duyệt",
                    "Công việc '" + task.getTitle() + "' đã qua kiểm tra và đang chờ phê duyệt.",
                    NotificationType.APPROVAL_NEEDED, task.getId(), "Task"));
        } else {
            task.setCompletedAt(LocalDateTime.now());
            task.setProgress(100);
            updateCompletionSla(task);
        }
        if (!requiresDirectorApproval && task.getAssignee() != null) {
            notificationService.send(task.getAssignee().getId(),
                    "Công việc đã hoàn thành",
                    "Kiểm tra viên đã chấp nhận (PASS) công việc '" + task.getTitle() + "'.",
                    NotificationType.TASK_COMPLETED, task.getId(), "Task");
        }
        return saveTaskAndRecordHistory(task, previousStatus, reviewer, "REVIEW_APPROVED", note);
    }

    @Transactional
    public TaskDTO reject(Long id, Long reviewerId, String note, Role role) {
        Task task = findById(id);
        TaskStatus previousStatus = task.getStatus();
        taskAccessService.assertCanReview(task, reviewerId, role);
        String reason = requireActionReason(note);
        User reviewer = userRepository.findById(reviewerId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người phê duyệt"));
        if (role == Role.REVIEWER) {
            if (task.getStatus() != TaskStatus.IN_REVIEW && task.getStatus() != TaskStatus.REVIEW) {
                throw new BusinessException("Kiểm tra viên chỉ có thể yêu cầu chỉnh sửa công việc đang kiểm thử");
            }
            if (task.getTaskType() == TaskType.SUPPORT) {
                TaskStatus nextStatus = TaskStatus.REVISION_REQUIRED;
                workflowService.validateTransition(task.getTaskType(), task.getStatus(), nextStatus, false);
                task.setStatus(nextStatus);
                task.setReviewedBy(reviewer);
                task.setReviewedAt(LocalDateTime.now());
                task.setReviewNote(reason);
                if (task.getProgress() != null && task.getProgress() == 100) {
                    task.setProgress(50);
                }
                task.setCompletedAt(null);
                if (task.getAssignee() != null) {
                    notificationService.send(task.getAssignee().getId(),
                            "Ticket sự cố cần chỉnh sửa",
                            "Kiểm tra viên yêu cầu chỉnh sửa ticket '" + task.getTitle() + "': " + reason,
                            NotificationType.TASK_UPDATED, task.getId(), "Task");
                }
                return saveTaskAndRecordHistory(task, previousStatus, reviewer, "REVISION_REQUESTED", reason);
            }
            TaskStatus revisionStatus = task.getStatus() == TaskStatus.IN_REVIEW
                    ? TaskStatus.REVISION_REQUIRED
                    : TaskStatus.TODO;
            workflowService.validateTransition(task.getTaskType(), task.getStatus(), revisionStatus,
                    Boolean.TRUE.equals(task.getRequiresApproval()));
            task.setStatus(revisionStatus);
            task.setReviewedBy(reviewer);
            task.setReviewedAt(LocalDateTime.now());
            task.setReviewNote(reason);
            task.setCompletedAt(null);
            task.setProgress(0);
            if (task.getAssignee() != null) {
                notificationService.send(task.getAssignee().getId(),
                        "Công việc cần chỉnh sửa",
                        "Kiểm tra viên yêu cầu chỉnh sửa công việc '" + task.getTitle() + "': "
                                + reason,
                        NotificationType.TASK_UPDATED, task.getId(), "Task");
            }
        } else if (role == Role.DIRECTOR) {
            validateApprovalPending(task);
            workflowService.validateTransition(task.getTaskType(), task.getStatus(), TaskStatus.REJECTED,
                    Boolean.TRUE.equals(task.getRequiresApproval()));
            task.setStatus(TaskStatus.REJECTED);
            task.setApprovedBy(reviewer);
            task.setApprovedAt(LocalDateTime.now());
            task.setApprovalNote(reason);
            task.setCompletedAt(null);
            task.setActualEndedAt(null);
            if (task.getAssignee() != null) {
                notificationService.send(task.getAssignee().getId(),
                        "Công việc đã bị từ chối",
                        "Ban Giám Đốc đã từ chối công việc '" + task.getTitle() + "'. Công việc này kết thúc làm việc.",
                        NotificationType.TASK_UPDATED, task.getId(), "Task");
            }
        } else {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Kiểm tra viên hoặc Ban Giám Đốc được từ chối công việc");
        }
        return saveTaskAndRecordHistory(task, previousStatus, reviewer,
                role == Role.REVIEWER ? "REVISION_REQUESTED" : "REJECTED", reason);
    }

    @Transactional
    public TaskDTO returnForExecution(Long id, Long reviewerId, String note, Role role) {
        if (role != Role.REVIEWER) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Kiểm tra viên được trả công việc về thực hiện lại");
        }
        Task task = findById(id);
        TaskStatus previousStatus = task.getStatus();
        if (task.getStatus() != TaskStatus.IN_REVIEW && task.getStatus() != TaskStatus.REVIEW) {
            throw new BusinessException("Chỉ công việc đang được kiểm duyệt mới có thể trả về thực hiện lại");
        }
        taskAccessService.assertCanReview(task, reviewerId, role);
        String reason = requireActionReason(note);
        User reviewer = userRepository.findById(reviewerId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy kiểm tra viên"));
        workflowService.validateTransition(task.getTaskType(), task.getStatus(), TaskStatus.IN_PROGRESS,
                Boolean.TRUE.equals(task.getRequiresApproval()));
        task.setStatus(TaskStatus.IN_PROGRESS);
        task.setReviewedBy(reviewer);
        task.setReviewedAt(LocalDateTime.now());
        task.setReviewNote(reason);
        task.setCompletedAt(null);
        task.setActualEndedAt(null);
        if (task.getProgress() == null || task.getProgress() == 100) {
            task.setProgress(50);
        }
        if (task.getAssignee() != null) {
            notificationService.send(task.getAssignee().getId(),
                    "Công việc cần tiếp tục thực hiện",
                    "Kiểm tra viên yêu cầu tiếp tục xử lý công việc '" + task.getTitle() + "': " + reason,
                    NotificationType.TASK_UPDATED, task.getId(), "Task");
        }
        return saveTaskAndRecordHistory(task, previousStatus, reviewer, "RETURNED_FOR_EXECUTION", reason);
    }

    /**
     * Ban Giám Đốc trả công việc đang chờ phê duyệt về trạng thái IN_PROGRESS.
     */
    @Transactional
    public TaskDTO returnTask(Long id, Long directorId, String note, Role role) {
        if (role != Role.DIRECTOR) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Ban Giám Đốc được trả lại công việc");
        }
        Task task = findById(id);
        TaskStatus previousStatus = task.getStatus();
        taskAccessService.assertCanReview(task, directorId, role);
        String reason = requireActionReason(note);
        validateApprovalPending(task);
        User director = userRepository.findById(directorId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người phê duyệt"));
        workflowService.validateTransition(task.getTaskType(), task.getStatus(), TaskStatus.IN_PROGRESS,
                Boolean.TRUE.equals(task.getRequiresApproval()));
        task.setStatus(TaskStatus.IN_PROGRESS);
        task.setApprovedBy(director);
        task.setApprovedAt(null);
        task.setApprovalNote(reason);
        task.setCompletedAt(null);
        task.setActualEndedAt(null);
        if (task.getActualStartedAt() == null) {
            task.setActualStartedAt(LocalDateTime.now());
        }
        if (task.getProgress() == null || task.getProgress() == 100) {
            task.setProgress(50);
        }

        if (task.getAssignee() != null) {
            notificationService.send(task.getAssignee().getId(),
                    "Công việc cần tiếp tục thực hiện",
                    "Ban Giám Đốc yêu cầu tiếp tục xử lý công việc '" + task.getTitle() + "': " + reason,
                    NotificationType.APPROVAL_NEEDED, task.getId(), "Task");
        }
        return saveTaskAndRecordHistory(task, previousStatus, director, "RETURNED_BY_DIRECTOR", reason);
    }

    private void validateApprovalPending(Task task) {
        if (!Boolean.TRUE.equals(task.getRequiresApproval())) {
            throw new BusinessException("Công việc này không yêu cầu phê duyệt");
        }
        if (task.getStatus() != TaskStatus.PENDING_APPROVAL) {
            throw new BusinessException("Chỉ công việc đang chờ phê duyệt mới có thể được duyệt hoặc từ chối");
        }
    }

    private String requireActionReason(String reason) {
        if (reason == null || reason.isBlank()) {
            throw new BusinessException("Vui lòng nhập lý do hoặc nội dung cần thực hiện");
        }
        return reason.trim();
    }

    private TaskDTO saveTaskAndRecordHistory(Task task, TaskStatus previousStatus, User actor,
            String action, String details) {
        assertNotArchived(task);
        if (workflowService.isCompletedStatus(task.getStatus()) && task.getActualEndedAt() == null) {
            task.setActualEndedAt(LocalDateTime.now());
        }
        if (workflowService.isCompletedStatus(task.getStatus()) && task.getActualStartedAt() != null
                && task.getActualHours() == null) {
            long minutes = java.time.Duration.between(task.getActualStartedAt(), task.getActualEndedAt()).toMinutes();
            task.setActualHours(BigDecimal.valueOf(minutes).divide(BigDecimal.valueOf(60), 2,
                    java.math.RoundingMode.HALF_UP));
        }
        Task saved = taskRepository.save(task);
        recordWorkflowHistory(saved, actor, action, previousStatus, saved.getStatus(),
                previousStatus.name(), saved.getStatus().name(), details);
        return toDTO(saved);
    }

    @Transactional
    public TaskDTO assign(Long id, Long assigneeId, Long userId, Role role) {
        return assign(id, assigneeId, null, userId, role);
    }

    @Transactional
    public TaskDTO assign(Long id, Long assigneeId, String reason, Long userId, Role role) {
        Task task = findByIdForUpdate(id);
        assertNotArchived(task);
        taskAccessService.assertCanAssign(task, assigneeId, userId, role);
        User assignee = userRepository.findById(assigneeId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy user"));
        if (role == Role.MANAGER) {
            if (!userId.equals(assigneeId)) {
                assertActiveStaffAssignee(assignee);
                assertSameDepartment(assignee, resolveUserDepartment(userId));
            }
        } else if (role == Role.DIRECTOR) {
            assertActiveManagerOrStaffAssignee(assignee);
        } else {
            assertActiveStaffAssignee(assignee);
        }
        Long previousAssigneeId = task.getAssignee() != null ? task.getAssignee().getId() : null;
        String previousAssigneeName = task.getAssignee() != null ? task.getAssignee().getFullName() : null;
        if (java.util.Objects.equals(previousAssigneeId, assigneeId)
                && (task.getAssignmentResponseStatus() == TaskAssignmentStatus.PENDING
                        || task.getAssignmentResponseStatus() == TaskAssignmentStatus.ACCEPTED)) {
            return toDTO(task);
        }
        if (!java.util.Objects.equals(previousAssigneeId, assigneeId)
                && (reason == null || reason.isBlank())) {
            throw new BusinessException("Vui lòng nhập lý do khi điều chỉnh người phụ trách");
        }
        task.setAssignee(assignee);
        if (task.getDepartment() == null) {
            task.setDepartment(normalizeDepartment(assignee.getDepartment()));
        }
        if (role == Role.MANAGER && task.getSupervisor() == null) {
            task.setSupervisor(userRepository.findById(userId).orElse(null));
        }
        if (role == Role.DIRECTOR && assignee.getRole() == Role.MANAGER) {
            task.setSupervisor(assignee);
        }
        if (!java.util.Objects.equals(previousAssigneeId, assigneeId)
                || task.getAssignmentResponseStatus() == TaskAssignmentStatus.DECLINED) {
            task.setAssignmentResponseStatus(TaskAssignmentStatus.PENDING);
            task.setAssignmentResponseAt(null);
            task.setAssignmentDeclineReason(null);
            task.setAssignmentDeclineCategory(null);
        }
        recordHistory(task, userRepository.findById(userId).orElse(null), "ASSIGNED",
                "Phân công: " + auditValue(previousAssigneeName) + " -> " + assignee.getFullName()
                        + (reason == null ? "" : "; Lý do: " + reason.trim()));
        Task saved = taskRepository.save(task);

        notificationService.send(
                assigneeId, "Bạn được giao công việc",
                "Công việc: " + task.getTitle(),
                NotificationType.TASK_ASSIGNED, task.getId(), "Task");

        return toDTO(saved);
    }

    @Transactional
    public TaskDTO respondToAssignment(Long id, boolean accepted, String reason,
            TaskAssignmentDeclineReason declineCategory, Long userId, Role role) {
        Task task = findByIdForUpdate(id);
        assertNotArchived(task);
        if ((role != Role.MANAGER && role != Role.STAFF)
                || task.getAssignee() == null || !task.getAssignee().getId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ người phụ trách hiện tại mới được xác nhận tiếp nhận công việc");
        }
        if (task.getAssignmentResponseStatus() != TaskAssignmentStatus.PENDING) {
            throw new BusinessException("Công việc không còn chờ xác nhận tiếp nhận");
        }
        if (TaskRepository.COMPLETED_STATUSES.contains(task.getStatus())) {
            throw new BusinessException("Không thể phản hồi tiếp nhận công việc đã kết thúc");
        }
        String declineReason = reason == null ? "" : reason.trim();
        if (!accepted && declineCategory == null) {
            throw new BusinessException("Vui lòng chọn nhóm lý do từ chối tiếp nhận");
        }
        if (!accepted && declineReason.isEmpty()) {
            throw new BusinessException("Vui lòng nhập nội dung giải thích khi từ chối tiếp nhận");
        }

        task.setAssignmentResponseStatus(
                accepted ? TaskAssignmentStatus.ACCEPTED : TaskAssignmentStatus.DECLINED);
        task.setAssignmentResponseAt(LocalDateTime.now());
        task.setAssignmentDeclineReason(accepted ? null : declineReason);
        task.setAssignmentDeclineCategory(accepted ? null : declineCategory);
        TaskStatus statusBeforeResponse = task.getStatus();
        if (accepted) {
            if (task.getTaskType() == TaskType.NORMAL && task.getStatus() == TaskStatus.TODO) {
                workflowService.validateTransition(task.getTaskType(), task.getStatus(),
                        TaskStatus.CONFIRMED, Boolean.TRUE.equals(task.getRequiresApproval()));
                task.setStatus(TaskStatus.CONFIRMED);
            } else if (task.getTaskType() == TaskType.SUPPORT && task.getStatus() == TaskStatus.OPEN) {
                workflowService.validateTransition(task.getTaskType(), task.getStatus(),
                        TaskStatus.IN_PROGRESS, false);
                task.setStatus(TaskStatus.IN_PROGRESS);
            }
        }
        User actor = userRepository.findById(userId).orElse(null);
        recordHistory(task, actor, accepted ? "ASSIGNMENT_ACCEPTED" : "ASSIGNMENT_DECLINED",
                accepted ? "Đã xác nhận tiếp nhận công việc"
                        : "Từ chối tiếp nhận công việc [" + declineCategory.getLabel() + "]: " + declineReason);
        Task saved = taskRepository.save(task);
        if (accepted && statusBeforeResponse != saved.getStatus()) {
            recordWorkflowHistory(saved, actor, "ASSIGNMENT_ACCEPTED",
                    statusBeforeResponse, saved.getStatus(),
                    statusBeforeResponse.name(), saved.getStatus().name(),
                    "Người phụ trách đã xác nhận tiếp nhận công việc");
        }
        if (!accepted) {
            java.util.stream.Stream.of(task.getCreator(), task.getSupervisor())
                    .filter(java.util.Objects::nonNull)
                    .map(User::getId)
                    .filter(recipientId -> !recipientId.equals(userId))
                    .distinct()
                    .forEach(recipientId -> notificationService.send(
                            recipientId, "Công việc cần điều phối lại",
                            "Công việc '" + task.getTitle() + "' bị từ chối tiếp nhận ("
                                    + declineCategory.getLabel() + "): " + declineReason,
                            NotificationType.TASK_UPDATED, task.getId(), "Task"));
        }
        return toDTO(saved);
    }

    @Transactional
    public TaskDTO respondToReviewerAssignment(Long id, boolean accepted, String reason,
            TaskAssignmentDeclineReason declineCategory, Long reviewerId, Role role) {
        Task task = findByIdForUpdate(id);
        assertNotArchived(task);
        if (role != Role.REVIEWER || task.getAssignedReviewer() == null
                || !task.getAssignedReviewer().getId().equals(reviewerId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ kiểm tra viên đang được giao mới được phản hồi nhiệm vụ kiểm duyệt");
        }
        if (task.getReviewerAssignmentResponseStatus() != TaskAssignmentStatus.PENDING) {
            throw new BusinessException("Nhiệm vụ kiểm duyệt không còn chờ xác nhận");
        }
        if (TaskRepository.COMPLETED_STATUSES.contains(task.getStatus())) {
            throw new BusinessException("Không thể phản hồi nhiệm vụ kiểm duyệt của công việc đã kết thúc");
        }
        String declineReason = reason == null ? "" : reason.trim();
        if (!accepted && declineCategory == null) {
            throw new BusinessException("Vui lòng chọn nhóm lý do từ chối kiểm duyệt");
        }
        if (!accepted && declineReason.isEmpty()) {
            throw new BusinessException("Vui lòng nhập nội dung giải thích khi từ chối kiểm duyệt");
        }

        task.setReviewerAssignmentResponseStatus(
                accepted ? TaskAssignmentStatus.ACCEPTED : TaskAssignmentStatus.DECLINED);
        task.setReviewerAssignmentResponseAt(LocalDateTime.now());
        task.setReviewerAssignmentDeclineReason(accepted ? null : declineReason);
        task.setReviewerAssignmentDeclineCategory(accepted ? null : declineCategory);
        User actor = userRepository.findById(reviewerId).orElse(null);
        recordHistory(task, actor,
                accepted ? "REVIEWER_ASSIGNMENT_ACCEPTED" : "REVIEWER_ASSIGNMENT_DECLINED",
                accepted ? "Kiểm tra viên xác nhận tiếp nhận nhiệm vụ kiểm duyệt"
                        : "Từ chối nhiệm vụ kiểm duyệt [" + declineCategory.getLabel() + "]: " + declineReason);
        Task saved = taskRepository.save(task);

        java.util.stream.Stream.of(task.getCreator(), task.getSupervisor(), task.getAssignee())
                .filter(java.util.Objects::nonNull)
                .map(User::getId)
                .filter(recipientId -> !recipientId.equals(reviewerId))
                .distinct()
                .forEach(recipientId -> notificationService.send(
                        recipientId,
                        accepted ? "Reviewer đã tiếp nhận kiểm duyệt" : "Cần điều phối Reviewer",
                        "Công việc '" + task.getTitle() + "'"
                                + (accepted
                                        ? " đã được Reviewer xác nhận tiếp nhận."
                                        : " bị từ chối kiểm duyệt ("
                                                + declineCategory.getLabel() + "): " + declineReason),
                        NotificationType.TASK_UPDATED, task.getId(), "Task"));
        return toDTO(saved);
    }

    @Transactional
    public TaskDTO assignReviewer(Long id, Long reviewerId, Long userId, Role role) {
        Task task = findByIdForUpdate(id);
        assertNotArchived(task);
        taskAccessService.assertCanAssignReviewer(task, userId, role);
        User reviewer = userRepository.findById(reviewerId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy kiểm tra viên"));
        if (reviewer.getRole() != Role.REVIEWER || !Boolean.TRUE.equals(reviewer.getIsActive())) {
            throw new BusinessException("Chỉ được giao cho Kiểm tra viên đang hoạt động");
        }
        String previousReviewerName = task.getAssignedReviewer() != null
                ? task.getAssignedReviewer().getFullName() : null;
        Long previousReviewerId = task.getAssignedReviewer() != null
                ? task.getAssignedReviewer().getId() : null;
        boolean reviewerChanged = !java.util.Objects.equals(previousReviewerId, reviewerId);
        if (!reviewerChanged
                && (task.getReviewerAssignmentResponseStatus() == TaskAssignmentStatus.PENDING
                        || task.getReviewerAssignmentResponseStatus() == TaskAssignmentStatus.ACCEPTED)) {
            return toDTO(task);
        }
        if (reviewerChanged || task.getReviewerAssignmentResponseStatus() == null
                || task.getReviewerAssignmentResponseStatus() == TaskAssignmentStatus.DECLINED) {
            task.setReviewerAssignmentResponseStatus(TaskAssignmentStatus.PENDING);
            task.setReviewerAssignmentResponseAt(null);
            task.setReviewerAssignmentDeclineReason(null);
            task.setReviewerAssignmentDeclineCategory(null);
        }
        task.setAssignedReviewer(reviewer);
        recordHistory(task, userRepository.findById(userId).orElse(null), "REVIEWER_ASSIGNED",
                "Phân công kiểm duyệt: " + auditValue(previousReviewerName) + " -> " + reviewer.getFullName());
        notificationService.send(
                reviewer.getId(),
                "Bạn được giao kiểm thử công việc",
                "Công việc: " + task.getTitle(),
                NotificationType.TASK_ASSIGNED, task.getId(), "Task");
        return toDTO(taskRepository.save(task));
    }

    private User resolveReviewer(Long reviewerId) {
        if (reviewerId != null) {
            User reviewer = userRepository.findById(reviewerId)
                    .orElseThrow(() -> new BusinessException("Không tìm thấy kiểm tra viên"));
            if (reviewer.getRole() != Role.REVIEWER
                    || !Boolean.TRUE.equals(reviewer.getIsActive())
                    || Boolean.TRUE.equals(reviewer.getDeleted())) {
                throw new BusinessException("Chỉ được giao cho Kiểm tra viên đang hoạt động");
            }
            return reviewer;
        }
        List<User> activeReviewers = userRepository.findByRoleAndIsActiveTrue(Role.REVIEWER).stream()
                .filter(reviewer -> !Boolean.TRUE.equals(reviewer.getDeleted()))
                .toList();
        return activeReviewers.size() == 1 ? activeReviewers.get(0) : null;
    }

    private void assertActiveStaffAssignee(User assignee) {
        if (assignee.getRole() != Role.STAFF
                || !Boolean.TRUE.equals(assignee.getIsActive())
                || Boolean.TRUE.equals(assignee.getDeleted())) {
            throw new BusinessException("Chỉ được phân công cho Nhân viên đang hoạt động");
        }
    }

    private void assertActiveManagerOrStaffAssignee(User assignee) {
        if ((assignee.getRole() != Role.MANAGER && assignee.getRole() != Role.STAFF)
                || !Boolean.TRUE.equals(assignee.getIsActive())
                || Boolean.TRUE.equals(assignee.getDeleted())) {
            throw new BusinessException("Chỉ được phân công cho Trưởng bộ phận hoặc Nhân viên đang hoạt động");
        }
    }

    private void assertSameDepartment(User assignee, String department) {
        String assigneeDepartment = normalizeDepartment(assignee.getDepartment());
        if (department == null || assigneeDepartment == null
                || !department.equalsIgnoreCase(assigneeDepartment)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ được phân công công việc cho nhân sự trong bộ phận của mình");
        }
    }

    @Transactional
    public void archive(Long id, Long userId, Role role) {
        if (role != Role.DIRECTOR) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Ban Giám Đốc được lưu trữ công việc");
        }
        Task task = findById(id);
        assertNotArchived(task);
        task.setArchived(true);
        taskRepository.save(task);
        recordHistory(task, userRepository.findById(userId).orElse(null), "ARCHIVED",
                "Lưu trữ công việc");
    }

    @Transactional
    public void deletePermanently(Long id, Role role) {
        if (role != Role.DIRECTOR) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Ban Giám Đốc được xóa công việc");
        }

        Task task = findById(id);

        taskRepository.detachChildren(id);
        taskRepository.deleteDependencyLinks(id);
        commentRepository.detachReplies(id);
        commentRepository.deleteByTaskId(id);

        List<Attachment> attachments = attachmentRepository.findByTaskId(id);
        attachments.forEach(attachment -> fileStorageService.delete(attachment.getFileUrl()));
        attachmentRepository.deleteAll(attachments);

        taskHistoryRepository.deleteAll(taskHistoryRepository.findByTaskIdOrderByCreatedAtDesc(id));
        deadlineExtensionRepository.deleteAll(deadlineExtensionRepository.findByTaskIdOrderByCreatedAtDesc(id));
        ticketRatingRepository.deleteByTaskId(id);

        task.getDependencies().clear();
        task.getCollaborators().clear();
        task.getWatchers().clear();
        taskRepository.delete(task);
        taskRepository.flush();
    }

    @Transactional
    public TaskDTO duplicate(Long id, Long userId, Role role) {
        return duplicate(id, new TaskDuplicateRequest(), userId, role);
    }

    @Transactional
    public TaskDTO duplicate(Long id, TaskDuplicateRequest request, Long userId, Role role) {
        Task source = findById(id);
        taskAccessService.assertCanView(source, userId, role);
        if (role != Role.DIRECTOR && role != Role.MANAGER) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Manager hoặc Ban Giám Đốc được sao chép công việc");
        }
        taskAccessService.assertCanEditTask(source, userId, role);
        assertNotArchived(source);
        User creator = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người sao chép"));
        TaskDuplicateRequest options = request != null ? request : new TaskDuplicateRequest();
        boolean copyGeneralInfo = Boolean.TRUE.equals(options.getCopyGeneralInfo());
        boolean copyClassification = Boolean.TRUE.equals(options.getCopyClassification());
        boolean copyChecklists = Boolean.TRUE.equals(options.getCopyChecklists());
        TaskType copiedType = copyClassification && source.getTaskType() != null
                ? source.getTaskType() : TaskType.NORMAL;
        Task copy = Task.builder()
                .code("TASK-" + java.util.UUID.randomUUID().toString().substring(0, 12))
                .title(copyGeneralInfo
                        ? (source.getTitle() + " (bản sao)").substring(
                                0, Math.min(200, (source.getTitle() + " (bản sao)").length()))
                        : "Công việc mới")
                .description(copyGeneralInfo
                        ? copyChecklists
                                ? source.getDescription()
                                : removeChecklistSection(source.getDescription(), "CHECKLIST THỰC HIỆN:")
                        : null)
                .taskType(copiedType)
                .requiresApproval(copyClassification && Boolean.TRUE.equals(source.getRequiresApproval()))
                .priority(copyClassification ? source.getPriority() : Priority.MEDIUM)
                .creator(creator)
                .category(copyClassification ? source.getCategory() : null)
                .department(Boolean.TRUE.equals(options.getCopyDepartment()) ? source.getDepartment() : null)
                .sourceType(Boolean.TRUE.equals(options.getCopyReferences()) ? source.getSourceType() : null)
                .referenceCode(Boolean.TRUE.equals(options.getCopyReferences()) ? source.getReferenceCode() : null)
                .relatedUnit(Boolean.TRUE.equals(options.getCopyReferences()) ? source.getRelatedUnit() : null)
                .supervisor(role == Role.MANAGER ? creator : null)
                .estimatedHours(copyGeneralInfo ? source.getEstimatedHours() : null)
                .deliverable(copyChecklists
                        ? source.getDeliverable()
                        : removeChecklistSection(source.getDeliverable(), "CHECKLIST NGHIỆM THU:"))
                .status(workflowService.getDefaultInitialStatus(copiedType))
                .progress(0)
                .build();
        taskSlaService.initialize(copy);
        Task saved = taskRepository.save(copy);
        if (Boolean.TRUE.equals(options.getCopyInputAttachments())) {
            attachmentRepository.findByTaskId(id).stream()
                    .filter(attachment -> attachment.getAttachmentType() == com.qnu.workmanagement.model.enums.AttachmentType.INPUT)
                    .forEach(attachment -> {
                        String copiedUrl = fileStorageService.copy(attachment.getFileUrl(), "tasks/" + saved.getId());
                        attachmentRepository.save(Attachment.builder()
                                .fileName(attachment.getFileName())
                                .fileUrl(copiedUrl)
                                .fileSize(attachment.getFileSize())
                                .mimeType(attachment.getMimeType())
                                .note(attachment.getNote())
                                .attachmentType(attachment.getAttachmentType())
                                .task(saved)
                                .uploadedBy(creator)
                                .build());
                    });
        }
        recordHistory(saved, creator, "DUPLICATED", "Sao chép từ " + source.getCode());
        return toDTO(saved);
    }

    private String removeChecklistSection(String text, String heading) {
        if (text == null) {
            return null;
        }
        int checklistStart = text.indexOf(heading);
        if (checklistStart < 0) {
            return text;
        }
        String retainedText = text.substring(0, checklistStart).trim();
        return retainedText.isEmpty() ? null : retainedText;
    }

    @Transactional
    public DeadlineExtensionDTO requestDeadlineExtension(Long id, DeadlineExtensionRequest request,
            Long userId, Role role) {
        Task task = findById(id);
        assertNotArchived(task);
        taskAccessService.assertCanView(task, userId, role);
        boolean assignedToRequester = task.getAssignee() != null
                && task.getAssignee().getId().equals(userId);
        boolean authorizedManager = role == Role.MANAGER && taskAccessService.canEditTask(task, userId, role);
        boolean canPropose = assignedToRequester || authorizedManager;
        if (!canPropose || role == Role.ADMIN) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Bạn không có quyền đề xuất gia hạn công việc này");
        }
        if (workflowService.isCompletedStatus(task.getStatus())) {
            throw new BusinessException("Không thể gia hạn công việc đã kết thúc");
        }
        if (request.getProposedDueDate().toLocalDate().isBefore(LocalDate.now())) {
            throw new BusinessException("Hạn đề xuất không được trước ngày hôm nay");
        }
        if (task.getDueDate() != null && !request.getProposedDueDate().isAfter(task.getDueDate())) {
            throw new BusinessException("Hạn đề xuất phải sau hạn hiện tại");
        }
        if (deadlineExtensionRepository.existsByTaskIdAndStatus(id, DeadlineExtensionStatus.PENDING)) {
            throw new BusinessException("Công việc đang có đề xuất gia hạn chờ xử lý");
        }
        if (request.getImpactStartAt() != null && request.getImpactEndAt() != null
                && request.getImpactStartAt().isAfter(request.getImpactEndAt())) {
            throw new BusinessException("Thời điểm kết thúc ảnh hưởng phải sau thời điểm bắt đầu");
        }
        if (task.getInitialDueDate() == null) {
            task.setInitialDueDate(task.getDueDate());
        }
        User requester = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người đề xuất"));
        Set<Attachment> evidenceAttachments = new HashSet<>();
        if (request.getEvidenceAttachmentIds() != null) {
            for (Long attachmentId : request.getEvidenceAttachmentIds()) {
                Attachment attachment = attachmentRepository.findById(attachmentId)
                        .orElseThrow(() -> new BusinessException("Không tìm thấy tài liệu minh chứng"));
                if (!attachment.getTask().getId().equals(task.getId())) {
                    throw new BusinessException("Tài liệu minh chứng phải thuộc cùng công việc");
                }
                evidenceAttachments.add(attachment);
            }
        }
        TaskDeadlineExtension extension = TaskDeadlineExtension.builder()
                .task(task)
                .requestedBy(requester)
                .previousDueDate(task.getDueDate())
                .proposedDueDate(request.getProposedDueDate())
                .reason(request.getReason().trim())
                .reasonCategory(request.getReasonCategory())
                .impactStartAt(request.getImpactStartAt())
                .impactEndAt(request.getImpactEndAt())
                .recoveryPlan(normalizeOptionalText(request.getRecoveryPlan(), 10000))
                .evidenceAttachments(evidenceAttachments)
                .submittedAfterDeadline(task.getDueDate() != null
                        && task.getDueDate().isBefore(LocalDateTime.now()))
                .build();
        TaskDeadlineExtension saved = deadlineExtensionRepository.save(extension);
        recordHistory(task, requester, "DEADLINE_EXTENSION_REQUESTED",
                "Đề xuất gia hạn: " + auditValue(extension.getPreviousDueDate()) + " -> "
                        + extension.getProposedDueDate() + "; Lý do: " + extension.getReason()
                        + (Boolean.TRUE.equals(extension.getSubmittedAfterDeadline())
                                ? "; Gửi sau hạn, không hợp thức hóa thời gian trễ trước đó" : ""));
        notifyDeadlineExtensionReviewers(task, requester);
        return toDeadlineExtensionDTO(saved, List.of(saved));
    }

    @Transactional
    public DeadlineExtensionDTO decideDeadlineExtension(Long requestId, boolean approved, String note,
            Long userId, Role role) {
        TaskDeadlineExtension extension = deadlineExtensionRepository.findById(requestId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy đề xuất gia hạn"));
        Task task = extension.getTask();
        assertNotArchived(task);
        if (extension.getStatus() != DeadlineExtensionStatus.PENDING) {
            throw new BusinessException("Đề xuất gia hạn đã được xử lý");
        }
        if (role != Role.DIRECTOR && role != Role.MANAGER) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Chỉ Manager hoặc Ban Giám Đốc được xử lý đề xuất gia hạn");
        }
        if (!approved && (note == null || note.isBlank())) {
            throw new BusinessException("Vui lòng ghi rõ lý do từ chối đề xuất gia hạn");
        }
        taskAccessService.assertCanEditTask(task, userId, role);
        User decider = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người xử lý"));
        extension.setDecidedBy(decider);
        extension.setDecidedAt(LocalDateTime.now());
        extension.setDecisionNote(note);
        extension.setStatus(approved ? DeadlineExtensionStatus.APPROVED : DeadlineExtensionStatus.REJECTED);
        if (approved) {
            if (task.getInitialDueDate() == null) {
                task.setInitialDueDate(extension.getPreviousDueDate());
            }
            task.setDueDate(extension.getProposedDueDate());
            taskSlaService.updateDeadlineAfterExtension(task);
            taskRepository.save(task);
        }
        deadlineExtensionRepository.save(extension);
        recordHistory(task, decider, approved ? "DEADLINE_EXTENSION_APPROVED" : "DEADLINE_EXTENSION_REJECTED",
                (approved ? "Gia hạn deadline: " + auditValue(extension.getPreviousDueDate()) + " -> "
                        + extension.getProposedDueDate()
                        : "Từ chối đề xuất deadline " + extension.getProposedDueDate())
                        + "; Lý do đề xuất: " + extension.getReason()
                        + (note == null || note.isBlank() ? "" : "; Ghi chú xử lý: " + note));
        notifyDeadlineExtensionResult(extension, approved);
        return toDeadlineExtensionDTO(extension,
                deadlineExtensionRepository.findByTaskIdOrderByCreatedAtDesc(task.getId()));
    }

    @Transactional(readOnly = true)
    public List<TaskDTO> getMyTasks(TaskListView view, int days, Long userId, Role role) {
        if (view == TaskListView.NEEDS_REVIEW && role != Role.DIRECTOR && role != Role.REVIEWER) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Bạn không có quyền xem danh sách công việc cần kiểm duyệt");
        }
        if (view == TaskListView.UPCOMING && (days < 1 || days > 30)) {
            throw new BusinessException("Số ngày xem trước phải từ 1 đến 30");
        }

        List<TaskStatus> reviewStatuses = role == Role.REVIEWER
                ? List.of(TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.IN_REVIEW)
                : List.of(TaskStatus.PENDING_APPROVAL);
        List<TaskStatus> completedStatuses = List.of(TaskStatus.DONE, TaskStatus.RESOLVED, TaskStatus.CLOSED);
        LocalDateTime now = LocalDateTime.now();
        return taskRepository.findTasksForUserView(
                        view.name(), userId, reviewStatuses, role == Role.REVIEWER, now, now.plusDays(days),
                        TaskRepository.COMPLETED_STATUSES, completedStatuses)
                .stream()
                .filter(task -> taskAccessService.canView(task, userId, role))
                .map(task -> toDTO(task, userId))
                .collect(Collectors.toList());
    }

    @Transactional
    public boolean setWatching(Long id, boolean watching, Long userId, Role role) {
        Task task = findById(id);
        taskAccessService.assertCanView(task, userId, role);
        taskAccessService.assertCanContributeToTask(role);

        if (watching) {
            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new BusinessException("Không tìm thấy người dùng"));
            task.getWatchers().add(user);
        } else {
            task.getWatchers().removeIf(watcher -> watcher.getId().equals(userId));
        }
        taskRepository.save(task);
        return watching;
    }

    @Transactional(readOnly = true)
    public List<TaskDTO> getOverdueTasks(Long userId, Role role) {
        return taskRepository.findOverdueTasks(LocalDateTime.now(), TaskRepository.COMPLETED_STATUSES)
                .stream()
                .filter(task -> taskAccessService.canView(task, userId, role))
                .map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<TaskDTO> getUpcomingTasks(int days, Long userId, Role role) {
        LocalDateTime now = LocalDateTime.now();
        return taskRepository.findUpcomingTasks(now, now.plusDays(days), TaskRepository.COMPLETED_STATUSES)
                .stream()
                .filter(task -> taskAccessService.canView(task, userId, role))
                .map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Map<String, List<TaskDTO>> getKanban(TaskType taskType, Long userId, Role role) {
        Map<String, List<TaskDTO>> board = new LinkedHashMap<>();
        List<Task> tasks = taskRepository.findAll().stream()
                .filter(task -> !Boolean.TRUE.equals(task.getArchived()))
                .filter(task -> taskAccessService.canView(task, userId, role))
                .filter(task -> taskType == null || task.getTaskType() == taskType)
                .toList();
        List<TaskStatus> statuses = taskType == null
                ? Arrays.asList(TaskStatus.values())
                : workflowService.getStatusesForType(taskType);
        statuses.forEach(status -> board.put(status.name(), new java.util.ArrayList<>()));
        tasks.forEach(task -> board.computeIfAbsent(task.getStatus().name(), ignored -> new java.util.ArrayList<>())
                .add(toDTO(task)));
        return board;
    }

    private Task findById(Long id) {
        return taskRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy task ID: " + id));
    }

    private Task findByIdForUpdate(Long id) {
        return taskRepository.findByIdForUpdate(id)
                .orElseGet(() -> taskRepository.findById(id)
                        .orElseThrow(() -> new BusinessException("Không tìm thấy công việc")));
    }

    private TaskDTO toDTO(Task task) {
        TaskDTO dto = modelMapper.map(task, TaskDTO.class);
        dto.setTaskType(task.getTaskType() != null ? task.getTaskType() : TaskType.NORMAL);
        dto.setDepartment(task.getDepartment());
        dto.setSourceType(task.getSourceType());
        dto.setReferenceCode(task.getReferenceCode());
        dto.setRelatedUnit(task.getRelatedUnit());

        if (task.getAssignee() != null) {
            dto.setAssigneeId(task.getAssignee().getId());
            dto.setAssigneeName(task.getAssignee().getFullName());
            dto.setAssigneeAvatar(task.getAssignee().getAvatarUrl());
        }
        if (task.getCreator() != null) {
            dto.setCreatorId(task.getCreator().getId());
            dto.setCreatorName(task.getCreator().getFullName());
        }
        if (task.getCategory() != null) {
            dto.setCategoryId(task.getCategory().getId());
            dto.setCategoryName(task.getCategory().getName());
            dto.setCategoryColor(task.getCategory().getColor());
        }
        if (task.getAssignedReviewer() != null) {
            dto.setReviewerId(task.getAssignedReviewer().getId());
            dto.setReviewerName(task.getAssignedReviewer().getFullName());
        }
        dto.setAssignmentResponseStatus(task.getAssignmentResponseStatus());
        dto.setAssignmentResponseAt(task.getAssignmentResponseAt());
        dto.setAssignmentDeclineReason(task.getAssignmentDeclineReason());
        dto.setAssignmentDeclineCategory(task.getAssignmentDeclineCategory());
        dto.setReviewerAssignmentResponseStatus(task.getReviewerAssignmentResponseStatus());
        dto.setReviewerAssignmentResponseAt(task.getReviewerAssignmentResponseAt());
        dto.setReviewerAssignmentDeclineReason(task.getReviewerAssignmentDeclineReason());
        dto.setReviewerAssignmentDeclineCategory(task.getReviewerAssignmentDeclineCategory());
        dto.setHandoverNote(task.getHandoverNote());
        dto.setHandoverAt(task.getHandoverAt());
        dto.setHandedOverById(task.getHandedOverBy() != null ? task.getHandedOverBy().getId() : null);
        dto.setHandedOverByName(task.getHandedOverBy() != null ? task.getHandedOverBy().getFullName() : null);
        dto.setHandoverRecipientId(task.getHandoverRecipient() != null
                ? task.getHandoverRecipient().getId() : null);
        dto.setHandoverRecipientName(task.getHandoverRecipient() != null
                ? task.getHandoverRecipient().getFullName() : null);
        dto.setStatusBeforeHold(task.getStatusBeforeHold());
        if (task.getParentTask() != null) {
            dto.setParentTaskId(task.getParentTask().getId());
            dto.setParentTask(toRelationDTO(task.getParentTask()));
        }
        dto.setRequiredSubtask(task.getRequiredSubtask());
        dto.setCollaboratorIds(task.getCollaborators().stream().map(User::getId).collect(Collectors.toSet()));
        dto.setCollaboratorNames(task.getCollaborators().stream().map(User::getFullName).collect(Collectors.toSet()));
        dto.setWatcherIds(task.getWatchers().stream().map(User::getId).collect(Collectors.toSet()));
        dto.setWatcherNames(task.getWatchers().stream().map(User::getFullName).collect(Collectors.toSet()));
        dto.setDependencyIds(task.getDependencies().stream().map(Task::getId).collect(Collectors.toSet()));
        dto.setDependencies(task.getDependencies().stream()
                .filter(dependency -> !Boolean.TRUE.equals(dependency.getArchived()))
                .map(this::toRelationDTO)
                .sorted(Comparator.comparing(TaskRelationDTO::getCode, Comparator.nullsLast(Comparator.naturalOrder())))
                .collect(Collectors.toList()));
        List<Task> incompleteDependencies = task.getDependencies().stream()
                .filter(dependency -> !Boolean.TRUE.equals(dependency.getArchived()))
                .filter(dependency -> !workflowService.isDependencyReadyToStart(dependency.getStatus()))
                .collect(Collectors.toList());
        dto.setIsBlocked(!incompleteDependencies.isEmpty());
        dto.setBlockingDependencyCodes(incompleteDependencies.stream()
                .map(dependency -> dependency.getCode() != null ? dependency.getCode() : "#" + dependency.getId())
                .sorted()
                .collect(Collectors.toList()));
        List<Task> subtasks = taskRepository.findByParentTaskIdAndArchivedFalse(task.getId());
        dto.setSubtaskIds(subtasks.stream().map(Task::getId).collect(Collectors.toSet()));
        dto.setSubtasks(subtasks.stream()
                .map(this::toRelationDTO)
                .sorted(Comparator.comparing(TaskRelationDTO::getCode, Comparator.nullsLast(Comparator.naturalOrder())))
                .collect(Collectors.toList()));
        dto.setSubtaskCount(subtasks.size());
        dto.setCompletedSubtaskCount((int) subtasks.stream()
                .filter(subtask -> workflowService.isCompletedStatus(subtask.getStatus())).count());
        dto.setInProgressSubtaskCount((int) subtasks.stream()
                .filter(subtask -> subtask.getStatus() == TaskStatus.IN_PROGRESS
                        || subtask.getStatus() == TaskStatus.DOING
                        || subtask.getStatus() == TaskStatus.ESCALATED).count());
        dto.setWaitingSubtaskCount((int) subtasks.stream()
                .filter(subtask -> subtask.getStatus() == TaskStatus.TODO
                        || subtask.getStatus() == TaskStatus.OPEN
                        || subtask.getStatus() == TaskStatus.CONFIRMED
                        || subtask.getStatus() == TaskStatus.SCHEDULED
                        || subtask.getStatus() == TaskStatus.URGENT).count());
        LocalDateTime now = LocalDateTime.now();
        dto.setOverdueSubtaskCount((int) subtasks.stream()
                .filter(subtask -> subtask.getDueDate() != null
                        && subtask.getDueDate().isBefore(now)
                        && !workflowService.isCompletedStatus(subtask.getStatus())).count());
        dto.setOverallSubtaskProgress(subtasks.isEmpty() ? 0 : (int) Math.round(subtasks.stream()
                .mapToInt(subtask -> subtask.getProgress() == null ? 0 : subtask.getProgress())
                .average().orElse(0)));

        if (task.getSlaDeadline() != null) {
            dto.setSlaRemainingMinutes(java.time.Duration.between(LocalDateTime.now(), task.getSlaDeadline()).toMinutes());
        }

        Set<TaskStatus> allowedStatuses = new HashSet<>(workflowService.getAllowedNextStatuses(
                task.getTaskType(), task.getStatus(), Boolean.TRUE.equals(task.getRequiresApproval())));
        if (task.getStatus() == TaskStatus.ON_HOLD) {
            allowedStatuses.clear();
            if (task.getStatusBeforeHold() != null) {
                allowedStatuses.add(task.getStatusBeforeHold());
            }
        } else if (isHoldableStatus(task.getStatus())) {
            allowedStatuses.add(TaskStatus.ON_HOLD);
        }
        dto.setAllowedNextStatuses(allowedStatuses);
        dto.setApprovedById(task.getApprovedBy() != null ? task.getApprovedBy().getId() : null);
        dto.setApprovedByName(task.getApprovedBy() != null ? task.getApprovedBy().getFullName() : null);
        dto.setReviewedById(task.getReviewedBy() != null ? task.getReviewedBy().getId() : null);
        dto.setReviewedByName(task.getReviewedBy() != null ? task.getReviewedBy().getFullName() : null);
        dto.setRequiresApproval(Boolean.TRUE.equals(task.getRequiresApproval()));
        dto.setCommentCount(commentRepository.countByTaskId(task.getId()));
        dto.setAttachmentCount(attachmentRepository.countByTaskId(task.getId()));
        dto.setDelayReason(task.getDelayReason());
        dto.setDelayReasonCategory(task.getDelayReasonCategory());
        dto.setDelayNature(task.getDelayNature());
        dto.setHoldReason(task.getHoldReason());
        dto.setPausedAt(task.getPausedAt());
        long pausedMinutes = task.getPausedMinutes() == null ? 0L : task.getPausedMinutes();
        if (task.getPausedAt() != null) {
            pausedMinutes += Math.max(0L,
                    Duration.between(task.getPausedAt(), LocalDateTime.now()).toMinutes());
        }
        dto.setPausedMinutes(pausedMinutes);
        Set<String> returnActions = Set.of(
                "REVISION_REQUESTED", "RETURNED_BY_DIRECTOR", "RETURNED_FOR_EXECUTION",
                "STEP_RETURNED", "REJECTED");
        dto.setReturnCount((int) taskHistoryRepository.findByTaskIdOrderByCreatedAtDesc(task.getId()).stream()
                .filter(history -> returnActions.contains(history.getAction()))
                .count());
        dto.setIsOverdue(task.getDueDate() != null
                && task.getDueDate().isBefore(LocalDateTime.now())
                && !TaskRepository.COMPLETED_STATUSES.contains(task.getStatus())
                && task.getStatus() != TaskStatus.REJECTED);

        if (Boolean.TRUE.equals(dto.getIsBlocked())) {
            dto.setWaitingFor("Công việc phụ thuộc");
            dto.setWaitingReason("Đang chờ: " + String.join(", ", dto.getBlockingDependencyCodes()));
            dto.setWaitingSince(task.getUpdatedAt());
        } else if (task.getStatus() == TaskStatus.ON_HOLD) {
            dto.setWaitingFor("Người thực hiện");
            dto.setWaitingForName(task.getAssignee() != null ? task.getAssignee().getFullName() : null);
            dto.setWaitingReason(task.getHoldReason() != null ? task.getHoldReason() : "Công việc đang tạm dừng");
            dto.setWaitingSince(task.getPausedAt() != null ? task.getPausedAt() : task.getUpdatedAt());
        } else if (task.getStatus() == TaskStatus.PENDING_REVIEW
                || task.getStatus() == TaskStatus.IN_REVIEW
                || task.getStatus() == TaskStatus.REVIEW) {
            dto.setWaitingFor("Người kiểm tra");
            dto.setWaitingForName(task.getAssignedReviewer() != null
                    ? task.getAssignedReviewer().getFullName() : null);
            dto.setWaitingReason("Chờ kiểm tra hoặc phản hồi");
            dto.setWaitingSince(task.getReviewedAt() != null ? task.getReviewedAt() : task.getUpdatedAt());
        } else if (task.getStatus() == TaskStatus.PENDING_APPROVAL) {
            dto.setWaitingFor("Ban Giám đốc");
            dto.setWaitingReason("Chờ phê duyệt");
            dto.setWaitingSince(task.getReviewedAt() != null ? task.getReviewedAt() : task.getUpdatedAt());
        } else if (task.getStatus() == TaskStatus.RETURNED
                || task.getStatus() == TaskStatus.REVISION_REQUIRED) {
            dto.setWaitingFor("Người thực hiện");
            dto.setWaitingForName(task.getAssignee() != null ? task.getAssignee().getFullName() : null);
            dto.setWaitingReason("Công việc bị trả lại, chờ chỉnh sửa");
            dto.setWaitingSince(task.getUpdatedAt());
        } else if (task.getStatus() == TaskStatus.TODO || task.getStatus() == TaskStatus.OPEN) {
            dto.setWaitingFor("Người tiếp nhận");
            dto.setWaitingForName(task.getAssignee() != null ? task.getAssignee().getFullName() : null);
            dto.setWaitingReason(task.getAssignmentResponseStatus() == TaskAssignmentStatus.PENDING
                    ? "Chờ tiếp nhận công việc" : "Chờ bắt đầu xử lý");
            dto.setWaitingSince(task.getAssignmentResponseAt() != null
                    ? task.getAssignmentResponseAt() : task.getUpdatedAt());
        }

        return dto;
    }

    private TaskDTO toDTO(Task task, Long userId) {
        TaskDTO dto = toDTO(task);
        dto.setIsWatching(task.getWatchers().stream()
                .anyMatch(watcher -> watcher.getId().equals(userId)));
        return dto;
    }

    private void notifyWatchers(Task task, Long actorId, String title, String content,
            NotificationType type) {
        Set<Long> recipientIds = task.getWatchers().stream()
                .map(User::getId)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        recipientIds.remove(actorId);
        if (task.getAssignee() != null) {
            recipientIds.remove(task.getAssignee().getId());
        }
        if (task.getCreator() != null) {
            recipientIds.remove(task.getCreator().getId());
        }
        if (task.getAssignedReviewer() != null) {
            recipientIds.remove(task.getAssignedReviewer().getId());
        }
        recipientIds.forEach(recipientId -> notificationService.send(
                recipientId, title, content, type, task.getId(), "Task"));
    }

    private TaskRelationDTO toRelationDTO(Task task) {
        TaskRelationDTO dto = new TaskRelationDTO();
        dto.setId(task.getId());
        dto.setCode(task.getCode());
        dto.setTitle(task.getTitle());
        dto.setStatus(task.getStatus());
        dto.setAssigneeName(task.getAssignee() != null ? task.getAssignee().getFullName() : null);
        dto.setDueDate(task.getDueDate());
        dto.setProgress(task.getProgress());
        dto.setDeliverable(task.getDeliverable());
        dto.setDelayReason(task.getDelayReason());
        dto.setRequiredSubtask(task.getRequiredSubtask());
        return dto;
    }

    private void validateRequiredSubtasksCompleted(Task parentTask) {
        List<Task> incompleteRequired = taskRepository.findByParentTaskIdAndArchivedFalse(parentTask.getId()).stream()
                .filter(subtask -> !Boolean.FALSE.equals(subtask.getRequiredSubtask()))
                .filter(subtask -> !workflowService.isCompletedStatus(subtask.getStatus()))
                .toList();
        if (!incompleteRequired.isEmpty()) {
            String codes = incompleteRequired.stream()
                    .map(subtask -> subtask.getCode() != null ? subtask.getCode() : "#" + subtask.getId())
                    .sorted()
                    .collect(Collectors.joining(", "));
            throw new BusinessException(
                    "Không thể hoàn thành công việc cha khi còn công việc con bắt buộc chưa hoàn thành: " + codes);
        }
    }

    private void cancelDirectSubtasks(Task parentTask, User actor) {
        List<Task> children = taskRepository.findByParentTaskIdAndArchivedFalse(parentTask.getId());
        for (Task child : children) {
            if (workflowService.isCompletedStatus(child.getStatus())) {
                continue;
            }
            TaskStatus previousStatus = child.getStatus();
            child.setStatus(TaskStatus.CANCELLED);
            child.setCompletedAt(LocalDateTime.now());
            child.setActualEndedAt(LocalDateTime.now());
            Task saved = taskRepository.save(child);
            recordWorkflowHistory(saved, actor, "CANCELLED_BY_PARENT",
                    previousStatus, TaskStatus.CANCELLED, previousStatus.name(), TaskStatus.CANCELLED.name(),
                    "Công việc con được hủy theo công việc cha: " + parentTask.getTitle());
        }
    }

    private void setCollaborators(Task task, Set<Long> collaboratorIds) {
        if (collaboratorIds == null) {
            return;
        }
        if (collaboratorIds.isEmpty()) {
            task.setCollaborators(new HashSet<>());
            return;
        }
        List<User> collaborators = userRepository.findAllById(collaboratorIds);
        if (collaborators.size() != collaboratorIds.size()
                || collaborators.stream().anyMatch(user -> !Boolean.TRUE.equals(user.getIsActive())
                        || user.getRole() == Role.ADMIN)) {
            throw new BusinessException("Danh sách người phối hợp không hợp lệ");
        }
        task.setCollaborators(new HashSet<>(collaborators));
    }

    private Map<Long, String> collaboratorNameMap(Set<User> collaborators) {
        return collaborators.stream().collect(Collectors.toMap(User::getId, User::getFullName));
    }

    private String collaboratorNames(Set<User> collaborators) {
        return collaborators.stream()
                .map(User::getFullName)
                .sorted()
                .collect(Collectors.joining(", "));
    }

    private String describeCollaboratorChanges(Map<Long, String> previous, Map<Long, String> current) {
        List<String> changes = new java.util.ArrayList<>();
        List<String> added = current.entrySet().stream()
                .filter(entry -> !previous.containsKey(entry.getKey()))
                .map(Map.Entry::getValue)
                .sorted()
                .toList();
        List<String> removed = previous.entrySet().stream()
                .filter(entry -> !current.containsKey(entry.getKey()))
                .map(Map.Entry::getValue)
                .sorted()
                .toList();
        if (!added.isEmpty()) {
            changes.add("Thêm: " + String.join(", ", added));
        }
        if (!removed.isEmpty()) {
            changes.add("Xóa: " + String.join(", ", removed));
        }
        return changes.isEmpty() ? null : "Người phối hợp — " + String.join("; ", changes);
    }

    private void setDependencies(Task task, Set<Long> dependencyIds, Long userId, Role role) {
        if (dependencyIds == null) {
            return;
        }
        if (dependencyIds.isEmpty()) {
            task.setDependencies(new HashSet<>());
            return;
        }
        if (dependencyIds.contains(task.getId())) {
            throw new BusinessException("Công việc không thể phụ thuộc vào chính nó");
        }
        List<Task> dependencies = taskRepository.findByIdInAndArchivedFalse(dependencyIds);
        if (dependencies.size() != dependencyIds.size()) {
            throw new BusinessException("Có công việc phụ thuộc không tồn tại hoặc đã lưu trữ");
        }
        for (Task dependency : dependencies) {
            taskAccessService.assertCanView(dependency, userId, role);
            if (dependsTransitivelyOn(dependency, task.getId(), new HashSet<>())) {
                throw new BusinessException("Thiết lập phụ thuộc sẽ tạo vòng lặp");
            }
        }
        task.setDependencies(new HashSet<>(dependencies));
    }

    private boolean dependsTransitivelyOn(Task candidate, Long taskId, Set<Long> visited) {
        if (!visited.add(candidate.getId())) {
            return false;
        }
        return candidate.getDependencies().stream().anyMatch(dependency ->
                dependency.getId().equals(taskId) || dependsTransitivelyOn(dependency, taskId, visited));
    }

    private boolean isParentOf(Task potentialParent, Long taskId) {
        Task current = potentialParent;
        while (current != null) {
            if (current.getId().equals(taskId)) {
                return true;
            }
            current = current.getParentTask();
        }
        return false;
    }

    private boolean isHoldableStatus(TaskStatus status) {
        return status == TaskStatus.TODO
                || status == TaskStatus.CONFIRMED
                || status == TaskStatus.DOING
                || status == TaskStatus.IN_PROGRESS
                || status == TaskStatus.REVISION_REQUIRED
                || status == TaskStatus.RETURNED
                || status == TaskStatus.SCHEDULED
                || status == TaskStatus.POSTPONED
                || status == TaskStatus.URGENT
                || status == TaskStatus.ESCALATED;
    }

    private String describeChanges(Task task, TaskUpdateRequest request) {
        List<String> changed = new java.util.ArrayList<>();
        if (request.getTitle() != null && !request.getTitle().equals(task.getTitle())) {
            changed.add("Tiêu đề: " + auditValue(task.getTitle()) + " -> " + auditValue(request.getTitle()));
        }
        if (request.getDescription() != null && !request.getDescription().equals(task.getDescription())) {
            changed.add("Mô tả: " + auditValue(task.getDescription()) + " -> " + auditValue(request.getDescription()));
        }
        if (request.getSourceType() != null
                && !java.util.Objects.equals(normalizeOptionalText(request.getSourceType(), 100),
                        normalizeOptionalText(task.getSourceType(), 100))) changed.add("nguồn phát sinh");
        if (request.getReferenceCode() != null
                && !java.util.Objects.equals(normalizeOptionalText(request.getReferenceCode(), 200),
                        normalizeOptionalText(task.getReferenceCode(), 200))) changed.add("mã/tên tham chiếu");
        if (request.getRelatedUnit() != null
                && !java.util.Objects.equals(normalizeOptionalText(request.getRelatedUnit(), 200),
                        normalizeOptionalText(task.getRelatedUnit(), 200))) changed.add("đơn vị liên quan");
        if (request.getTaskType() != null && request.getTaskType() != task.getTaskType()) changed.add("loại công việc");
        if (request.getAssigneeId() != null && (task.getAssignee() == null
                || !request.getAssigneeId().equals(task.getAssignee().getId()))) {
            changed.add("người phụ trách");
        }
        if (request.getCategoryId() != null && (task.getCategory() == null
                || !request.getCategoryId().equals(task.getCategory().getId()))) changed.add("danh mục");
        if (request.getDepartment() != null
                && !java.util.Objects.equals(normalizeDepartment(request.getDepartment()),
                        normalizeDepartment(task.getDepartment()))) changed.add("bộ phận");
        if (request.getStartDate() != null && !request.getStartDate().equals(task.getStartDate())) changed.add("ngày bắt đầu");
        if (request.getDueDate() != null && !request.getDueDate().equals(task.getDueDate())) {
            changed.add("Hạn hoàn thành: " + auditValue(task.getDueDate()) + " -> " + request.getDueDate());
        }
        if (request.getActualHours() != null && !request.getActualHours().equals(task.getActualHours())) changed.add("thời lượng thực tế");
        if (request.getDeliverable() != null && !request.getDeliverable().equals(task.getDeliverable())) changed.add("kết quả bàn giao");
        if (request.getDelayReason() != null && !request.getDelayReason().equals(task.getDelayReason())) {
            changed.add("Lý do chậm/trễ: " + auditValue(task.getDelayReason()) + " -> "
                    + auditValue(request.getDelayReason()));
        }
        if (request.getParentTaskId() != null && (task.getParentTask() == null
                || !request.getParentTaskId().equals(task.getParentTask().getId()))) changed.add("công việc cha");
        if (request.getDependencyIds() != null) changed.add("công việc phụ thuộc");
        return String.join(", ", changed);
    }

    private String auditValue(Object value) {
        return value == null || value.toString().isBlank() ? "(trống)" : value.toString();
    }

    private void recordHistory(Task task, User actor, String action, String details) {
        taskHistoryRepository.save(TaskHistory.builder()
                .task(task).actor(actor).action(action).details(details).build());
    }

    private void recordWorkflowHistory(Task task, User actor, String action, TaskStatus previousStatus,
            TaskStatus nextStatus, String previousStep, String nextStep, String details) {
        taskHistoryService.recordTransition(task, actor, action, previousStatus, nextStatus,
                previousStep, nextStep, details);
    }

    private void assertNotArchived(Task task) {
        if (Boolean.TRUE.equals(task.getArchived())) {
            throw new BusinessException("Công việc đã được lưu trữ");
        }
    }

    private DeadlineExtensionDTO toDeadlineExtensionDTO(TaskDeadlineExtension extension,
            List<TaskDeadlineExtension> history) {
        DeadlineExtensionDTO dto = modelMapper.map(extension, DeadlineExtensionDTO.class);
        Task task = extension.getTask();
        dto.setTaskId(task.getId());
        dto.setRequestedById(extension.getRequestedBy().getId());
        dto.setRequestedByName(extension.getRequestedBy().getFullName());
        if (extension.getDecidedBy() != null) {
            dto.setDecidedById(extension.getDecidedBy().getId());
            dto.setDecidedByName(extension.getDecidedBy().getFullName());
        }
        dto.setInitialDueDate(resolveInitialDueDate(task, history));
        dto.setCurrentDueDate(task.getDueDate());
        dto.setTaskCode(task.getCode());
        dto.setTaskTitle(task.getTitle());
        dto.setDepartment(resolveTaskDepartment(task));
        dto.setAssigneeName(task.getAssignee() == null ? null : task.getAssignee().getFullName());
        dto.setRequestedDays(extension.getPreviousDueDate() == null ? 0
                : Math.max(0, ChronoUnit.DAYS.between(
                        extension.getPreviousDueDate().toLocalDate(), extension.getProposedDueDate().toLocalDate())));
        dto.setRequestCount(history.size());
        dto.setApprovedCount(history.stream()
                .filter(item -> item.getStatus() == DeadlineExtensionStatus.APPROVED).count());
        LocalDateTime initialDueDate = resolveInitialDueDate(task, history);
        dto.setTotalApprovedExtensionDays(initialDueDate == null || task.getDueDate() == null
                ? 0
                : Math.max(0, ChronoUnit.DAYS.between(
                        initialDueDate.toLocalDate(), task.getDueDate().toLocalDate())));
        dto.setEvidenceAttachments(extension.getEvidenceAttachments().stream().map(attachment -> {
            AttachmentDTO attachmentDTO = modelMapper.map(attachment, AttachmentDTO.class);
            attachmentDTO.setTaskId(task.getId());
            return attachmentDTO;
        }).toList());
        return dto;
    }

    private LocalDateTime resolveInitialDueDate(Task task, List<TaskDeadlineExtension> history) {
        if (task.getInitialDueDate() != null) {
            return task.getInitialDueDate();
        }
        return history.stream()
                .filter(extension -> extension.getPreviousDueDate() != null)
                .min(Comparator.comparing(TaskDeadlineExtension::getCreatedAt,
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .map(TaskDeadlineExtension::getPreviousDueDate)
                .orElse(task.getDueDate());
    }

    private void notifyDeadlineExtensionReviewers(Task task, User requester) {
        Set<Long> recipientIds = new HashSet<>();
        if (task.getSupervisor() != null && task.getSupervisor().getRole() == Role.MANAGER) {
            recipientIds.add(task.getSupervisor().getId());
        }
        if (task.getCreator() != null && task.getCreator().getRole() == Role.MANAGER) {
            recipientIds.add(task.getCreator().getId());
        }
        userRepository.findByRoleAndIsActiveTrue(Role.DIRECTOR)
                .forEach(director -> recipientIds.add(director.getId()));
        recipientIds.remove(requester.getId());
        recipientIds.forEach(recipientId -> notificationService.send(recipientId,
                "Yêu cầu gia hạn đang chờ phê duyệt",
                "Công việc '" + task.getTitle() + "' cần xem xét đề xuất gia hạn.",
                NotificationType.TASK_UPDATED, task.getId(), "Task"));
    }

    private void notifyDeadlineExtensionResult(TaskDeadlineExtension extension, boolean approved) {
        Task task = extension.getTask();
        Set<Long> recipientIds = new HashSet<>();
        recipientIds.add(extension.getRequestedBy().getId());
        if (task.getAssignee() != null) {
            recipientIds.add(task.getAssignee().getId());
        }
        if (task.getCreator() != null) {
            recipientIds.add(task.getCreator().getId());
        }
        recipientIds.remove(extension.getDecidedBy().getId());
        recipientIds.forEach(recipientId -> notificationService.send(recipientId,
                approved ? "Yêu cầu gia hạn đã được chấp thuận" : "Yêu cầu gia hạn đã bị từ chối",
                "Công việc '" + task.getTitle() + "'"
                        + (approved ? " được gia hạn đến " : " giữ nguyên hạn hiện tại: ")
                        + (approved ? extension.getProposedDueDate() : task.getDueDate())
                        + (extension.getDecisionNote() == null || extension.getDecisionNote().isBlank()
                                ? "" : ". Lý do: " + extension.getDecisionNote()),
                NotificationType.TASK_UPDATED, task.getId(), "Task"));
    }
}

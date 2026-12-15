package com.qnu.workmanagement.controller;

import com.qnu.workmanagement.dto.request.TaskCreateRequest;
import com.qnu.workmanagement.dto.request.TaskDuplicateRequest;
import com.qnu.workmanagement.dto.request.TaskUpdateRequest;
import com.qnu.workmanagement.dto.request.ApprovalRequest;
import com.qnu.workmanagement.dto.request.DeadlineExtensionDecisionRequest;
import com.qnu.workmanagement.dto.request.DeadlineExtensionRequest;
import com.qnu.workmanagement.dto.request.TaskExecutionUpdateRequest;
import com.qnu.workmanagement.dto.request.TaskAssignmentResponseRequest;
import com.qnu.workmanagement.dto.request.TaskHandoverRequest;
import com.qnu.workmanagement.dto.response.ApiResponse;
import com.qnu.workmanagement.dto.response.TaskDTO;
import com.qnu.workmanagement.dto.response.TaskTraceDTO;
import com.qnu.workmanagement.dto.response.TaskQueueItemDTO;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.model.enums.TaskListView;
import com.qnu.workmanagement.model.enums.TaskWorkQueue;
import com.qnu.workmanagement.model.enums.DeadlineExtensionStatus;
import com.qnu.workmanagement.service.TaskService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.JpaSort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/tasks")
@RequiredArgsConstructor
public class TaskController {
    private final TaskService taskService;

    @GetMapping
    public ResponseEntity<ApiResponse<Page<TaskDTO>>> getAll(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) TaskType taskType,
            @RequestParam(required = false) TaskStatus status,
            @RequestParam(required = false) Priority priority,
            @RequestParam(required = false) Long assigneeId,
            @RequestParam(required = false) String department,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String relationLevel,
            @RequestParam(required = false) Long parentTaskId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDirection,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        Set<String> allowedSortFields = Set.of("createdAt", "dueDate", "priority", "progress", "title", "updatedAt");
        if (page < 0 || size < 1 || size > 100) {
            throw new com.qnu.workmanagement.exception.BusinessException("Thông tin phân trang không hợp lệ");
        }
        if (!allowedSortFields.contains(sortBy)) {
            throw new com.qnu.workmanagement.exception.BusinessException("Trường sắp xếp không được hỗ trợ");
        }
        Sort.Direction direction = "asc".equalsIgnoreCase(sortDirection)
                ? Sort.Direction.ASC
                : "desc".equalsIgnoreCase(sortDirection) ? Sort.Direction.DESC : null;
        if (direction == null) {
            throw new com.qnu.workmanagement.exception.BusinessException("Chiều sắp xếp chỉ nhận asc hoặc desc");
        }
        Sort sort = sortBy.equals("priority")
                ? JpaSort.unsafe(direction,
                        "CASE WHEN t.priority = com.qnu.workmanagement.model.enums.Priority.URGENT THEN 4 "
                                + "WHEN t.priority = com.qnu.workmanagement.model.enums.Priority.HIGH THEN 3 "
                                + "WHEN t.priority = com.qnu.workmanagement.model.enums.Priority.MEDIUM THEN 2 ELSE 1 END")
                : Sort.by(direction, sortBy);
        return ResponseEntity.ok(ApiResponse.success(
                taskService.search(keyword, taskType, status, priority, assigneeId, department, categoryId,
                        relationLevel, parentTaskId, PageRequest.of(page, size, sort), userId, Role.valueOf(role))));
    }

    @GetMapping("/{id:\\d+}")
    public ResponseEntity<ApiResponse<TaskDTO>> getById(@PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.getById(id, userId, Role.valueOf(role))));
    }

    @GetMapping("/trace")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER')")
    public ResponseEntity<ApiResponse<Page<TaskTraceDTO>>> traceHistory(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        if (page < 0 || size < 1 || size > 100) {
            throw new com.qnu.workmanagement.exception.BusinessException("Thông tin phân trang không hợp lệ");
        }
        return ResponseEntity.ok(ApiResponse.success(taskService.traceHistory(
                keyword, from, to, PageRequest.of(page, size), userId, Role.valueOf(role))));
    }

    @GetMapping("/{id:\\d+}/history")
    public ResponseEntity<ApiResponse<List<com.qnu.workmanagement.dto.response.TaskHistoryDTO>>> getHistory(
            @PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.getHistory(id, userId, Role.valueOf(role))));
    }

    @GetMapping("/{id:\\d+}/deadline-extensions")
    public ResponseEntity<ApiResponse<List<com.qnu.workmanagement.dto.response.DeadlineExtensionDTO>>> getDeadlineExtensions(
            @PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.getDeadlineExtensions(id, userId, Role.valueOf(role))));
    }

    @GetMapping("/deadline-extensions")
    public ResponseEntity<ApiResponse<List<com.qnu.workmanagement.dto.response.DeadlineExtensionDTO>>> getDeadlineExtensionQueue(
            @RequestParam(required = false) DeadlineExtensionStatus status,
            @RequestParam(required = false) String department,
            @RequestParam(required = false) Long assigneeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.getDeadlineExtensionQueue(
                status, department, assigneeId, from, to, userId, Role.valueOf(role))));
    }

    @PostMapping("/{id:\\d+}/deadline-extensions")
    public ResponseEntity<ApiResponse<com.qnu.workmanagement.dto.response.DeadlineExtensionDTO>> requestDeadlineExtension(
            @PathVariable Long id,
            @Valid @RequestBody DeadlineExtensionRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
                taskService.requestDeadlineExtension(id, request, userId, Role.valueOf(role))));
    }

    @PatchMapping("/deadline-extensions/{requestId}")
    public ResponseEntity<ApiResponse<com.qnu.workmanagement.dto.response.DeadlineExtensionDTO>> decideDeadlineExtension(
            @PathVariable Long requestId,
            @Valid @RequestBody DeadlineExtensionDecisionRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.decideDeadlineExtension(
                requestId, request.getApproved(), request.getNote(), userId, Role.valueOf(role))));
    }

    @PostMapping("/{id:\\d+}/duplicate")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER')")
    public ResponseEntity<ApiResponse<TaskDTO>> duplicate(@PathVariable Long id,
            @RequestBody(required = false) TaskDuplicateRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(taskService.duplicate(id, request, userId, Role.valueOf(role))));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER')")
    public ResponseEntity<ApiResponse<TaskDTO>> create(
            @Valid @RequestBody TaskCreateRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(taskService.create(request, userId, Role.valueOf(role)), "Tạo task thành công"));
    }

    @PostMapping("/tickets")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER')")
    public ResponseEntity<ApiResponse<TaskDTO>> createSupportTicket(
            @Valid @RequestBody TaskCreateRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        request.setTaskType(TaskType.SUPPORT);
        request.setRequiresApproval(false);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(
                        taskService.create(request, userId, Role.valueOf(role)), "Tạo ticket hỗ trợ thành công"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER')")
    public ResponseEntity<ApiResponse<TaskDTO>> update(
            @PathVariable Long id,
            @Valid @RequestBody TaskUpdateRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.update(id, request, userId, Role.valueOf(role))));
    }

    @PatchMapping("/{id:\\d+}/execution-details")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER', 'STAFF')")
    public ResponseEntity<ApiResponse<TaskDTO>> updateExecutionDetails(
            @PathVariable Long id,
            @Valid @RequestBody TaskExecutionUpdateRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.updateExecutionDetails(id, request, userId, Role.valueOf(role))));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER')")
    public ResponseEntity<ApiResponse<TaskDTO>> updateStatus(
            @PathVariable Long id,
            @RequestParam TaskStatus status,
            @RequestParam(required = false) String reason,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.updateStatus(id, status, reason, userId, Role.valueOf(role))));
    }

    /** Xử lý bước phê duyệt cuối cho công việc đang chờ Ban Giám Đốc. */
    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasRole('DIRECTOR')")
    public ResponseEntity<ApiResponse<TaskDTO>> approve(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ApprovalRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        String note = request != null ? request.getNote() : null;
        return ResponseEntity.ok(ApiResponse.success(taskService.approve(id, userId, note, Role.valueOf(role))));
    }

    /**
     * Ban Giám Đốc từ chối sau kiểm thử; Kiểm tra viên yêu cầu chỉnh sửa trong bước QC.
     */
    @PatchMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'REVIEWER')")
    public ResponseEntity<ApiResponse<TaskDTO>> reject(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ApprovalRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        String note = request != null ? request.getNote() : null;
        return ResponseEntity.ok(ApiResponse.success(taskService.reject(id, userId, note, Role.valueOf(role))));
    }

    @PatchMapping("/{id}/return-execution")
    @PreAuthorize("hasRole('REVIEWER')")
    public ResponseEntity<ApiResponse<TaskDTO>> returnForExecution(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ApprovalRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        String note = request != null ? request.getNote() : null;
        return ResponseEntity.ok(ApiResponse.success(
                taskService.returnForExecution(id, userId, note, Role.valueOf(role))));
    }

    /**
     * Ban Giám Đốc trả lại công việc yêu cầu chỉnh sửa/làm lại cho đến khi hoàn thành.
     */
    @PatchMapping("/{id}/return")
    @PreAuthorize("hasRole('DIRECTOR')")
    public ResponseEntity<ApiResponse<TaskDTO>> returnTask(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ApprovalRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        String note = request != null ? request.getNote() : null;
        return ResponseEntity.ok(ApiResponse.success(taskService.returnTask(id, userId, note, Role.valueOf(role))));
    }

    /**
     * Kiểm tra viên được giao xác nhận kết quả khi công việc đang được kiểm duyệt.
     */
    @PatchMapping("/{id}/review-approve")
    @PreAuthorize("hasRole('REVIEWER')")
    public ResponseEntity<ApiResponse<TaskDTO>> reviewApprove(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ApprovalRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        String note = request != null ? request.getNote() : null;
        return ResponseEntity.ok(ApiResponse.success(taskService.reviewApprove(id, userId, note, Role.valueOf(role))));
    }

    @PatchMapping("/{id}/review-start")
    @PreAuthorize("hasRole('REVIEWER')")
    public ResponseEntity<ApiResponse<TaskDTO>> startReview(
            @PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.startReview(id, userId, Role.valueOf(role))));
    }

    @GetMapping("/{id}/allowed-statuses")
    public ResponseEntity<ApiResponse<Set<TaskStatus>>> getAllowedNextStatuses(@PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.getAllowedNextStatuses(id, userId, Role.valueOf(role))));
    }

    @GetMapping("/review-queue")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'REVIEWER')")
    public ResponseEntity<ApiResponse<List<TaskDTO>>> getReviewQueue(
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.getReviewQueue(userId, Role.valueOf(role))));
    }

    @GetMapping("/work-queue")
    public ResponseEntity<ApiResponse<List<TaskQueueItemDTO>>> getWorkQueue(
            @RequestParam TaskWorkQueue queue,
            @RequestParam(required = false) String department,
            @RequestParam(required = false) Long assigneeId,
            @RequestParam(required = false) TaskType taskType,
            @RequestParam(required = false) Priority priority,
            @RequestParam(required = false) LocalDate dateFrom,
            @RequestParam(required = false) LocalDate dateTo,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.getWorkQueue(
                queue, department, assigneeId, taskType, priority, dateFrom, dateTo,
                userId, Role.valueOf(role))));
    }


    @PatchMapping("/{id}/assign")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER')")
    public ResponseEntity<ApiResponse<TaskDTO>> assign(
            @PathVariable Long id,
            @RequestParam Long assigneeId,
            @RequestParam(required = false) String reason,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.assign(id, assigneeId, reason, userId, Role.valueOf(role))));
    }

    @PatchMapping("/{id}/reviewer")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER')")
    public ResponseEntity<ApiResponse<TaskDTO>> assignReviewer(
            @PathVariable Long id,
            @RequestParam Long reviewerId,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.assignReviewer(id, reviewerId, userId, Role.valueOf(role))));
    }

    @PatchMapping("/{id:\\d+}/handover")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER')")
    public ResponseEntity<ApiResponse<TaskDTO>> handover(
            @PathVariable Long id,
            @Valid @RequestBody TaskHandoverRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.handover(id, request, userId, Role.valueOf(role))));
    }

    @PatchMapping("/{id:\\d+}/assignment-response")
    @PreAuthorize("hasAnyRole('MANAGER', 'STAFF')")
    public ResponseEntity<ApiResponse<TaskDTO>> respondToAssignment(
            @PathVariable Long id,
            @Valid @RequestBody TaskAssignmentResponseRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.respondToAssignment(
                id, request.getAccepted(), request.getReason(), request.getDeclineCategory(),
                userId, Role.valueOf(role))));
    }

    @PatchMapping("/{id:\\d+}/reviewer-assignment-response")
    @PreAuthorize("hasRole('REVIEWER')")
    public ResponseEntity<ApiResponse<TaskDTO>> respondToReviewerAssignment(
            @PathVariable Long id,
            @Valid @RequestBody TaskAssignmentResponseRequest request,
            @RequestAttribute("userId") Long userId) {
        return ResponseEntity.ok(ApiResponse.success(taskService.respondToReviewerAssignment(
                id, request.getAccepted(), request.getReason(), request.getDeclineCategory(),
                userId, Role.REVIEWER)));
    }

    @PatchMapping("/{id}/archive")
    @PreAuthorize("hasRole('DIRECTOR')")
    public ResponseEntity<Void> archive(@PathVariable Long id,
            @RequestAttribute("userId") Long userId) {
        taskService.archive(id, userId, Role.DIRECTOR);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('DIRECTOR')")
    public ResponseEntity<Void> delete(@PathVariable Long id,
            @RequestAttribute("role") String role) {
        taskService.deletePermanently(id, Role.valueOf(role));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/my-tasks")
    public ResponseEntity<ApiResponse<List<TaskDTO>>> getMyTasks(
            @RequestParam(defaultValue = "MINE") TaskListView view,
            @RequestParam(defaultValue = "3") int days,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.getMyTasks(view, days, userId, Role.valueOf(role))));
    }

    @PutMapping("/{id:\\d+}/watch")
    public ResponseEntity<ApiResponse<Boolean>> watch(
            @PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.setWatching(id, true, userId, Role.valueOf(role))));
    }

    @DeleteMapping("/{id:\\d+}/watch")
    public ResponseEntity<ApiResponse<Boolean>> unwatch(
            @PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.setWatching(id, false, userId, Role.valueOf(role))));
    }

    @GetMapping("/overdue")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'DIRECTOR')")
    public ResponseEntity<ApiResponse<List<TaskDTO>>> getOverdue(
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(taskService.getOverdueTasks(userId, Role.valueOf(role))));
    }

    @GetMapping("/upcoming")
    public ResponseEntity<ApiResponse<List<TaskDTO>>> getUpcoming(
            @RequestParam(defaultValue = "3") int days,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.getUpcomingTasks(days, userId, Role.valueOf(role))));
    }

    @GetMapping("/kanban")
    @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER')")
    public ResponseEntity<ApiResponse<Map<String, List<TaskDTO>>>> getKanban(
            @RequestParam(required = false) TaskType taskType,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                taskService.getKanban(taskType, userId, Role.valueOf(role))));
    }
}

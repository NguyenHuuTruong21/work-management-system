package com.qnu.workmanagement.service;

import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Service quản lý quy trình (Workflow) và kiểm tra tính hợp lệ của việc chuyển đổi trạng thái
 * cho từng loại công việc (TaskType).
 */
@Service
public class TaskWorkflowService {

    private static final Set<TaskStatus> DEPENDENCY_READY_STATUSES = Set.of(
            TaskStatus.CONFIRMED,
            TaskStatus.DOING,
            TaskStatus.REVIEW,
            TaskStatus.PENDING_REVIEW,
            TaskStatus.IN_REVIEW,
            TaskStatus.REVISION_REQUIRED,
            TaskStatus.IN_PROGRESS,
            TaskStatus.RESOLVED,
            TaskStatus.CLOSED,
            TaskStatus.PENDING_APPROVAL,
            TaskStatus.APPROVED,
            TaskStatus.RETURNED,
            TaskStatus.DONE,
            TaskStatus.ESCALATED,
            TaskStatus.ON_HOLD);

    private final Map<TaskType, Map<TaskStatus, Set<TaskStatus>>> workflowRules = new EnumMap<>(TaskType.class);

    public TaskWorkflowService() {
        initWorkflowRules();
    }

    private void initWorkflowRules() {
        // 1. WORKFLOW: NORMAL
        Map<TaskStatus, Set<TaskStatus>> normalRules = new EnumMap<>(TaskStatus.class);
        normalRules.put(TaskStatus.TODO, Set.of(TaskStatus.CONFIRMED, TaskStatus.DOING, TaskStatus.CANCELLED));
        normalRules.put(TaskStatus.CONFIRMED, Set.of(TaskStatus.DOING, TaskStatus.CANCELLED));
        normalRules.put(TaskStatus.DOING,
                Set.of(TaskStatus.REVIEW, TaskStatus.PENDING_REVIEW, TaskStatus.CANCELLED));
        normalRules.put(TaskStatus.REVIEW,
                Set.of(TaskStatus.DONE, TaskStatus.PENDING_APPROVAL, TaskStatus.TODO, TaskStatus.IN_PROGRESS));
        normalRules.put(TaskStatus.IN_PROGRESS, Set.of(TaskStatus.DOING, TaskStatus.PENDING_REVIEW));
        normalRules.put(TaskStatus.PENDING_REVIEW, Set.of(TaskStatus.IN_REVIEW));
        normalRules.put(TaskStatus.IN_REVIEW,
                Set.of(TaskStatus.DONE, TaskStatus.PENDING_APPROVAL, TaskStatus.REVISION_REQUIRED,
                        TaskStatus.IN_PROGRESS));
        normalRules.put(TaskStatus.REVISION_REQUIRED, Set.of(TaskStatus.DOING));
        normalRules.put(TaskStatus.PENDING_APPROVAL,
                Set.of(TaskStatus.DONE, TaskStatus.RETURNED, TaskStatus.IN_PROGRESS, TaskStatus.REJECTED));
        normalRules.put(TaskStatus.RETURNED, Set.of(TaskStatus.DOING, TaskStatus.REVIEW));
        normalRules.put(TaskStatus.APPROVED, Set.of(TaskStatus.DONE));
        normalRules.put(TaskStatus.REJECTED, Collections.emptySet());
        normalRules.put(TaskStatus.DONE, Collections.emptySet());
        normalRules.put(TaskStatus.CANCELLED, Collections.emptySet());
        workflowRules.put(TaskType.NORMAL, normalRules);
        workflowRules.put(TaskType.DOCUMENT_PROCESSING, new EnumMap<>(normalRules));

        // 2. WORKFLOW: SUPPORT (Ticket kỹ thuật)
        // [*] -> OPEN -> IN_PROGRESS -> REVIEW -> RESOLVED -> CLOSED -> [*]
        //          |          ^           |         ^
        //          |          |           v         |
        //          |          +------- RETURNED     |
        //          |          |                     |
        //          |          +---------------------+
        //          v
        //       REJECTED
        Map<TaskStatus, Set<TaskStatus>> supportRules = new EnumMap<>(TaskStatus.class);
        supportRules.put(TaskStatus.OPEN, Set.of(TaskStatus.IN_PROGRESS, TaskStatus.REJECTED));
        supportRules.put(TaskStatus.IN_PROGRESS, Set.of(TaskStatus.RESOLVED, TaskStatus.REVIEW));
        supportRules.put(TaskStatus.REVIEW,
                Set.of(TaskStatus.RESOLVED, TaskStatus.IN_PROGRESS, TaskStatus.RETURNED, TaskStatus.REVISION_REQUIRED));
        supportRules.put(TaskStatus.RETURNED, Set.of(TaskStatus.IN_PROGRESS, TaskStatus.REVIEW));
        supportRules.put(TaskStatus.REVISION_REQUIRED, Set.of(TaskStatus.IN_PROGRESS));
        supportRules.put(TaskStatus.RESOLVED, Set.of(TaskStatus.CLOSED, TaskStatus.IN_PROGRESS));
        supportRules.put(TaskStatus.CLOSED, Collections.emptySet());
        supportRules.put(TaskStatus.REJECTED, Collections.emptySet());
        workflowRules.put(TaskType.SUPPORT, supportRules);

        // 3. WORKFLOW: MAINTENANCE (Bảo trì định kỳ)
        // [*] -> SCHEDULED -> DOING -> DONE -> [*]
        //            |
        //            v
        //        POSTPONED
        Map<TaskStatus, Set<TaskStatus>> maintenanceRules = new EnumMap<>(TaskStatus.class);
        maintenanceRules.put(TaskStatus.SCHEDULED, Set.of(TaskStatus.DOING, TaskStatus.POSTPONED));
        maintenanceRules.put(TaskStatus.POSTPONED, Set.of(TaskStatus.SCHEDULED, TaskStatus.DOING));
        maintenanceRules.put(TaskStatus.DOING, Set.of(TaskStatus.DONE));
        maintenanceRules.put(TaskStatus.DONE, Collections.emptySet());
        workflowRules.put(TaskType.MAINTENANCE, maintenanceRules);

        // 4. WORKFLOW: EMERGENCY (Sự cố khẩn cấp)
        // [*] -> URGENT -> IN_PROGRESS -> RESOLVED -> [*]
        //            |
        //            v
        //        ESCALATED (nếu không xử lý kịp)
        Map<TaskStatus, Set<TaskStatus>> emergencyRules = new EnumMap<>(TaskStatus.class);
        emergencyRules.put(TaskStatus.URGENT, Set.of(TaskStatus.IN_PROGRESS, TaskStatus.ESCALATED));
        emergencyRules.put(TaskStatus.ESCALATED, Set.of(TaskStatus.IN_PROGRESS));
        emergencyRules.put(TaskStatus.IN_PROGRESS, Set.of(TaskStatus.RESOLVED, TaskStatus.ESCALATED));
        emergencyRules.put(TaskStatus.RESOLVED, Collections.emptySet());
        workflowRules.put(TaskType.EMERGENCY, emergencyRules);
    }

    /**
     * Lấy trạng thái khởi tạo mặc định cho từng loại task.
     */
    public TaskStatus getDefaultInitialStatus(TaskType taskType) {
        if (taskType == null) {
            return TaskStatus.TODO;
        }
        return switch (taskType) {
            case NORMAL -> TaskStatus.TODO;
            case DOCUMENT_PROCESSING -> TaskStatus.TODO;
            case SUPPORT -> TaskStatus.OPEN;
            case MAINTENANCE -> TaskStatus.SCHEDULED;
            case EMERGENCY -> TaskStatus.URGENT;
        };
    }

    public TaskStatus getCompletionStatus(TaskType taskType) {
        if (taskType == null) {
            taskType = TaskType.NORMAL;
        }
        return switch (taskType) {
            case NORMAL, DOCUMENT_PROCESSING, MAINTENANCE -> TaskStatus.DONE;
            case SUPPORT, EMERGENCY -> TaskStatus.RESOLVED;
        };
    }

    /**
     * Lấy danh sách các trạng thái tiếp theo hợp lệ.
     */
    public Set<TaskStatus> getAllowedNextStatuses(TaskType taskType, TaskStatus currentStatus) {
        return getAllowedNextStatuses(taskType, currentStatus, false);
    }

    public Set<TaskStatus> getAllowedNextStatuses(TaskType taskType, TaskStatus currentStatus,
            boolean requiresApproval) {
        if (currentStatus == null) {
            return Collections.emptySet();
        }
        if (taskType == null) {
            taskType = TaskType.NORMAL;
        }
        Map<TaskStatus, Set<TaskStatus>> rules = workflowRules.get(taskType);
        if (rules == null || !rules.containsKey(currentStatus)) {
            return Collections.emptySet();
        }
        Set<TaskStatus> allowed = rules.get(currentStatus);
        if ((taskType == TaskType.NORMAL || taskType == TaskType.DOCUMENT_PROCESSING)
                && (currentStatus == TaskStatus.REVIEW || currentStatus == TaskStatus.IN_REVIEW)) {
            EnumSet<TaskStatus> reviewStatuses = EnumSet.copyOf(allowed);
            reviewStatuses.remove(requiresApproval ? TaskStatus.DONE : TaskStatus.PENDING_APPROVAL);
            return Collections.unmodifiableSet(reviewStatuses);
        }
        return allowed;
    }

    /**
     * Kiểm tra tính hợp lệ của việc chuyển đổi trạng thái.
     * Ném BusinessException nếu không hợp lệ.
     */
    public void validateTransition(TaskType taskType, TaskStatus currentStatus, TaskStatus newStatus) {
        validateTransition(taskType, currentStatus, newStatus, false);
    }

    public void validateTransition(TaskType taskType, TaskStatus currentStatus, TaskStatus newStatus,
            boolean requiresApproval) {
        if (taskType == null) {
            taskType = TaskType.NORMAL;
        }
        if (currentStatus == newStatus && getStatusesForType(taskType).contains(currentStatus)) {
            if (workflowRules.get(taskType).containsKey(currentStatus)) {
                return;
            }
        }

        Set<TaskStatus> allowed = getAllowedNextStatuses(taskType, currentStatus, requiresApproval);
        if (!allowed.contains(newStatus)) {
            throw new BusinessException(String.format(
                    "Quy trình không hợp lệ: Không thể chuyển từ trạng thái [%s] sang [%s] đối với công việc loại [%s]. Các bước tiếp theo hợp lệ: %s",
                    currentStatus, newStatus, taskType, allowed.isEmpty() ? "Không có (Đã kết thúc quy trình)" : allowed
            ));
        }
    }

    /**
     * Kiểm tra xem trạng thái có phải là đã hoàn thành hay không.
     */
    public boolean isCompletedStatus(TaskStatus status) {
        return status == TaskStatus.DONE || status == TaskStatus.RESOLVED || status == TaskStatus.CLOSED;
    }

    public boolean isDependencyReadyToStart(TaskStatus status) {
        return DEPENDENCY_READY_STATUSES.contains(status);
    }

    /**
     * Kiểm tra xem trạng thái có phải là kết thúc (đóng/hoàn tất/hủy) hay không.
     */
    public boolean isTerminalStatus(TaskStatus status) {
        return status == TaskStatus.DONE 
                || status == TaskStatus.CANCELLED 
                || status == TaskStatus.CLOSED 
                || status == TaskStatus.REJECTED;
    }

    /**
     * Lấy toàn bộ các trạng thái thuộc về một quy trình.
     */
    public List<TaskStatus> getStatusesForType(TaskType taskType) {
        if (taskType == null) taskType = TaskType.NORMAL;
        Map<TaskStatus, Set<TaskStatus>> rules = workflowRules.get(taskType);
        if (rules == null) return List.of(TaskStatus.TODO, TaskStatus.DOING, TaskStatus.DONE);
        List<TaskStatus> statuses = new ArrayList<>(rules.keySet());
        statuses.add(TaskStatus.ON_HOLD);
        return statuses;
    }
}

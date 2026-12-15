package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.SlaStatus;
import com.qnu.workmanagement.model.enums.TaskAssignmentStatus;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

@Service
public class TaskAccessService {
    private final UserRepository userRepository;

    public TaskAccessService() {
        this.userRepository = null;
    }

    @Autowired
    public TaskAccessService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public boolean canView(Task task, Long userId, Role role) {
        if (role == Role.ADMIN || role == Role.DIRECTOR) {
            return true;
        }
        boolean assignedToUser = task.getAssignee() != null
                && task.getAssignee().getId().equals(userId);
        boolean isCreator = task.getCreator() != null && task.getCreator().getId().equals(userId);
        boolean isCollaborator = task.getCollaborators() != null
                && task.getCollaborators().stream().anyMatch(collaborator -> collaborator.getId().equals(userId));
        if (role == Role.MANAGER) {
            boolean isSupervisor = task.getSupervisor() != null
                    && task.getSupervisor().getId().equals(userId);
            boolean isSupportOrEmergency = task.getTaskType() == TaskType.SUPPORT
                    || task.getTaskType() == TaskType.EMERGENCY;
            boolean isEscalatedOrOverdue = Boolean.TRUE.equals(task.getEscalated())
                    || task.getStatus() == TaskStatus.ESCALATED
                    || task.getSlaStatus() == SlaStatus.OVERDUE
                    || task.getSlaStatus() == SlaStatus.WARNING;

            return assignedToUser || isCreator || isSupervisor || isCollaborator
                    || isSameDepartment(task, userId)
                    || isSupportOrEmergency || isEscalatedOrOverdue;
        }
        if (role == Role.STAFF) {
            return assignedToUser || isCollaborator || isCreator;
        }
        if (role == Role.REVIEWER) {
            boolean assignedReviewer = task.getAssignedReviewer() != null
                    && task.getAssignedReviewer().getId().equals(userId);
            return assignedReviewer
                    || assignedToUser
                    || isCreator
                    || isCollaborator
                    || isInReviewQueue(task);
        }
        return false;
    }

    private boolean isSameDepartment(Task task, Long userId) {
        if (userRepository == null || userId == null) {
            return false;
        }
        String callerDepartment = userRepository.findById(userId)
                .map(User::getDepartment)
                .map(String::trim)
                .filter(dept -> !dept.isEmpty())
                .orElse(null);
        if (callerDepartment == null) {
            return false;
        }
        if (task.getDepartment() != null && callerDepartment.equalsIgnoreCase(task.getDepartment().trim())) {
            return true;
        }
        if (task.getAssignee() != null && task.getAssignee().getDepartment() != null
                && callerDepartment.equalsIgnoreCase(task.getAssignee().getDepartment().trim())) {
            return true;
        }
        return task.getSupervisor() != null && task.getSupervisor().getDepartment() != null
                && callerDepartment.equalsIgnoreCase(task.getSupervisor().getDepartment().trim());
    }

    public void assertCanView(Task task, Long userId, Role role) {
        if (!canView(task, userId, role)) {
            throw new AccessDeniedException("Bạn không có quyền xem công việc này");
        }
    }

    public void assertCanUpdateStatus(Task task, Long userId, Role role) {
        assertCanUpdateStatus(task, userId, role, null);
    }

    public void assertCanUpdateStatus(Task task, Long userId, Role role, TaskStatus newStatus) {
        if (newStatus == TaskStatus.ON_HOLD || task.getStatus() == TaskStatus.ON_HOLD) {
            if (role == Role.ADMIN) {
                throw new AccessDeniedException("ADMIN chỉ có quyền xem công việc");
            }
            if (role == Role.DIRECTOR || role == Role.MANAGER) {
                assertCanView(task, userId, role);
                return;
            }
            boolean isAssignedStaff = role == Role.STAFF
                    && task.getAssignee() != null
                    && task.getAssignee().getId().equals(userId);
            if (isAssignedStaff) {
                return;
            }
            throw new AccessDeniedException("Bạn không có quyền tạm dừng hoặc tiếp tục công việc này");
        }
        if (role == Role.ADMIN) {
            throw new AccessDeniedException("ADMIN chỉ có quyền xem công việc, không được cập nhật trạng thái");
        }
        if (role == Role.DIRECTOR) {
            assertCanView(task, userId, role);
            return;
        }
        if (role == Role.STAFF) {
            boolean isAssigned = task.getAssignee() != null && task.getAssignee().getId().equals(userId);
            boolean isSupportClaim = task.getTaskType() == TaskType.SUPPORT
                    && task.getStatus() == TaskStatus.OPEN
                    && newStatus == TaskStatus.IN_PROGRESS;
            boolean isCreatorCancel = task.getTaskType() == TaskType.SUPPORT
                    && task.getCreator() != null && task.getCreator().getId().equals(userId)
                    && task.getStatus() == TaskStatus.OPEN
                    && newStatus == TaskStatus.REJECTED;
            if (!isAssigned && !isSupportClaim && !isCreatorCancel) {
                throw new AccessDeniedException(
                        "Nhân viên chỉ cập nhật task được giao hoặc tiếp nhận sự cố đang mở");
            }
            if (isReviewOrApprovalStatus(task.getStatus())) {
                throw new AccessDeniedException(
                        "Nhân viên chỉ cập nhật task được giao ngoài các bước QC/phê duyệt");
            }
            return;
        }
        if (role == Role.REVIEWER) {
            boolean isAssignedReviewer = task.getAssignedReviewer() != null
                    && task.getAssignedReviewer().getId().equals(userId);
            if (!isAssignedReviewer) {
                throw new AccessDeniedException("Bạn không có quyền thao tác. Công việc được giao cho kiểm tra viên khác.");
            }
            if (task.getReviewerAssignmentResponseStatus() != TaskAssignmentStatus.ACCEPTED) {
                throw new AccessDeniedException("Vui lòng xác nhận tiếp nhận nhiệm vụ kiểm duyệt trước khi thao tác");
            }
            if (task.getTaskType() == TaskType.SUPPORT
                    && task.getStatus() == TaskStatus.IN_PROGRESS
                    && newStatus == TaskStatus.REVIEW) {
                return;
            }
            if (task.getTaskType() != TaskType.SUPPORT
                    && task.getStatus() == TaskStatus.PENDING_REVIEW
                    && newStatus == TaskStatus.IN_REVIEW) {
                return;
            }
            throw new AccessDeniedException(
                    "Kiểm tra viên chỉ được cập nhật công việc đã được giao cho mình bằng thao tác QC");
        }
        if (role == Role.MANAGER && isReviewOrApprovalStatus(task.getStatus())) {
            throw new AccessDeniedException("Reviewer phải hoàn tất bước QC/phê duyệt trước khi tiếp tục");
        }
        if (role != Role.MANAGER) {
            throw new AccessDeniedException("Bạn không có quyền cập nhật trạng thái công việc");
        }
        assertCanView(task, userId, role);
        if ((task.getTaskType() == null || task.getTaskType() == TaskType.NORMAL)
                && newStatus != null) {
            boolean canConfirm = task.getStatus() == TaskStatus.TODO
                    && (newStatus == TaskStatus.CONFIRMED || newStatus == TaskStatus.CANCELLED);
            boolean canCancelConfirmed = task.getStatus() == TaskStatus.CONFIRMED
                    && newStatus == TaskStatus.CANCELLED;
            if (!canConfirm && !canCancelConfirmed) {
                throw new AccessDeniedException(
                        "Trưởng bộ phận chỉ xác nhận tiếp nhận hoặc hủy công việc; Nhân viên cập nhật tiến độ thực hiện");
            }
        }
    }

    public void assertCanUpdateProgress(Task task, Long userId, Role role) {
        if (role == Role.STAFF) {
            if (task.getAssignee() == null || !task.getAssignee().getId().equals(userId)
                    || isReviewOrApprovalStatus(task.getStatus())) {
                throw new AccessDeniedException(
                        "Nhân viên chỉ cập nhật tiến độ task được giao ngoài các bước QC/phê duyệt");
            }
            return;
        }
        if (role == Role.REVIEWER) {
            throw new AccessDeniedException("Reviewer không được cập nhật tiến độ công việc");
        }
        if (role == Role.MANAGER && isReviewOrApprovalStatus(task.getStatus())) {
            throw new AccessDeniedException("Không được cập nhật tiến độ trong bước QC/phê duyệt");
        }
        if (role != Role.MANAGER) {
            throw new AccessDeniedException("Bạn không có quyền cập nhật tiến độ công việc");
        }
        assertCanView(task, userId, role);
    }

    public void assertCanAssign(Task task, Long assigneeId, Long userId, Role role) {
        if (role == Role.DIRECTOR) {
            return;
        }
        if (role == Role.MANAGER && canManagerManageTask(task, userId)) {
            return;
        }
        throw new AccessDeniedException("Chỉ Giám đốc hoặc Trưởng bộ phận phụ trách mới được phân công công việc");
    }

    public void assertCanEditTask(Task task, Long userId, Role role) {
        if (role == Role.MANAGER && isReviewOrApprovalStatus(task.getStatus())) {
            throw new AccessDeniedException("Không thể chỉnh sửa công việc trong bước kiểm duyệt/phê duyệt");
        }
        if (!canEditTask(task, userId, role)) {
            throw new AccessDeniedException("Trưởng bộ phận chỉ được chỉnh sửa công việc thuộc phạm vi mình quản lý");
        }
    }

    public boolean canEditTask(Task task, Long userId, Role role) {
        if (role == Role.DIRECTOR) {
            return true;
        }
        return role == Role.MANAGER && !isReviewOrApprovalStatus(task.getStatus())
                && canManagerManageTask(task, userId);
    }

    public void assertCanInteractWithTask(Task task, Long userId, Role role) {
        assertCanContributeToTask(role);
        if (role == Role.STAFF) {
            boolean isAssigned = task.getAssignee() != null && task.getAssignee().getId().equals(userId);
            boolean isCreator = task.getCreator() != null && task.getCreator().getId().equals(userId);
            boolean isCollaborator = task.getCollaborators() != null
                    && task.getCollaborators().stream().anyMatch(collaborator -> collaborator.getId().equals(userId));
            if (!isAssigned && !isCreator && !isCollaborator) {
                throw new AccessDeniedException("Nhân viên chỉ được thao tác trên công việc được giao hoặc do mình tạo");
            }
        }
        assertCanView(task, userId, role);
    }

    public void assertCanContributeToTask(Role role) {
        if (role == Role.ADMIN) {
            throw new AccessDeniedException("ADMIN chỉ có quyền xem công việc, không được thao tác nghiệp vụ");
        }
    }

    public void assertCanReview(Task task, Long userId, Role role) {
        if (role != Role.DIRECTOR && role != Role.REVIEWER) {
            throw new AccessDeniedException("Bạn không có quyền duyệt công việc");
        }
        if (role == Role.REVIEWER) {
            if (task.getAssignedReviewer() == null
                    || !task.getAssignedReviewer().getId().equals(userId)) {
                throw new AccessDeniedException("Bạn không có quyền thao tác. Công việc được giao cho kiểm tra viên khác.");
            }
            if (task.getReviewerAssignmentResponseStatus() != TaskAssignmentStatus.ACCEPTED) {
                throw new AccessDeniedException("Vui lòng xác nhận tiếp nhận nhiệm vụ kiểm duyệt trước khi thao tác");
            }
            boolean reviewableStatus = task.getTaskType() == TaskType.SUPPORT
                    ? task.getStatus() == TaskStatus.REVIEW
                    : task.getStatus() == TaskStatus.PENDING_REVIEW
                            || task.getStatus() == TaskStatus.IN_REVIEW
                            || task.getStatus() == TaskStatus.REVIEW;
            if (!reviewableStatus) {
                throw new AccessDeniedException("Kiểm tra viên chỉ được xử lý công việc đang chờ kiểm thử");
            }
        }
    }

    public void assertCanAssignReviewer(Task task, Long userId, Role role) {
        boolean terminal = task.getStatus() == TaskStatus.DONE
                || task.getStatus() == TaskStatus.RESOLVED
                || task.getStatus() == TaskStatus.CLOSED
                || task.getStatus() == TaskStatus.REJECTED
                || task.getStatus() == TaskStatus.CANCELLED;
        boolean reviewerDeclined =
                task.getReviewerAssignmentResponseStatus() == TaskAssignmentStatus.DECLINED;
        if (terminal || isReviewOrApprovalStatus(task.getStatus()) && !reviewerDeclined) {
            throw new AccessDeniedException(
                    "Không thể đổi kiểm tra viên sau khi đã gửi kiểm duyệt hoặc công việc đã kết thúc");
        }
        if ((role == Role.DIRECTOR)
                || (role == Role.MANAGER && canManagerManageTask(task, userId))) {
            return;
        }
        throw new AccessDeniedException("Chỉ Trưởng bộ phận phụ trách được gán Kiểm tra viên");
    }

    private boolean canManagerManageTask(Task task, Long userId) {
        boolean isCreator = task.getCreator() != null && task.getCreator().getId().equals(userId);
        boolean isAssignee = task.getAssignee() != null && task.getAssignee().getId().equals(userId);
        boolean isSupervisor = task.getSupervisor() != null && task.getSupervisor().getId().equals(userId);
        boolean isSupportOrEmergency = task.getTaskType() == TaskType.SUPPORT
                || task.getTaskType() == TaskType.EMERGENCY;
        return isCreator || isAssignee || isSupervisor || isSameDepartment(task, userId) || isSupportOrEmergency;
    }

    private boolean isInReviewQueue(Task task) {
        return task.getStatus() == TaskStatus.REVIEW
                || task.getStatus() == TaskStatus.PENDING_REVIEW
                || task.getStatus() == TaskStatus.IN_REVIEW;
    }

    private boolean isReviewOrApprovalStatus(TaskStatus status) {
        return status == TaskStatus.REVIEW
                || status == TaskStatus.PENDING_REVIEW
                || status == TaskStatus.IN_REVIEW
                || status == TaskStatus.PENDING_APPROVAL;
    }
}

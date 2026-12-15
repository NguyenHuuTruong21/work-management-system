package com.qnu.workmanagement.model.enums;

/**
 * Trạng thái của công việc trong từng quy trình (Workflow):
 * 
 * 1. NORMAL: TODO -> CONFIRMED -> DOING -> REVIEW -> DONE | PENDING_APPROVAL.
 *    Tasks may be returned for revision or sent to director approval.
 * 3. SUPPORT: OPEN -> IN_PROGRESS -> RESOLVED -> CLOSED | REJECTED | (RESOLVED -> IN_PROGRESS nếu cần xử lý lại)
 * 4. MAINTENANCE: SCHEDULED -> DOING -> DONE | POSTPONED | (POSTPONED -> SCHEDULED/DOING)
 * 5. EMERGENCY: URGENT -> IN_PROGRESS -> RESOLVED | ESCALATED | (ESCALATED -> IN_PROGRESS)
 * 6. APPROVAL STEP: PENDING_APPROVAL, APPROVED (legacy)
 */
public enum TaskStatus {
    // Trạng thái chung
    TODO,
    CONFIRMED,
    DOING,
    REVIEW,
    PENDING_REVIEW,
    IN_REVIEW,
    REVISION_REQUIRED,
    DONE,
    CANCELLED,

    // Trạng thái SUPPORT (Ticket hỗ trợ)
    OPEN,
    IN_PROGRESS,
    RESOLVED,
    CLOSED,
    REJECTED,

    // Trạng thái MAINTENANCE (Bảo trì)
    SCHEDULED,
    POSTPONED,

    // Trạng thái EMERGENCY (Khẩn cấp)
    URGENT,
    ESCALATED,

    // Trạng thái APPROVAL (Quy trình duyệt)
    PENDING_APPROVAL,
    APPROVED,
    RETURNED,
    ON_HOLD
}

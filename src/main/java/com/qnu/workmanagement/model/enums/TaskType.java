package com.qnu.workmanagement.model.enums;

/**
 * Enum phân loại công việc theo nghiệp vụ hệ thống:
 * - NORMAL: Công việc thường ngày
 * - DOCUMENT_PROCESSING: Xử lý văn bản, hồ sơ, học liệu
 * - SUPPORT: Hỗ trợ kỹ thuật (Ticket)
 * - MAINTENANCE: Bảo trì định kỳ
 * - EMERGENCY: Sự cố khẩn cấp
 */
public enum TaskType {
    NORMAL,
    DOCUMENT_PROCESSING,
    SUPPORT,
    MAINTENANCE,
    EMERGENCY
}

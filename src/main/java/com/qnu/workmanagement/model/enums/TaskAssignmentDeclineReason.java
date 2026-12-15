package com.qnu.workmanagement.model.enums;

public enum TaskAssignmentDeclineReason {
    OVERLOADED("Quá tải công việc"),
    SKILL_MISMATCH("Không phù hợp chuyên môn"),
    MISSING_INPUT("Thiếu tài liệu đầu vào"),
    OTHER("Lý do khác");

    private final String label;

    TaskAssignmentDeclineReason(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}

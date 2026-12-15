package com.qnu.workmanagement.dto.response;

import java.util.Map;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class TaskTypeOutcomeReportDTO {
    private long total;
    private long completed;
    private long overdue;
    private Map<String, Long> byStatus;
}

package com.qnu.workmanagement.dto.response;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class TaskIssueStatisticsDTO {
    private long total;
    private long open;
    private long inProgress;
    private long resolved;
    private double averageResolutionHours;
    private List<String> frequentCauses;
    private List<String> appliedCorrectiveActions;
}

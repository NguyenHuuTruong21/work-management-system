package com.qnu.workmanagement.dto.response;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class TicketRatingDTO {
    private Long id;
    private Long taskId;
    private Integer rating;
    private String feedback;
    private Long ratedById;
    private String ratedByName;
    private LocalDateTime createdAt;
}

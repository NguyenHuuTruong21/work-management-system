package com.qnu.workmanagement.controller;

import com.qnu.workmanagement.dto.request.TicketRatingRequest;
import com.qnu.workmanagement.dto.response.ApiResponse;
import com.qnu.workmanagement.dto.response.TicketRatingDTO;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.service.TicketRatingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tickets/{taskId}/ratings")
@RequiredArgsConstructor
public class TicketRatingController {
    private final TicketRatingService ratingService;

    @PostMapping
    public ResponseEntity<ApiResponse<TicketRatingDTO>> rate(
            @PathVariable Long taskId,
            @Valid @RequestBody TicketRatingRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(ratingService.create(taskId, request, userId, Role.valueOf(role))));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<TicketRatingDTO>>> getByTask(@PathVariable Long taskId,
            @RequestAttribute("userId") Long userId, @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                ratingService.getByTask(taskId, userId, Role.valueOf(role))));
    }
}

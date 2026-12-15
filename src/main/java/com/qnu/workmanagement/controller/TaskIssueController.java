package com.qnu.workmanagement.controller;

import com.qnu.workmanagement.dto.request.TaskIssueRequest;
import com.qnu.workmanagement.dto.response.ApiResponse;
import com.qnu.workmanagement.dto.response.TaskIssueDTO;
import com.qnu.workmanagement.dto.response.TaskIssueStatisticsDTO;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.service.TaskIssueService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/issues")
@RequiredArgsConstructor
public class TaskIssueController {
    private final TaskIssueService issueService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<TaskIssueDTO>>> getAll(
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(issueService.getAll(userId, Role.valueOf(role))));
    }

    @GetMapping("/statistics")
    public ResponseEntity<ApiResponse<TaskIssueStatisticsDTO>> getStatistics(
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(issueService.getStatistics(userId, Role.valueOf(role))));
    }

    @GetMapping("/task/{taskId}")
    public ResponseEntity<ApiResponse<List<TaskIssueDTO>>> getByTask(
            @PathVariable Long taskId,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(issueService.getByTask(taskId, userId, Role.valueOf(role))));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<TaskIssueDTO>> create(
            @Valid @RequestBody TaskIssueRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(issueService.create(request, userId, Role.valueOf(role))));
    }

    @PutMapping("/{issueId}")
    public ResponseEntity<ApiResponse<TaskIssueDTO>> update(
            @PathVariable Long issueId,
            @Valid @RequestBody TaskIssueRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(issueService.update(issueId, request, userId, Role.valueOf(role))));
    }
}

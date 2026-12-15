package com.qnu.workmanagement.controller;

import com.qnu.workmanagement.dto.response.ApiResponse;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/overview")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'DIRECTOR', 'STAFF', 'REVIEWER')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> overview(
            @RequestAttribute("userId") Long userId, @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                dashboardService.getOverview(userId, Role.valueOf(role))));
    }

    @GetMapping("/tasks-by-status")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'DIRECTOR', 'STAFF', 'REVIEWER')")
    public ResponseEntity<ApiResponse<Map<String, Long>>> tasksByStatus(
            @RequestAttribute("userId") Long userId, @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                dashboardService.getTasksByStatus(userId, Role.valueOf(role))));
    }

    @GetMapping("/tasks-by-priority")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'DIRECTOR', 'STAFF', 'REVIEWER')")
    public ResponseEntity<ApiResponse<Map<String, Long>>> tasksByPriority(
            @RequestAttribute("userId") Long userId, @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                dashboardService.getTasksByPriority(userId, Role.valueOf(role))));
    }

    @GetMapping("/monthly-stats")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'DIRECTOR', 'STAFF', 'REVIEWER')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> monthlyStats(
            @RequestParam(defaultValue = "2026") int year,
            @RequestAttribute("userId") Long userId, @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                dashboardService.getMonthlyStats(year, userId, Role.valueOf(role))));
    }

    @GetMapping("/structure")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'DIRECTOR')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> workStructure(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @RequestParam(required = false) String department,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                dashboardService.getWorkStructure(userId, Role.valueOf(role), from, to, department)));
    }

    @GetMapping("/top-performers")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'DIRECTOR')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> topPerformers(
            @RequestParam(defaultValue = "5") int limit,
            @RequestAttribute("userId") Long userId, @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                dashboardService.getTopPerformers(limit, userId, Role.valueOf(role))));
    }
}

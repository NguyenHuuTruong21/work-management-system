package com.qnu.workmanagement.controller;

import com.qnu.workmanagement.dto.response.ApiResponse;
import com.qnu.workmanagement.dto.response.TaskTypeOutcomeReportDTO;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER')")
public class ReportController {

        private final ReportService reportService;

        @GetMapping("/users")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER')")
        public ResponseEntity<ApiResponse<List<Map<String, Object>>>> performanceUsers(
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getPerformanceUsers(callerId, Role.valueOf(role))));
        }

        @GetMapping("/workload")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER')")
        public ResponseEntity<ApiResponse<List<Map<String, Object>>>> workload(
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
                        @RequestParam(required = false) String department,
                        @RequestParam(required = false) TaskType taskType,
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getWorkloadReport(from, to, department, taskType,
                                                callerId, Role.valueOf(role))));
        }

        @GetMapping("/tasks")
        public ResponseEntity<ApiResponse<Map<String, Object>>> taskReport(
                        @RequestParam(required = false) Long userId,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getTaskReport(userId, from, to, callerId, Role.valueOf(role))));
        }

        @GetMapping("/performance/{userId}")
        @PreAuthorize("hasAnyRole('DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER')")
        public ResponseEntity<ApiResponse<Map<String, Object>>> performance(
                        @PathVariable Long userId,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getPerformanceReport(userId, from, to, callerId, Role.valueOf(role))));
        }

        @GetMapping("/sla")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER')")
        public ResponseEntity<ApiResponse<Map<String, Object>>> sla(
                        @RequestParam(required = false) Long userId,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getSLAReport(from, to, userId, callerId, Role.valueOf(role))));
        }

        @GetMapping("/task-types")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER')")
        public ResponseEntity<ApiResponse<Map<String, Long>>> taskTypes(
                        @RequestAttribute("userId") Long callerId, @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getTaskTypeReport(callerId, Role.valueOf(role))));
        }

        @GetMapping("/task-types/outcomes")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER')")
        public ResponseEntity<ApiResponse<Map<String, TaskTypeOutcomeReportDTO>>> taskTypeOutcomes(
                        @RequestAttribute("userId") Long callerId, @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getTaskTypeOutcomeReport(callerId, Role.valueOf(role))));
        }

        @GetMapping("/support")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER')")
        public ResponseEntity<ApiResponse<Map<String, Object>>> support(
                        @RequestAttribute("userId") Long callerId, @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getSupportReport(callerId, Role.valueOf(role))));
        }

        @GetMapping("/ticket-issue-analysis")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER')")
        public ResponseEntity<ApiResponse<Map<String, Object>>> ticketIssueAnalysis(
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
                        @RequestParam(required = false) String department,
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getTicketIssueAnalysis(from, to, department,
                                                callerId, Role.valueOf(role))));
        }

        @GetMapping("/departments")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER')")
        public ResponseEntity<ApiResponse<List<Map<String, Object>>>> departments(
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getDepartmentReport(from, to, callerId, Role.valueOf(role))));
        }

        @GetMapping("/progress-analysis")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER')")
        public ResponseEntity<ApiResponse<Map<String, Object>>> progressAnalysis(
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
                        @RequestParam(required = false) String department,
                        @RequestParam(required = false) TaskType taskType,
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getProgressAnalysis(from, to, department, taskType, callerId,
                                                Role.valueOf(role))));
        }

        @GetMapping("/time-series")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER')")
        public ResponseEntity<ApiResponse<List<Map<String, Object>>>> timeSeries(
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
                        @RequestParam(defaultValue = "month") String granularity,
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                return ResponseEntity.ok(ApiResponse.success(
                                reportService.getTimeSeriesReport(from, to, granularity, callerId, Role.valueOf(role))));
        }

        @GetMapping("/formulas")
        public ResponseEntity<ApiResponse<Map<String, String>>> formulas() {
                return ResponseEntity.ok(ApiResponse.success(reportService.getFormulaDefinitions()));
        }

        @GetMapping("/export/csv")
        @PreAuthorize("hasAnyRole('ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER')")
        public ResponseEntity<byte[]> exportCsv(
                        @RequestParam String type,
                        @RequestParam(required = false) Long userId,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
                        @RequestParam(required = false) String department,
                        @RequestParam(required = false) TaskType taskType,
                        @RequestParam(defaultValue = "month") String granularity,
                        @RequestAttribute("userId") Long callerId,
                        @RequestAttribute("role") String role) {
                Role callerRole = Role.valueOf(role);
                Object reportData = switch (type) {
                        case "sla" -> reportService.getSLAReport(from, to, userId, callerId, callerRole);
                        case "performance" -> userId == null ? Map.of()
                                        : reportService.getPerformanceReport(userId, from, to, callerId, callerRole);
                        case "task-types" -> reportService.getTaskTypeOutcomeReport(callerId, callerRole);
                        case "support" -> reportService.getSupportReport(callerId, callerRole);
                        case "ticket-issue" -> reportService.getTicketIssueAnalysis(from, to, department,
                                        callerId, callerRole);
                        case "workload" -> reportService.getWorkloadReport(from, to, department, taskType,
                                        callerId, callerRole);
                        case "departments" -> reportService.getDepartmentReport(from, to, callerId, callerRole);
                        case "time-series" -> reportService.getTimeSeriesReport(from, to, granularity,
                                        callerId, callerRole);
                        case "progress" -> reportService.getProgressAnalysis(from, to, department, taskType,
                                        callerId, callerRole);
                        default -> reportService.getTaskReport(userId, from, to, callerId, callerRole);
                };

                String csv = buildCsv(type, from, to, department, taskType, granularity, reportData);
                String fileName = "bao-cao-" + type + "-" + java.time.LocalDate.now()
                                + ".csv";
                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(new MediaType("text", "csv", StandardCharsets.UTF_8));
                headers.set(HttpHeaders.CONTENT_DISPOSITION,
                                "attachment; filename=\"" + fileName + "\"");
                return ResponseEntity.ok().headers(headers)
                                .body(csv.getBytes(StandardCharsets.UTF_8));
        }

        private String buildCsv(String type, LocalDateTime from, LocalDateTime to,
                        String department, TaskType taskType, String granularity, Object reportData) {
                List<List<String>> rows = new ArrayList<>();
                rows.add(List.of("Báo cáo", type));
                rows.add(List.of("Thời điểm xuất", LocalDateTime.now().toString()));
                rows.add(List.of("Từ", from == null ? "" : from.toString()));
                rows.add(List.of("Đến", to == null ? "" : to.toString()));
                rows.add(List.of("Bộ phận", department == null ? "" : department));
                rows.add(List.of("Loại công việc", taskType == null ? "" : taskType.name()));
                rows.add(List.of("Chu kỳ", granularity));
                rows.add(List.of());

                if (reportData instanceof Map<?, ?> map) {
                        if (map.values().stream().anyMatch(value -> value instanceof Map)
                                        || map.values().stream().anyMatch(value -> value instanceof Iterable)) {
                                rows.add(List.of("Nhóm", "Chỉ số", "Giá trị"));
                                flattenMap(map, "Tổng hợp", rows);
                        } else {
                                rows.add(List.of("Chỉ số", "Giá trị"));
                                map.forEach((key, value) -> rows.add(List.of(
                                                String.valueOf(key), scalar(value))));
                        }
                } else if (reportData instanceof Iterable<?> iterable) {
                        List<Map<String, Object>> items = new ArrayList<>();
                        iterable.forEach(item -> {
                                if (item instanceof Map<?, ?> map) {
                                        Map<String, Object> copy = new LinkedHashMap<>();
                                        map.forEach((key, value) -> copy.put(String.valueOf(key),
                                                        value instanceof Enum<?> enumValue
                                                                        ? enumValue.name()
                                                                        : value));
                                        items.add(copy);
                                }
                        });
                        if (!items.isEmpty()) {
                                List<String> headers = new ArrayList<>(items.get(0).keySet());
                                rows.add(headers);
                                for (Map<String, Object> item : items) {
                                        List<String> row = new ArrayList<>();
                                        for (String header : headers) {
                                                row.add(scalar(item.get(header)));
                                        }
                                        rows.add(row);
                                }
                        }
                }
                return rows.stream()
                                .map(row -> row.stream()
                                                .map(this::escapeCsv)
                                                .reduce((left, right) -> left + "," + right)
                                                .orElse(""))
                                .reduce((left, right) -> left + "\r\n" + right)
                                .orElse("");
        }

        private void flattenMap(Map<?, ?> map, String group, List<List<String>> rows) {
                map.forEach((key, value) -> {
                        if (value instanceof Map<?, ?> nested) {
                                nested.forEach((nestedKey, nestedValue) ->
                                                rows.add(List.of(group, String.valueOf(key) + "." +
                                                                String.valueOf(nestedKey),
                                                                scalar(nestedValue))));
                        } else if (value instanceof Iterable<?> iterable) {
                                rows.add(List.of(group, String.valueOf(key), "Danh sách"));
                                iterable.forEach(item -> rows.add(List.of(
                                                group,
                                                String.valueOf(key),
                                                scalar(item))));
                        } else {
                                rows.add(List.of(group, String.valueOf(key), scalar(value)));
                        }
                });
        }

        private String scalar(Object value) {
                if (value == null) return "";
                if (value instanceof Map || value instanceof Iterable) return "";
                if (value instanceof Number number) return number.toString();
                if (value instanceof Boolean bool) return bool.toString();
                if (value instanceof Enum<?> enumValue) return enumValue.name();
                return String.valueOf(value);
        }

        private String escapeCsv(String value) {
                String escaped = value == null ? "" : value.replace("\"", "\"\"");
                return "\"" + escaped + "\"";
        }
}

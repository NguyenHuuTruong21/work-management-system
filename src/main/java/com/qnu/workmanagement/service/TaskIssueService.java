package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.TaskIssueRequest;
import com.qnu.workmanagement.dto.response.TaskIssueDTO;
import com.qnu.workmanagement.dto.response.TaskIssueStatisticsDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.TaskIssue;
import com.qnu.workmanagement.model.entity.TaskLessonLearned;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskIssueImpact;
import com.qnu.workmanagement.model.enums.TaskIssueStatus;
import com.qnu.workmanagement.repository.TaskIssueRepository;
import com.qnu.workmanagement.repository.TaskLessonLearnedRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class TaskIssueService {
    private final TaskIssueRepository issueRepository;
    private final TaskLessonLearnedRepository lessonRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final TaskAccessService taskAccessService;

    @Transactional(readOnly = true)
    public List<TaskIssueDTO> getAll(Long userId, Role role) {
        return issueRepository.findAllByOrderByDiscoveredAtDesc().stream()
                .filter(issue -> taskAccessService.canView(issue.getTask(), userId, role))
                .map(this::toDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TaskIssueDTO> getByTask(Long taskId, Long userId, Role role) {
        Task task = getTask(taskId);
        taskAccessService.assertCanView(task, userId, role);
        return issueRepository.findByTaskIdOrderByDiscoveredAtDesc(taskId).stream()
                .map(this::toDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public TaskIssueStatisticsDTO getStatistics(Long userId, Role role) {
        List<TaskIssue> issues = issueRepository.findAllByOrderByDiscoveredAtDesc().stream()
                .filter(issue -> taskAccessService.canView(issue.getTask(), userId, role))
                .toList();
        double averageResolutionHours = issues.stream()
                .filter(issue -> issue.getResolvedAt() != null)
                .mapToLong(issue -> Math.max(0, Duration.between(issue.getDiscoveredAt(), issue.getResolvedAt()).toMinutes()))
                .average()
                .orElse(0) / 60.0;
        List<String> frequentCauses = mostCommon(issues.stream()
                .map(TaskIssue::getRootCause)
                .filter(TaskIssueService::hasText));
        List<String> correctiveActions = mostCommon(issues.stream()
                .map(TaskIssue::getCorrectiveAction)
                .filter(TaskIssueService::hasText));
        return TaskIssueStatisticsDTO.builder()
                .total(issues.size())
                .open(issues.stream().filter(issue -> issue.getStatus() == TaskIssueStatus.OPEN).count())
                .inProgress(issues.stream().filter(issue -> issue.getStatus() == TaskIssueStatus.IN_PROGRESS).count())
                .resolved(issues.stream().filter(issue -> issue.getStatus() == TaskIssueStatus.RESOLVED
                        || issue.getStatus() == TaskIssueStatus.CLOSED).count())
                .averageResolutionHours(Math.round(averageResolutionHours * 10.0) / 10.0)
                .frequentCauses(frequentCauses)
                .appliedCorrectiveActions(correctiveActions)
                .build();
    }

    @Transactional
    public TaskIssueDTO create(TaskIssueRequest request, Long userId, Role role) {
        Task task = getTask(request.getTaskId());
        taskAccessService.assertCanInteractWithTask(task, userId, role);
        User reporter = getUser(userId, "Không tìm thấy người ghi nhận");
        TaskIssue issue = TaskIssue.builder()
                .task(task)
                .reportedBy(reporter)
                .build();
        applyRequest(issue, request);
        issue = issueRepository.save(issue);
        saveLesson(issue, request);
        return toDTO(issue);
    }

    @Transactional
    public TaskIssueDTO update(Long issueId, TaskIssueRequest request, Long userId, Role role) {
        TaskIssue issue = getIssue(issueId);
        taskAccessService.assertCanInteractWithTask(issue.getTask(), userId, role);
        if (!issue.getTask().getId().equals(request.getTaskId())) {
            throw new BusinessException("Không thể chuyển vấn đề sang công việc khác");
        }
        applyRequest(issue, request);
        issue = issueRepository.save(issue);
        saveLesson(issue, request);
        return toDTO(issue);
    }

    private void applyRequest(TaskIssue issue, TaskIssueRequest request) {
        issue.setTitle(request.getTitle().trim());
        issue.setDescription(request.getDescription().trim());
        issue.setDiscoveredAt(request.getDiscoveredAt() != null
                ? request.getDiscoveredAt()
                : issue.getDiscoveredAt() != null ? issue.getDiscoveredAt() : LocalDateTime.now());
        issue.setImpactLevel(request.getImpactLevel() != null ? request.getImpactLevel()
                : issue.getImpactLevel() != null ? issue.getImpactLevel() : TaskIssueImpact.MEDIUM);
        issue.setStatus(request.getStatus() != null ? request.getStatus()
                : issue.getStatus() != null ? issue.getStatus() : TaskIssueStatus.OPEN);
        if (issue.getStatus() == TaskIssueStatus.CLOSED && !hasText(request.getResolutionResult())) {
            throw new BusinessException("Cần nhập kết quả xử lý trước khi đóng vấn đề");
        }
        issue.setRootCause(request.getRootCause());
        issue.setRelatedProcess(request.getRelatedProcess());
        issue.setRelatedInformation(request.getRelatedInformation());
        issue.setProgressImpact(request.getProgressImpact());
        issue.setResultImpact(request.getResultImpact());
        issue.setCorrectiveAction(request.getCorrectiveAction());
        issue.setResolvedAt(request.getResolvedAt());
        issue.setResolutionResult(request.getResolutionResult());
        issue.setEvidenceUrl(request.getEvidenceUrl());
        if (issue.getStatus() == TaskIssueStatus.RESOLVED || issue.getStatus() == TaskIssueStatus.CLOSED) {
            if (issue.getResolvedAt() == null) {
                issue.setResolvedAt(LocalDateTime.now());
            }
        } else {
            issue.setResolvedAt(null);
        }
        issue.setAssignedTo(request.getAssignedToId() == null ? null
                : getUser(request.getAssignedToId(), "Không tìm thấy người chịu trách nhiệm khắc phục"));
    }

    private void saveLesson(TaskIssue issue, TaskIssueRequest request) {
        if (!hasText(request.getLesson())) {
            lessonRepository.findByIssueId(issue.getId()).ifPresent(lessonRepository::delete);
            return;
        }
        TaskLessonLearned lesson = lessonRepository.findByIssueId(issue.getId())
                .orElseGet(() -> TaskLessonLearned.builder().issue(issue).build());
        lesson.setLesson(request.getLesson().trim());
        lesson.setPreventionMeasure(request.getPreventionMeasure());
        lesson.setProcessImprovement(request.getProcessImprovement());
        lesson.setApplicableScope(request.getApplicableScope());
        lessonRepository.save(lesson);
    }

    private TaskIssueDTO toDTO(TaskIssue issue) {
        TaskIssueDTO dto = new TaskIssueDTO();
        dto.setId(issue.getId());
        dto.setTaskId(issue.getTask().getId());
        dto.setTaskCode(issue.getTask().getCode());
        dto.setTaskTitle(issue.getTask().getTitle());
        dto.setTitle(issue.getTitle());
        dto.setDescription(issue.getDescription());
        dto.setReportedById(issue.getReportedBy().getId());
        dto.setReportedByName(issue.getReportedBy().getFullName());
        dto.setAssignedToId(issue.getAssignedTo() != null ? issue.getAssignedTo().getId() : null);
        dto.setAssignedToName(issue.getAssignedTo() != null ? issue.getAssignedTo().getFullName() : null);
        dto.setDiscoveredAt(issue.getDiscoveredAt());
        dto.setImpactLevel(issue.getImpactLevel());
        dto.setStatus(issue.getStatus());
        dto.setRootCause(issue.getRootCause());
        dto.setRelatedProcess(issue.getRelatedProcess());
        dto.setRelatedInformation(issue.getRelatedInformation());
        dto.setProgressImpact(issue.getProgressImpact());
        dto.setResultImpact(issue.getResultImpact());
        dto.setCorrectiveAction(issue.getCorrectiveAction());
        dto.setResolvedAt(issue.getResolvedAt());
        dto.setResolutionResult(issue.getResolutionResult());
        dto.setEvidenceUrl(issue.getEvidenceUrl());
        dto.setCreatedAt(issue.getCreatedAt());
        dto.setUpdatedAt(issue.getUpdatedAt());
        lessonRepository.findByIssueId(issue.getId()).ifPresent(lesson -> {
            dto.setLesson(lesson.getLesson());
            dto.setPreventionMeasure(lesson.getPreventionMeasure());
            dto.setProcessImprovement(lesson.getProcessImprovement());
            dto.setApplicableScope(lesson.getApplicableScope());
        });
        return dto;
    }

    private List<String> mostCommon(Stream<String> values) {
        Map<String, Long> counts = new HashMap<>();
        Map<String, String> labels = new HashMap<>();
        values.map(String::trim)
                .filter(value -> !value.isEmpty())
                .forEach(value -> {
                    String normalized = value.toLowerCase(Locale.ROOT);
                    counts.merge(normalized, 1L, Long::sum);
                    labels.putIfAbsent(normalized, value);
                });
        return counts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder()))
                .limit(5)
                .map(entry -> labels.get(entry.getKey()))
                .toList();
    }

    private Task getTask(Long taskId) {
        return taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy công việc"));
    }

    private TaskIssue getIssue(Long issueId) {
        return issueRepository.findById(issueId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy vấn đề"));
    }

    private User getUser(Long id, String errorMessage) {
        return userRepository.findById(id)
                .orElseThrow(() -> new BusinessException(errorMessage));
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}

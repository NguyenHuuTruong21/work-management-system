package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.CommentRequest;
import com.qnu.workmanagement.dto.response.CommentDTO;
import com.qnu.workmanagement.dto.response.MentionableUserDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Comment;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.repository.CommentRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class CommentService {

    private final CommentRepository commentRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final TaskAccessService taskAccessService;
    private final ModelMapper modelMapper;
    private final TaskHistoryService taskHistoryService;

    @Transactional(readOnly = true)
    public List<MentionableUserDTO> searchMentionableUsers(Long taskId, Long userId, Role role, String query) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy task"));
        taskAccessService.assertCanView(task, userId, role);
        String normalizedQuery = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        if (normalizedQuery.isEmpty()) {
            return List.of();
        }

        Map<Long, User> participants = getTaskParticipants(task).stream()
                .collect(Collectors.toMap(User::getId, candidate -> candidate, (first, ignored) -> first,
                        LinkedHashMap::new));
        return participants.values().stream()
                .filter(candidate -> !candidate.getId().equals(userId))
                .filter(candidate -> Boolean.TRUE.equals(candidate.getIsActive()))
                .filter(candidate -> candidate.getFullName().toLowerCase(Locale.ROOT).contains(normalizedQuery)
                        || (candidate.getUsername() != null
                                && candidate.getUsername().toLowerCase(Locale.ROOT).contains(normalizedQuery)))
                .filter(candidate -> taskAccessService.canView(task, candidate.getId(), candidate.getRole()))
                .sorted((first, second) -> first.getFullName().compareToIgnoreCase(second.getFullName()))
                .limit(10)
                .map(this::toMentionableUserDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<CommentDTO> getByTask(Long taskId, Long userId, Role role, String search) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy task"));
        taskAccessService.assertCanView(task, userId, role);
        String query = search == null ? "" : search.trim();
        List<Comment> comments = query.isEmpty()
                ? commentRepository.findByTaskIdOrderByCreatedAtAsc(taskId)
                : commentRepository.findByTaskIdAndDeletedFalseAndContentContainingIgnoreCaseOrderByCreatedAtAsc(
                        taskId, query);
        return comments.stream()
                .sorted((first, second) -> Boolean.compare(second.isPinned(), first.isPinned()))
                .map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional
    public CommentDTO create(Long taskId, CommentRequest request, Long userId, Role role) {
        taskAccessService.assertCanContributeToTask(role);
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy task"));
        taskAccessService.assertCanInteractWithTask(task, userId, role);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy user"));
        Set<User> mentionedUsers = resolveMentionedUsers(task, request.getMentionedUserIds(), userId);

        Comment parentComment = null;
        if (request.getParentCommentId() != null) {
            parentComment = commentRepository.findById(request.getParentCommentId())
                    .orElseThrow(() -> new BusinessException("Không tìm thấy bình luận được trả lời"));
            if (!taskId.equals(parentComment.getTask().getId())) {
                throw new BusinessException("Bình luận được trả lời không thuộc công việc này");
            }
            if (parentComment.getParentComment() != null) {
                throw new BusinessException("Chỉ hỗ trợ trả lời bình luận gốc");
            }
        }

        Comment comment = Comment.builder()
                .content(request.getContent())
                .task(task)
                .user(user)
                .parentComment(parentComment)
                .mentions(mentionedUsers)
                .build();

        Comment saved = commentRepository.save(comment);
        taskHistoryService.recordEvent(task, user, "COMMENT_ADDED", "Bình luận: " + request.getContent());

        Set<Long> notificationRecipientIds = new LinkedHashSet<>();
        if (task.getAssignee() != null && !task.getAssignee().getId().equals(userId)) {
            notificationRecipientIds.add(task.getAssignee().getId());
        }

        if (task.getCreator() != null && !task.getCreator().getId().equals(userId)) {
            notificationRecipientIds.add(task.getCreator().getId());
        }
        if (task.getWatchers() != null) {
            task.getWatchers().stream()
                    .filter(watcher -> !watcher.getId().equals(userId))
                    .map(User::getId)
                    .forEach(notificationRecipientIds::add);
        }

        if (parentComment != null && !parentComment.getUser().getId().equals(userId)) {
            notificationRecipientIds.add(parentComment.getUser().getId());
        }

        Set<Long> mentionedUserIds = mentionedUsers.stream()
                .map(User::getId)
                .collect(Collectors.toSet());
        notificationRecipientIds.addAll(mentionedUserIds);
        for (Long recipientId : notificationRecipientIds) {
            if (mentionedUserIds.contains(recipientId)) {
                notificationService.send(
                        recipientId,
                        "Bạn được nhắc đến trong bình luận",
                        user.getFullName() + ": " + request.getContent(),
                        NotificationType.COMMENT_MENTIONED,
                        taskId, "Task");
                continue;
            }
            boolean isRepliedCommentAuthor = parentComment != null
                    && parentComment.getUser().getId().equals(recipientId);
            notificationService.send(
                    recipientId,
                    isRepliedCommentAuthor
                            ? "Có trả lời bình luận của bạn"
                            : "Bình luận mới trong task",
                    user.getFullName() + ": " + request.getContent(),
                    NotificationType.COMMENT_ADDED,
                    taskId, "Task");
        }

        return toDTO(saved);
    }

    @Transactional
    public CommentDTO pin(Long id, Long userId, Role role) {
        taskAccessService.assertCanContributeToTask(role);
        Comment comment = commentRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy comment"));
        Task task = comment.getTask();
        taskAccessService.assertCanInteractWithTask(task, userId, role);
        if (comment.isDeleted()) {
            throw new BusinessException("Không thể ghim bình luận đã xóa");
        }
        boolean hasPinAuthority = role == Role.MANAGER || role == Role.DIRECTOR
                || (task.getCreator() != null && task.getCreator().getId().equals(userId))
                || (task.getSupervisor() != null && task.getSupervisor().getId().equals(userId));
        if (!hasPinAuthority) {
            throw new BusinessException("Bạn không có quyền ghim bình luận");
        }

        commentRepository.findByTaskIdAndPinnedTrue(task.getId()).forEach(existing -> {
            if (!existing.getId().equals(comment.getId()) && !existing.isDeleted()) {
                existing.setPinned(false);
                existing.setUnpinnedAt(LocalDateTime.now());
                commentRepository.save(existing);
            }
        });
        User pinnedBy = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy user"));
        comment.setPinned(true);
        comment.setPinnedBy(pinnedBy);
        comment.setPinnedAt(LocalDateTime.now());
        comment.setUnpinnedAt(null);
        return toDTO(commentRepository.save(comment));
    }

    @Transactional
    public CommentDTO unpin(Long id, Long userId, Role role) {
        taskAccessService.assertCanContributeToTask(role);
        Comment comment = commentRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy comment"));
        Task task = comment.getTask();
        taskAccessService.assertCanInteractWithTask(task, userId, role);
        boolean hasPinAuthority = role == Role.MANAGER || role == Role.DIRECTOR
                || (task.getCreator() != null && task.getCreator().getId().equals(userId))
                || (task.getSupervisor() != null && task.getSupervisor().getId().equals(userId));
        if (!hasPinAuthority) {
            throw new BusinessException("Bạn không có quyền bỏ ghim bình luận");
        }
        if (!comment.isPinned()) {
            return toDTO(comment);
        }
        comment.setPinned(false);
        comment.setUnpinnedAt(LocalDateTime.now());
        return toDTO(commentRepository.save(comment));
    }

    @Transactional
    public CommentDTO update(Long id, CommentRequest request, Long userId, Role role) {
        taskAccessService.assertCanContributeToTask(role);
        Comment comment = commentRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy comment"));
        taskAccessService.assertCanInteractWithTask(comment.getTask(), userId, role);
        if (comment.isDeleted()) {
            throw new BusinessException("Không thể sửa bình luận đã xóa");
        }
        if (!comment.getUser().getId().equals(userId)) {
            throw new BusinessException("Bạn không có quyền sửa comment này");
        }

        if (request.getMentionedUserIds() != null) {
            comment.setMentions(resolveMentionedUsers(comment.getTask(), request.getMentionedUserIds(), userId));
        }
        String previousContent = comment.getContent();
        comment.setContent(request.getContent());
        comment.setEdited(true);
        Comment saved = commentRepository.save(comment);
        taskHistoryService.recordEvent(comment.getTask(), comment.getUser(), "COMMENT_UPDATED",
                "Bình luận được sửa: " + previousContent + " -> " + request.getContent());
        return toDTO(saved);
    }

    @Transactional
    public void delete(Long id, Long userId, Role role) {
        taskAccessService.assertCanContributeToTask(role);
        Comment comment = commentRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy comment"));
        taskAccessService.assertCanInteractWithTask(comment.getTask(), userId, role);
        if (!comment.getUser().getId().equals(userId)) {
            throw new BusinessException("Bạn không có quyền xóa comment này");
        }
        comment.setDeleted(true);
        if (comment.isPinned()) {
            comment.setPinned(false);
            comment.setUnpinnedAt(LocalDateTime.now());
        }
        commentRepository.save(comment);
        taskHistoryService.recordEvent(comment.getTask(), comment.getUser(), "COMMENT_DELETED",
                "Bình luận đã xóa: " + comment.getContent());
    }

    private CommentDTO toDTO(Comment c) {
        CommentDTO dto = modelMapper.map(c, CommentDTO.class);
        if (c.isDeleted()) {
            dto.setContent("Bình luận đã bị xóa");
        }
        dto.setTaskId(c.getTask().getId());
        dto.setUserId(c.getUser().getId());
        dto.setUserName(c.getUser().getFullName());
        dto.setUserAvatar(c.getUser().getAvatarUrl());
        dto.setDeleted(c.isDeleted());
        dto.setPinned(c.isPinned());
        if (c.getPinnedBy() != null) {
            dto.setPinnedById(c.getPinnedBy().getId());
            dto.setPinnedByName(c.getPinnedBy().getFullName());
        }
        dto.setPinnedAt(c.getPinnedAt());
        dto.setUnpinnedAt(c.getUnpinnedAt());
        dto.setMentionedUsers(c.getMentions().stream()
                .map(this::toMentionableUserDTO)
                .collect(Collectors.toList()));
        if (c.getParentComment() != null) {
            dto.setParentCommentId(c.getParentComment().getId());
            dto.setParentCommentUserName(c.getParentComment().getUser().getFullName());
            dto.setParentCommentContent(c.getParentComment().isDeleted()
                    ? "Bình luận đã bị xóa"
                    : c.getParentComment().getContent());
        }
        return dto;
    }

    private Set<User> resolveMentionedUsers(Task task, Collection<Long> mentionedUserIds, Long authorId) {
        if (mentionedUserIds == null || mentionedUserIds.isEmpty()) {
            return new LinkedHashSet<>();
        }
        Map<Long, User> participants = getTaskParticipants(task).stream()
                .collect(Collectors.toMap(User::getId, user -> user, (first, ignored) -> first, LinkedHashMap::new));
        Set<User> mentions = new LinkedHashSet<>();
        for (Long mentionedUserId : mentionedUserIds) {
            User mentionedUser = participants.get(mentionedUserId);
            if (mentionedUser == null
                    || mentionedUser.getId().equals(authorId)
                    || !Boolean.TRUE.equals(mentionedUser.getIsActive())
                    || !taskAccessService.canView(task, mentionedUser.getId(), mentionedUser.getRole())) {
                throw new BusinessException("Chỉ có thể nhắc người đang tham gia và có quyền truy cập công việc");
            }
            mentions.add(mentionedUser);
        }
        return mentions;
    }

    private Set<User> getTaskParticipants(Task task) {
        Set<User> participants = new LinkedHashSet<>();
        if (task.getAssignee() != null) {
            participants.add(task.getAssignee());
        }
        if (task.getCreator() != null) {
            participants.add(task.getCreator());
        }
        if (task.getAssignedReviewer() != null) {
            participants.add(task.getAssignedReviewer());
        }
        if (task.getCollaborators() != null) {
            participants.addAll(task.getCollaborators());
        }
        return participants;
    }

    private MentionableUserDTO toMentionableUserDTO(User user) {
        MentionableUserDTO dto = new MentionableUserDTO();
        dto.setId(user.getId());
        dto.setUsername(user.getUsername());
        dto.setFullName(user.getFullName());
        dto.setAvatarUrl(user.getAvatarUrl());
        dto.setRole(user.getRole());
        dto.setDepartment(user.getDepartment());
        return dto;
    }
}

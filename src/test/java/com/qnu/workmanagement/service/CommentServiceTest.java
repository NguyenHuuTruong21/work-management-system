package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.CommentRequest;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Comment;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.repository.CommentRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.eq;

@ExtendWith(MockitoExtension.class)
class CommentServiceTest {

    @Mock private CommentRepository commentRepository;
    @Mock private TaskRepository taskRepository;
    @Mock private UserRepository userRepository;
    @Mock private NotificationService notificationService;
    @Mock private TaskAccessService taskAccessService;
    @Mock private TaskHistoryService taskHistoryService;

    private CommentService commentService;

    @BeforeEach
    void setUp() {
        commentService = new CommentService(commentRepository, taskRepository, userRepository,
                notificationService, taskAccessService, new ModelMapper(), taskHistoryService);
    }

    @Test
    void searchesWithinTaskAndKeepsChronologicalRepositoryOrdering() {
        Task task = Task.builder().id(10L).build();
        Comment comment = comment(1L, task, User.builder().id(2L).fullName("Staff").build());
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(commentRepository.findByTaskIdAndDeletedFalseAndContentContainingIgnoreCaseOrderByCreatedAtAsc(
                10L, "jwt")).thenReturn(List.of(comment));

        var result = commentService.getByTask(10L, 2L, Role.STAFF, "  jwt  ");

        assertEquals(1, result.size());
        verify(taskAccessService).assertCanView(task, 2L, Role.STAFF);
        verify(commentRepository)
                .findByTaskIdAndDeletedFalseAndContentContainingIgnoreCaseOrderByCreatedAtAsc(10L, "jwt");
    }

    @Test
    void createsReplyOnSameTask() {
        Task task = Task.builder().id(10L).build();
        User user = User.builder().id(2L).fullName("Staff").build();
        User parentAuthor = User.builder().id(3L).fullName("Manager").build();
        Comment parent = comment(1L, task, parentAuthor);
        CommentRequest request = new CommentRequest();
        request.setContent("Đã xử lý");
        request.setParentCommentId(1L);
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(userRepository.findById(2L)).thenReturn(Optional.of(user));
        when(commentRepository.findById(1L)).thenReturn(Optional.of(parent));
        when(commentRepository.save(any(Comment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = commentService.create(10L, request, 2L, Role.STAFF);

        assertEquals(1L, result.getParentCommentId());
        assertEquals("Manager", result.getParentCommentUserName());
        assertEquals("Comment", result.getParentCommentContent());
        verify(commentRepository).save(any(Comment.class));
        verify(taskHistoryService).recordEvent(task, user, "COMMENT_ADDED", "Bình luận: Đã xử lý");
        verify(notificationService).send(eq(3L), eq("Có trả lời bình luận của bạn"),
                eq("Staff: Đã xử lý"), any(), eq(10L), eq("Task"));
    }

    @Test
    void searchesOnlyAuthorizedActiveTaskParticipantsByName() {
        User visibleMember = User.builder().id(5L).fullName("Nguyen Van A")
                .role(Role.STAFF).isActive(true).build();
        User inaccessibleMember = User.builder().id(6L).fullName("Nguyen Van B")
                .role(Role.STAFF).isActive(true).build();
        Task task = Task.builder().id(10L).collaborators(Set.of(visibleMember, inaccessibleMember)).build();
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(taskAccessService.canView(task, 5L, Role.STAFF)).thenReturn(true);
        when(taskAccessService.canView(task, 6L, Role.STAFF)).thenReturn(false);

        var result = commentService.searchMentionableUsers(10L, 2L, Role.STAFF, "nguyen");

        assertEquals(1, result.size());
        assertEquals(5L, result.getFirst().getId());
        assertEquals("Nguyen Van A", result.getFirst().getFullName());
        verify(taskAccessService).assertCanView(task, 2L, Role.STAFF);
    }

    @Test
    void createsMentionAndSendsMentionNotification() {
        User author = User.builder().id(2L).fullName("Staff").build();
        User mentioned = User.builder().id(5L).fullName("Nguyen Van A")
                .role(Role.STAFF).isActive(true).build();
        Task task = Task.builder().id(10L).collaborators(Set.of(mentioned)).build();
        CommentRequest request = new CommentRequest();
        request.setContent("@Nguyen Van A vui lòng kiểm tra");
        request.setMentionedUserIds(List.of(5L));
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(userRepository.findById(2L)).thenReturn(Optional.of(author));
        when(taskAccessService.canView(task, 5L, Role.STAFF)).thenReturn(true);
        when(commentRepository.save(any(Comment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = commentService.create(10L, request, 2L, Role.STAFF);

        assertEquals(1, result.getMentionedUsers().size());
        assertEquals(5L, result.getMentionedUsers().getFirst().getId());
        verify(notificationService).send(eq(5L), eq("Bạn được nhắc đến trong bình luận"),
                eq("Staff: @Nguyen Van A vui lòng kiểm tra"),
                eq(com.qnu.workmanagement.model.enums.NotificationType.COMMENT_MENTIONED), eq(10L), eq("Task"));
    }

    @Test
    void refusesMentioningUserOutsideTaskParticipants() {
        Task task = Task.builder().id(10L).build();
        CommentRequest request = new CommentRequest();
        request.setContent("@Nguyen Van A");
        request.setMentionedUserIds(List.of(5L));
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(userRepository.findById(2L)).thenReturn(Optional.of(User.builder().id(2L).build()));

        assertThrows(BusinessException.class, () -> commentService.create(10L, request, 2L, Role.STAFF));
        verify(commentRepository, never()).save(any(Comment.class));
        verify(notificationService, never()).send(any(), any(), any(), any(), any(), any());
    }

    @Test
    void refusesReplyToAnotherReply() {
        Task task = Task.builder().id(10L).build();
        Comment root = comment(1L, task, User.builder().id(3L).build());
        Comment existingReply = comment(2L, task, User.builder().id(4L).build());
        existingReply.setParentComment(root);
        CommentRequest request = new CommentRequest();
        request.setContent("Nested reply");
        request.setParentCommentId(2L);
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(userRepository.findById(2L)).thenReturn(Optional.of(User.builder().id(2L).build()));
        when(commentRepository.findById(2L)).thenReturn(Optional.of(existingReply));

        assertThrows(BusinessException.class, () -> commentService.create(10L, request, 2L, Role.STAFF));
        verify(commentRepository, never()).save(any(Comment.class));
        verify(notificationService, never()).send(any(), any(), any(), any(), any(), any());
    }

    @Test
    void refusesReplyToCommentFromAnotherTask() {
        Task task = Task.builder().id(10L).build();
        Comment parent = comment(1L, Task.builder().id(11L).build(), User.builder().id(2L).build());
        CommentRequest request = new CommentRequest();
        request.setContent("Reply");
        request.setParentCommentId(1L);
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(userRepository.findById(2L)).thenReturn(Optional.of(User.builder().id(2L).build()));
        when(commentRepository.findById(1L)).thenReturn(Optional.of(parent));

        assertThrows(BusinessException.class, () -> commentService.create(10L, request, 2L, Role.STAFF));
        verify(commentRepository, never()).save(any(Comment.class));
    }

    @Test
    void softDeletesOwnCommentAndHidesItsContent() {
        Task task = Task.builder().id(10L).build();
        User author = User.builder().id(2L).fullName("Staff").build();
        Comment comment = comment(1L, task, author);
        comment.setContent("Private message");
        when(commentRepository.findById(1L)).thenReturn(Optional.of(comment));
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(commentRepository.findByTaskIdOrderByCreatedAtAsc(10L)).thenReturn(List.of(comment));

        commentService.delete(1L, 2L, Role.STAFF);
        var result = commentService.getByTask(10L, 2L, Role.STAFF, null).getFirst();

        assertTrue(comment.isDeleted());
        assertTrue(result.isDeleted());
        assertEquals("Bình luận đã bị xóa", result.getContent());
        verify(commentRepository).save(comment);
        verify(taskHistoryService).recordEvent(task, comment.getUser(), "COMMENT_DELETED",
                "Bình luận đã xóa: Private message");
        verify(commentRepository, never()).delete(comment);
    }

    @Test
    void updatesOwnCommentAndMarksItEdited() {
        Task task = Task.builder().id(10L).build();
        Comment comment = comment(1L, task, User.builder().id(2L).fullName("Staff").build());
        CommentRequest request = new CommentRequest();
        request.setContent("Updated comment");
        when(commentRepository.findById(1L)).thenReturn(Optional.of(comment));
        when(commentRepository.save(comment)).thenReturn(comment);

        var result = commentService.update(1L, request, 2L, Role.STAFF);

        assertEquals("Updated comment", result.getContent());
        assertTrue(result.isEdited());
        verify(taskAccessService).assertCanInteractWithTask(task, 2L, Role.STAFF);
        verify(commentRepository).save(comment);
        verify(taskHistoryService).recordEvent(task, comment.getUser(), "COMMENT_UPDATED",
                "Bình luận được sửa: Comment -> Updated comment");
    }

    @Test
    void refusesToUpdateAnotherUsersCommentEvenForManager() {
        Task task = Task.builder().id(10L).build();
        Comment comment = comment(1L, task, User.builder().id(2L).build());
        CommentRequest request = new CommentRequest();
        request.setContent("Changed by manager");
        when(commentRepository.findById(1L)).thenReturn(Optional.of(comment));

        assertThrows(BusinessException.class,
                () -> commentService.update(1L, request, 3L, Role.MANAGER));
        verify(commentRepository, never()).save(any(Comment.class));
    }

    private Comment comment(Long id, Task task, User user) {
        return Comment.builder()
                .id(id)
                .task(task)
                .user(user)
                .content("Comment")
                .build();
    }
}

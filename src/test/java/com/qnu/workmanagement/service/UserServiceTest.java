package com.qnu.workmanagement.service;

import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.repository.AttachmentRepository;
import com.qnu.workmanagement.repository.CommentRepository;
import com.qnu.workmanagement.repository.NotificationRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.TicketRatingRepository;
import com.qnu.workmanagement.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private CommentRepository commentRepository;

    @Mock
    private AttachmentRepository attachmentRepository;

    @Mock
    private TicketRatingRepository ticketRatingRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private FileStorageService fileStorageService;

    @InjectMocks
    private UserService userService;

    @Test
    void deleteSoftDeletesUserAndRemovesNotifications() {
        Long userId = 12L;
        User user = User.builder().id(userId).role(Role.STAFF).build();
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        userService.delete(userId);

        InOrder deletionOrder = inOrder(userRepository, notificationRepository);
        deletionOrder.verify(userRepository).save(user);
        deletionOrder.verify(notificationRepository).deleteByUserId(userId);
        assertTrue(user.getDeleted());
        assertTrue(user.getAccountLocked());
    }

    @Test
    void deletePreservesBusinessRecordsBySoftDeletingReferencedUser() {
        Long userId = 12L;
        User user = User.builder().id(userId).role(Role.STAFF).build();
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        userService.delete(userId);

        verify(userRepository).save(user);
        verify(notificationRepository).deleteByUserId(userId);
        assertTrue(user.getDeleted());
    }
}

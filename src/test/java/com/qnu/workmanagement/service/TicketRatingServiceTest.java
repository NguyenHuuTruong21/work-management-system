package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.TicketRatingRequest;
import com.qnu.workmanagement.dto.response.TicketRatingDTO;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.TicketRating;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Priority;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.TicketRatingRepository;
import com.qnu.workmanagement.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TicketRatingServiceTest {

    @Mock
    private TicketRatingRepository ratingRepository;
    @Mock
    private TaskRepository taskRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private NotificationService notificationService;
    @Spy
    private ModelMapper modelMapper = new ModelMapper();
    @Spy
    private TaskAccessService taskAccessService = new TaskAccessService();
    @InjectMocks
    private TicketRatingService service;

    @Test
    void ticketCreatorCanRateResolvedSupportTicketOnce() {
        User reporter = User.builder().id(1L).fullName("Reporter").build();
        User assignee = User.builder().id(2L).fullName("Staff").build();
        Task task = Task.builder().id(12L).title("Network issue").taskType(TaskType.SUPPORT)
                .status(TaskStatus.RESOLVED).priority(Priority.HIGH).creator(reporter).assignee(assignee).build();
        when(taskRepository.findById(12L)).thenReturn(Optional.of(task));
        when(userRepository.findById(1L)).thenReturn(Optional.of(reporter));
        when(ratingRepository.existsByTaskId(12L)).thenReturn(false);
        when(ratingRepository.save(any(TicketRating.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TicketRatingRequest request = new TicketRatingRequest();
        request.setRating(5);
        request.setFeedback("Resolved quickly");
        TicketRatingDTO result = service.create(12L, request, 1L, Role.STAFF);

        assertEquals(12L, result.getTaskId());
        assertEquals(5, result.getRating());
        assertEquals("Reporter", result.getRatedByName());
        verify(notificationService).send(eq(2L), anyString(), anyString(), any(), eq(12L), eq("Task"));
    }

    @Test
    void unrelatedUserCannotRateSupportTicket() {
        User reporter = User.builder().id(1L).fullName("Reporter").build();
        Task task = Task.builder().id(12L).taskType(TaskType.SUPPORT)
                .status(TaskStatus.RESOLVED).creator(reporter).build();
        when(taskRepository.findById(12L)).thenReturn(Optional.of(task));
        TicketRatingRequest request = new TicketRatingRequest();
        request.setRating(4);

        assertThrows(RuntimeException.class, () -> service.create(12L, request, 99L, Role.STAFF));
        verifyNoInteractions(ratingRepository);
    }
}

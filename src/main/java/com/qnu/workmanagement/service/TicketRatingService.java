package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.TicketRatingRequest;
import com.qnu.workmanagement.dto.response.TicketRatingDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Task;
import com.qnu.workmanagement.model.entity.TicketRating;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.TaskStatus;
import com.qnu.workmanagement.model.enums.TaskType;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.TicketRatingRepository;
import com.qnu.workmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class TicketRatingService {
    private final TicketRatingRepository ratingRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final TaskAccessService taskAccessService;
    private final ModelMapper modelMapper;

    @Transactional
    public TicketRatingDTO create(Long taskId, TicketRatingRequest request, Long userId, Role role) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy ticket"));
        taskAccessService.assertCanView(task, userId, role);
        if (task.getTaskType() != TaskType.SUPPORT) {
            throw new BusinessException("Chỉ ticket hỗ trợ mới được đánh giá");
        }
        if (task.getStatus() != TaskStatus.RESOLVED && task.getStatus() != TaskStatus.CLOSED) {
            throw new BusinessException("Chỉ ticket đã giải quyết mới được đánh giá");
        }
        if (task.getCreator() == null || !task.getCreator().getId().equals(userId)) {
            throw new BusinessException("Chỉ người tạo ticket mới được đánh giá");
        }
        if (ratingRepository.existsByTaskId(taskId)) {
            throw new BusinessException("Ticket này đã được đánh giá");
        }
        User ratedBy = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người đánh giá"));
        TicketRating saved = ratingRepository.save(TicketRating.builder()
                .task(task)
                .rating(request.getRating())
                .feedback(request.getFeedback())
                .ratedBy(ratedBy)
                .build());
        if (task.getAssignee() != null) {
            notificationService.send(task.getAssignee().getId(), "Ticket vừa được đánh giá",
                    "Ticket '" + task.getTitle() + "' nhận được " + request.getRating() + " sao.",
                    NotificationType.RATING_RECEIVED, taskId, "Task");
        }
        return toDTO(saved);
    }

    public List<TicketRatingDTO> getByTask(Long taskId, Long userId, Role role) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy ticket"));
        taskAccessService.assertCanView(task, userId, role);
        return ratingRepository.findByTaskIdOrderByCreatedAtDesc(taskId).stream()
                .map(this::toDTO)
                .toList();
    }

    private TicketRatingDTO toDTO(TicketRating rating) {
        TicketRatingDTO dto = modelMapper.map(rating, TicketRatingDTO.class);
        dto.setTaskId(rating.getTask().getId());
        dto.setRatedById(rating.getRatedBy().getId());
        dto.setRatedByName(rating.getRatedBy().getFullName());
        return dto;
    }
}

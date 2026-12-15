package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.response.NotificationDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Notification;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.NotificationType;
import com.qnu.workmanagement.repository.NotificationRepository;
import com.qnu.workmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final ModelMapper modelMapper;

    @Transactional
    public void send(Long userId, String title, String content,
            NotificationType type, Long referenceId, String referenceType) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null)
            return;
        if (referenceId != null
                && notificationRepository.existsByUserIdAndTypeAndReferenceIdAndCreatedAtAfter(
                        userId, type, referenceId, java.time.LocalDateTime.now().minusMinutes(5))) {
            return;
        }

        Notification notification = Notification.builder()
                .title(title)
                .content(content)
                .type(type)
                .user(user)
                .referenceId(referenceId)
                .referenceType(referenceType)
                .isRead(false)
                .build();

        notificationRepository.save(notification);
    }

    public Page<NotificationDTO> getByUser(Long userId, Pageable pageable) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(n -> modelMapper.map(n, NotificationDTO.class));
    }

    public Page<NotificationDTO> getByUser(Long userId, Boolean isRead, NotificationType type, String keyword, Pageable pageable) {
        return notificationRepository.searchNotifications(userId, isRead, type, keyword, pageable)
                .map(n -> modelMapper.map(n, NotificationDTO.class));
    }

    public long getUnreadCount(Long userId) {
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    public Map<String, Long> getSummary(Long userId) {
        Map<String, Long> summary = new LinkedHashMap<>();
        summary.put("total", notificationRepository.countByUserId(userId));
        summary.put("unread", notificationRepository.countByUserIdAndIsReadFalse(userId));
        summary.put("read", notificationRepository.countByUserIdAndIsReadTrue(userId));
        summary.put("actionRequired",
                notificationRepository.countByUserIdAndIsReadFalseAndTypeIn(userId, Set.of(
                        NotificationType.APPROVAL_NEEDED,
                        NotificationType.TASK_ASSIGNED,
                        NotificationType.SLA_OVERDUE,
                        NotificationType.TASK_OVERDUE,
                        NotificationType.ESCALATION)));
        return summary;
    }

    @Transactional
    public void markAsRead(Long id, Long userId) {
        Notification n = notificationRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy thông báo"));
        if (!n.getUser().getId().equals(userId)) {
            throw new BusinessException("Không có quyền");
        }
        n.setIsRead(true);
        notificationRepository.save(n);
    }

    @Transactional
    public void markAllAsRead(Long userId) {
        List<Notification> notifications = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(userId, Pageable.unpaged())
                .getContent();
        notifications.forEach(n -> n.setIsRead(true));
        notificationRepository.saveAll(notifications);
    }

    @Transactional
    public void delete(Long id, Long userId) {
        Notification n = notificationRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy"));
        if (!n.getUser().getId().equals(userId)) {
            throw new BusinessException("Không có quyền");
        }
        notificationRepository.delete(n);
    }

    @Transactional
    public void deleteAll(Long userId) {
        notificationRepository.deleteByUserId(userId);
    }
}

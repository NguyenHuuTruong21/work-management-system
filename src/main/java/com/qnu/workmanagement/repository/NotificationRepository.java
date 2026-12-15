package com.qnu.workmanagement.repository;

import com.qnu.workmanagement.model.entity.Notification;
import com.qnu.workmanagement.model.enums.NotificationType;
import java.time.LocalDateTime;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import org.springframework.stereotype.Repository;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {
    Page<Notification> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    @Query("SELECT n FROM Notification n WHERE n.user.id = :userId " +
            "AND (:isRead IS NULL OR n.isRead = :isRead) " +
            "AND (:type IS NULL OR n.type = :type) " +
            "AND (:keyword IS NULL OR :keyword = '' " +
            "     OR n.title ILIKE CONCAT('%', :keyword, '%') " +
            "     OR n.content ILIKE CONCAT('%', :keyword, '%')) " +
            "ORDER BY n.createdAt DESC")
    Page<Notification> searchNotifications(@Param("userId") Long userId,
                                          @Param("isRead") Boolean isRead,
                                          @Param("type") NotificationType type,
                                          @Param("keyword") String keyword,
                                          Pageable pageable);

    long countByUserId(Long userId);

    long countByUserIdAndIsReadFalse(Long userId);

    long countByUserIdAndIsReadTrue(Long userId);

    long countByUserIdAndIsReadFalseAndTypeIn(Long userId, Collection<NotificationType> types);

    boolean existsByUserIdAndTypeAndReferenceId(Long userId, NotificationType type, Long referenceId);

    boolean existsByUserIdAndTypeAndReferenceIdAndCreatedAtAfter(
            Long userId, NotificationType type, Long referenceId, LocalDateTime createdAt);

    void deleteByUserId(Long userId);
}

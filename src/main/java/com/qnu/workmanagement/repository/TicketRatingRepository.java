package com.qnu.workmanagement.repository;

import com.qnu.workmanagement.model.entity.TicketRating;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TicketRatingRepository extends JpaRepository<TicketRating, Long> {
    boolean existsByRatedBy_Id(Long userId);

    List<TicketRating> findByTaskIdOrderByCreatedAtDesc(Long taskId);

    boolean existsByTaskId(Long taskId);

    void deleteByTaskId(Long taskId);
}

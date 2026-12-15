package com.qnu.workmanagement.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.username = :username")
    Optional<User> findByUsernameForUpdate(@Param("username") String username);

    Optional<User> findByEmail(String email);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);
    boolean existsByEmployeeCodeIgnoreCase(String employeeCode);
    boolean existsByEmployeeCodeIgnoreCaseAndIdNot(String employeeCode, Long id);

    @Query(value = """
            SELECT EXISTS (
                SELECT 1 FROM tasks t
                WHERE t.assignee_id = :userId OR t.creator_id = :userId
                   OR t.supervisor_id = :userId
                   OR t.approved_by = :userId OR t.reviewed_by = :userId
                   OR t.assigned_reviewer_id = :userId
                UNION ALL
                SELECT 1 FROM task_collaborators WHERE user_id = :userId
                UNION ALL
                SELECT 1 FROM task_watchers WHERE user_id = :userId
                UNION ALL
                SELECT 1 FROM comments WHERE user_id = :userId
                UNION ALL
                SELECT 1 FROM comment_mentions WHERE user_id = :userId
                UNION ALL
                SELECT 1 FROM attachments WHERE uploaded_by = :userId
                UNION ALL
                SELECT 1 FROM ticket_ratings WHERE rated_by = :userId
                UNION ALL
                SELECT 1 FROM task_history WHERE actor_id = :userId
                UNION ALL
                SELECT 1 FROM task_deadline_extensions
                WHERE requested_by_id = :userId OR decided_by_id = :userId
            )""", nativeQuery = true)
    boolean hasBusinessRecords(@Param("userId") Long userId);

    List<User> findByRole(Role role);

    List<User> findByRoleAndDeletedFalse(Role role);

    List<User> findByRoleAndIsActiveTrue(Role role);

    List<User> findByRoleAndIsActiveTrueAndDeletedFalse(Role role);

    List<User> findByDeletedFalse();

    long countByIsActive(Boolean isActive);

    long countByIsActiveAndDeletedFalse(Boolean isActive);

    long countByDeletedFalse();

    @Query("SELECT u FROM User u WHERE " +
            "COALESCE(u.deleted, false) = false AND " +
            "(:keyword IS NULL OR :keyword = '' " +
            "OR u.username ILIKE CONCAT('%', :keyword, '%') " +
            "OR u.fullName ILIKE CONCAT('%', :keyword, '%') " +
            "OR u.email ILIKE CONCAT('%', :keyword, '%') " +
            "OR u.employeeCode ILIKE CONCAT('%', :keyword, '%')) " +
            "AND (:role IS NULL OR u.role = :role) " +
            "AND (:department IS NULL OR :department = '' OR u.department = :department)")
    Page<User> searchUsers(@Param("keyword") String keyword,
            @Param("role") Role role,
            @Param("department") String department,
            Pageable pageable);
}

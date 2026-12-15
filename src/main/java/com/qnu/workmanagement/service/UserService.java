package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.UserCreateRequest;
import com.qnu.workmanagement.dto.request.UserUpdateRequest;
import com.qnu.workmanagement.dto.response.UserDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.repository.AttachmentRepository;
import com.qnu.workmanagement.repository.CommentRepository;
import com.qnu.workmanagement.repository.NotificationRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.TicketRatingRepository;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;
    private final TaskRepository taskRepository;
    private final CommentRepository commentRepository;
    private final AttachmentRepository attachmentRepository;
    private final TicketRatingRepository ticketRatingRepository;
    private final PasswordEncoder passwordEncoder;
    private final ModelMapper modelMapper;
    private final FileStorageService fileStorageService;

    public Page<UserDTO> search(String keyword, Role role, String department, Pageable pageable) {
        String cleanKeyword = (keyword != null && !keyword.trim().isEmpty()) ? keyword.trim() : null;
        String cleanDept = (department != null && !department.trim().isEmpty()) ? department.trim() : null;
        return userRepository.searchUsers(cleanKeyword, role, cleanDept, pageable)
                .map(u -> modelMapper.map(u, UserDTO.class));
    }

    public UserDTO getById(Long id) {
        return modelMapper.map(findById(id), UserDTO.class);
    }

    @Transactional
    public UserDTO create(UserCreateRequest request) {
        if (userRepository.existsByUsername(request.getUsername())) {
            throw new BusinessException("Tên đăng nhập đã tồn tại");
        }
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new BusinessException("Email đã tồn tại");
        }
        validateEmployeeCode(request.getEmployeeCode(), null);

        User user = User.builder()
                .username(request.getUsername())
                .password(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName())
                .email(request.getEmail())
                .phone(request.getPhone())
                .role(request.getRole())
                .department(request.getDepartment())
                .departmentCode(normalizeOptional(request.getDepartmentCode()))
                .employeeCode(normalizeOptional(request.getEmployeeCode()))
                .position(normalizeOptional(request.getPosition()))
                .joinedAt(request.getJoinedAt())
                .isActive(true).accountLocked(false).failedAttempts(0)
                .build();

        return modelMapper.map(userRepository.save(user), UserDTO.class);
    }

    @Transactional
    public UserDTO update(Long id, UserUpdateRequest request) {
        User user = findById(id);

        if (!user.getEmail().equals(request.getEmail()) &&
                userRepository.existsByEmail(request.getEmail())) {
            throw new BusinessException("Email đã tồn tại");
        }
        validateEmployeeCode(request.getEmployeeCode(), id);

        user.setFullName(request.getFullName());
        user.setEmail(request.getEmail());
        user.setPhone(request.getPhone());
        if (request.getRole() != null) user.setRole(request.getRole());
        if (request.getDepartment() != null) user.setDepartment(request.getDepartment());
        if (request.getDepartmentCode() != null) user.setDepartmentCode(normalizeOptional(request.getDepartmentCode()));
        if (request.getEmployeeCode() != null) user.setEmployeeCode(normalizeOptional(request.getEmployeeCode()));
        if (request.getPosition() != null) user.setPosition(normalizeOptional(request.getPosition()));
        if (request.getJoinedAt() != null) user.setJoinedAt(request.getJoinedAt());
        if (request.getAvatarUrl() != null) user.setAvatarUrl(request.getAvatarUrl());

        return modelMapper.map(userRepository.save(user), UserDTO.class);
    }

    @Transactional
    public UserDTO updateProfile(Long id, UserUpdateRequest request) {
        User user = findById(id);

        if (!user.getEmail().equals(request.getEmail()) &&
                userRepository.existsByEmail(request.getEmail())) {
            throw new BusinessException("Email đã tồn tại");
        }

        user.setFullName(request.getFullName());
        user.setEmail(request.getEmail());
        user.setPhone(request.getPhone());
        if (request.getDepartment() != null) user.setDepartment(request.getDepartment());
        if (request.getAvatarUrl() != null) user.setAvatarUrl(request.getAvatarUrl());

        return modelMapper.map(userRepository.save(user), UserDTO.class);
    }

    @Transactional
    public UserDTO uploadAvatar(Long id, MultipartFile file) {
        User user = findById(id);
        String avatarUrl = fileStorageService.store(file, "avatars");
        user.setAvatarUrl(avatarUrl);
        return modelMapper.map(userRepository.save(user), UserDTO.class);
    }

    @Transactional
    public void delete(Long id) {
        User user = findById(id);
        if (user.getRole() == Role.ADMIN) {
            throw new BusinessException("Không thể xóa tài khoản ADMIN");
        }
        assertNoActiveAssignedTasks(id);

        // Đánh dấu đã xóa (soft delete) để không còn hiển thị trong danh sách người dùng và các dropdown
        user.setDeleted(true);
        user.setIsActive(false);
        user.setAccountLocked(true);
        userRepository.save(user);

        // Xóa thông báo liên quan tới user này
        notificationRepository.deleteByUserId(id);
    }

    @Transactional
    public UserDTO lock(Long id) {
        User user = findById(id);
        assertNoActiveAssignedTasks(id);
        user.setAccountLocked(true);
        return modelMapper.map(userRepository.save(user), UserDTO.class);
    }

    @Transactional
    public UserDTO unlock(Long id) {
        User user = findById(id);
        user.setAccountLocked(false);
        user.setFailedAttempts(0);
        user.setLockTime(null);
        return modelMapper.map(userRepository.save(user), UserDTO.class);
    }

    @Transactional
    public UserDTO activate(Long id) {
        User user = findById(id);
        user.setIsActive(true);
        return modelMapper.map(userRepository.save(user), UserDTO.class);
    }

    @Transactional
    public UserDTO deactivate(Long id) {
        User user = findById(id);
        assertNoActiveAssignedTasks(id);
        user.setIsActive(false);
        return modelMapper.map(userRepository.save(user), UserDTO.class);
    }

    public List<UserDTO> lookup(Role role) {
        List<User> users = role != null
                ? userRepository.findByRoleAndIsActiveTrueAndDeletedFalse(role)
                : userRepository.findByDeletedFalse();
        return users.stream()
                .filter(u -> Boolean.TRUE.equals(u.getIsActive()))
                .map(u -> modelMapper.map(u, UserDTO.class))
                .collect(Collectors.toList());
    }

    private User findById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy user ID: " + id));
    }

    private void validateEmployeeCode(String employeeCode, Long id) {
        String code = normalizeOptional(employeeCode);
        if (code == null) return;
        boolean exists = id == null
                ? userRepository.existsByEmployeeCodeIgnoreCase(code)
                : userRepository.existsByEmployeeCodeIgnoreCaseAndIdNot(code, id);
        if (exists) throw new BusinessException("Mã nhân sự đã tồn tại");
    }

    private void assertNoActiveAssignedTasks(Long id) {
        boolean hasActiveTask = taskRepository.findByAssigneeIdAndArchivedFalse(id).stream()
                .anyMatch(task -> task.getStatus() != null
                        && task.getStatus() != com.qnu.workmanagement.model.enums.TaskStatus.DONE
                        && task.getStatus() != com.qnu.workmanagement.model.enums.TaskStatus.CLOSED
                        && task.getStatus() != com.qnu.workmanagement.model.enums.TaskStatus.CANCELLED
                        && task.getStatus() != com.qnu.workmanagement.model.enums.TaskStatus.REJECTED
                        && task.getStatus() != com.qnu.workmanagement.model.enums.TaskStatus.RESOLVED);
        if (hasActiveTask) {
            throw new BusinessException("Không thể vô hiệu hóa tài khoản khi nhân sự còn công việc đang thực hiện");
        }
    }

    private String normalizeOptional(String value) {
        return value == null || value.trim().isEmpty() ? null : value.trim();
    }
}

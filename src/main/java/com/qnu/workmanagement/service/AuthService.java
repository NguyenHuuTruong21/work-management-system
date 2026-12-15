package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.ChangePasswordRequest;
import com.qnu.workmanagement.dto.request.LoginArea;
import com.qnu.workmanagement.dto.request.LoginRequest;
import com.qnu.workmanagement.dto.request.RegisterRequest;
import com.qnu.workmanagement.dto.response.AuthResponse;
import com.qnu.workmanagement.dto.response.UserDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.repository.UserRepository;
import com.qnu.workmanagement.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final ModelMapper modelMapper;

    @Value("${jwt.expiration:86400000}")
    private long jwtExpiration;

    @Value("${security.max-failed-attempts:5}")
    private int maxFailedAttempts;

    @Value("${security.lock-time-minutes:15}")
    private int lockTimeMinutes;

    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResponse login(LoginRequest request) {
        String username = request.getUsername().trim();
        User user = userRepository.findByUsernameForUpdate(username)
                .orElseThrow(() -> new BusinessException("Tên đăng nhập hoặc mật khẩu không đúng"));

        LocalDateTime now = LocalDateTime.now();
        if (Boolean.TRUE.equals(user.getAccountLocked())) {
            if (user.getLockTime() == null) {
                throw new BusinessException("Tài khoản đã bị khóa bởi quản trị viên");
            }
            if (user.getLockTime().isAfter(now)) {
                long remainingMinutes = java.time.Duration.between(now, user.getLockTime()).toMinutes();
                throw new BusinessException(
                        "Tài khoản đã bị tạm khóa. Vui lòng thử lại sau "
                                + Math.max(1, remainingMinutes) + " phút");
            }
            user.setAccountLocked(false);
            user.setFailedAttempts(0);
            user.setLockTime(null);
            userRepository.save(user);
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            int attempts = Math.max(0, user.getFailedAttempts() == null ? 0 : user.getFailedAttempts()) + 1;
            user.setFailedAttempts(attempts);
            if (attempts >= maxFailedAttempts) {
                user.setAccountLocked(true);
                user.setLockTime(now.plusMinutes(Math.max(1, lockTimeMinutes)));
                userRepository.save(user);
                throw new BusinessException(
                        "Bạn đã nhập sai " + maxFailedAttempts
                                + " lần. Tài khoản đã bị tạm khóa "
                                + Math.max(1, lockTimeMinutes) + " phút");
            }
            userRepository.save(user);
            int remainingAttempts = maxFailedAttempts - attempts;
            throw new BusinessException(
                    "Tên đăng nhập hoặc mật khẩu không đúng"
                            + (remainingAttempts > 0
                            ? ". Còn " + remainingAttempts + " lần thử."
                            : ""));
        }

        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new BusinessException("Tài khoản đã bị vô hiệu hóa");
        }

        if (request.getLoginArea() == LoginArea.ADMIN
                && user.getRole() != Role.ADMIN && user.getRole() != Role.DIRECTOR) {
            throw new BusinessException("Khu vực đăng nhập này chỉ dành cho quản trị viên hoặc giám đốc");
        }
        if (request.getLoginArea() == LoginArea.INTERNAL
                && (user.getRole() == null || user.getRole() == Role.ADMIN || user.getRole() == Role.DIRECTOR)) {
            throw new BusinessException("Tài khoản không thuộc khu vực người dùng nội bộ");
        }

        user.setFailedAttempts(0);
        user.setAccountLocked(false);
        user.setLockTime(null);
        user.setLastLogin(now);
        userRepository.save(user);

        String token = jwtTokenProvider.generateToken(user);

        return AuthResponse.builder()
                .token(token).type("Bearer").expiresIn(jwtExpiration)
                .user(modelMapper.map(user, UserDTO.class))
                .build();
    }

    @Transactional
    public UserDTO register(RegisterRequest request) {
        if (userRepository.existsByUsername(request.getUsername())) {
            throw new BusinessException("Tên đăng nhập đã tồn tại");
        }
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new BusinessException("Email đã tồn tại");
        }

        User user = User.builder()
                .username(request.getUsername())
                .password(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName())
                .email(request.getEmail())
                .phone(request.getPhone())
                .department(request.getDepartment())
                .role(Role.STAFF)
                .isActive(true).accountLocked(false).failedAttempts(0)
                .build();

        return modelMapper.map(userRepository.save(user), UserDTO.class);
    }

    public UserDTO getCurrentUser(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BusinessException("Không tìm thấy user"));
        return modelMapper.map(user, UserDTO.class);
    }

    @Transactional
    public void changePassword(String username, ChangePasswordRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BusinessException("Không tìm thấy user"));

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new BusinessException("Mật khẩu hiện tại không đúng");
        }

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
    }  
}

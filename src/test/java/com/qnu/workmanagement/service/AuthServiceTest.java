package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.LoginRequest;
import com.qnu.workmanagement.dto.request.LoginArea;
import com.qnu.workmanagement.dto.response.AuthResponse;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.repository.UserRepository;
import com.qnu.workmanagement.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtTokenProvider jwtTokenProvider;
    @Mock
    private ModelMapper modelMapper;

    @InjectMocks
    private AuthService authService;

    @Test
    void failedPasswordPersistsAttemptCountAndReportsRemainingAttempts() {
        User user = User.builder()
                .username("staff")
                .password("encoded")
                .fullName("Staff")
                .email("staff@example.com")
                .role(Role.STAFF)
                .isActive(true)
                .accountLocked(false)
                .failedAttempts(0)
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("staff");
        request.setPassword("wrong");

        ReflectionTestUtils.setField(authService, "maxFailedAttempts", 5);
        when(userRepository.findByUsernameForUpdate("staff")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", "encoded")).thenReturn(false);

        BusinessException exception = assertThrows(BusinessException.class,
                () -> authService.login(request));

        assertEquals(1, user.getFailedAttempts());
        assertEquals("Tên đăng nhập hoặc mật khẩu không đúng. Còn 4 lần thử.",
                exception.getMessage());
        verify(userRepository).save(user);
    }

    @Test
    void fifthFailedPasswordLocksAccountForConfiguredMinutes() {
        User user = User.builder()
                .username("staff")
                .password("encoded")
                .fullName("Staff")
                .email("staff@example.com")
                .role(Role.STAFF)
                .isActive(true)
                .accountLocked(false)
                .failedAttempts(4)
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("staff");
        request.setPassword("wrong");

        ReflectionTestUtils.setField(authService, "maxFailedAttempts", 5);
        ReflectionTestUtils.setField(authService, "lockTimeMinutes", 15);
        when(userRepository.findByUsernameForUpdate("staff")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", "encoded")).thenReturn(false);

        BusinessException exception = assertThrows(BusinessException.class,
                () -> authService.login(request));

        assertEquals(true, user.getAccountLocked());
        assertEquals(5, user.getFailedAttempts());
        assertEquals(true, user.getLockTime().isAfter(LocalDateTime.now()));
        assertEquals("Bạn đã nhập sai 5 lần. Tài khoản đã bị tạm khóa 15 phút",
                exception.getMessage());
    }

    @Test
    void lockedAccountCannotLoginBeforeLockExpires() {
        User user = User.builder()
                .username("staff")
                .password("encoded")
                .fullName("Staff")
                .email("staff@example.com")
                .role(Role.STAFF)
                .isActive(true)
                .accountLocked(true)
                .failedAttempts(5)
                .lockTime(LocalDateTime.now().plusMinutes(10))
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("staff");
        request.setPassword("correct");
        request.setLoginArea(LoginArea.INTERNAL);

        ReflectionTestUtils.setField(authService, "maxFailedAttempts", 5);
        ReflectionTestUtils.setField(authService, "lockTimeMinutes", 15);
        when(userRepository.findByUsernameForUpdate("staff")).thenReturn(Optional.of(user));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> authService.login(request));

        assertEquals(true, exception.getMessage().startsWith("Tài khoản đã bị tạm khóa"));
    }

    @Test
    void administratorLockedAccountRequiresManualUnlock() {
        User user = User.builder()
                .username("staff")
                .password("encoded")
                .fullName("Staff")
                .email("staff@example.com")
                .role(Role.STAFF)
                .isActive(true)
                .accountLocked(true)
                .failedAttempts(0)
                .lockTime(null)
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("staff");
        request.setPassword("correct");

        ReflectionTestUtils.setField(authService, "maxFailedAttempts", 5);
        ReflectionTestUtils.setField(authService, "lockTimeMinutes", 15);
        when(userRepository.findByUsernameForUpdate("staff")).thenReturn(Optional.of(user));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> authService.login(request));

        assertEquals("Tài khoản đã bị khóa bởi quản trị viên", exception.getMessage());
        assertEquals(true, user.getAccountLocked());
    }

    @Test
    void expiredLockIsClearedBeforeLogin() {
        User user = User.builder()
                .username("staff")
                .password("encoded")
                .fullName("Staff")
                .email("staff@example.com")
                .role(Role.STAFF)
                .isActive(true)
                .accountLocked(true)
                .failedAttempts(5)
                .lockTime(LocalDateTime.now().minusMinutes(1))
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("staff");
        request.setPassword("correct");
        request.setLoginArea(LoginArea.INTERNAL);

        ReflectionTestUtils.setField(authService, "maxFailedAttempts", 5);
        ReflectionTestUtils.setField(authService, "lockTimeMinutes", 15);
        when(userRepository.findByUsernameForUpdate("staff")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("correct", "encoded")).thenReturn(true);
        when(jwtTokenProvider.generateToken(any(User.class))).thenReturn("token");

        authService.login(request);

        assertEquals(false, user.getAccountLocked());
        assertEquals(0, user.getFailedAttempts());
        assertEquals(null, user.getLockTime());
    }

    @Test
    void adminAreaAllowsAdminRole() {
        User user = User.builder()
                .username("admin")
                .password("encoded")
                .role(Role.ADMIN)
                .isActive(true)
                .accountLocked(false)
                .failedAttempts(0)
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("admin");
        request.setPassword("correct");
        request.setLoginArea(LoginArea.ADMIN);

        when(userRepository.findByUsernameForUpdate("admin")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("correct", "encoded")).thenReturn(true);
        when(jwtTokenProvider.generateToken(user)).thenReturn("token");

        AuthResponse response = authService.login(request);

        assertEquals("token", response.getToken());
        verify(jwtTokenProvider).generateToken(user);
    }

    @Test
    void adminAreaAllowsDirectorRole() {
        User user = User.builder()
                .username("director")
                .password("encoded")
                .role(Role.DIRECTOR)
                .isActive(true)
                .accountLocked(false)
                .failedAttempts(0)
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("director");
        request.setPassword("correct");
        request.setLoginArea(LoginArea.ADMIN);

        when(userRepository.findByUsernameForUpdate("director")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("correct", "encoded")).thenReturn(true);
        when(jwtTokenProvider.generateToken(user)).thenReturn("token");

        AuthResponse response = authService.login(request);

        assertEquals("token", response.getToken());
        verify(jwtTokenProvider).generateToken(user);
    }

    @Test
    void adminAreaRejectsOtherRolesAfterPasswordIsVerified() {
        User user = User.builder()
                .username("staff")
                .password("encoded")
                .role(Role.STAFF)
                .isActive(true)
                .accountLocked(false)
                .failedAttempts(2)
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("staff");
        request.setPassword("correct");
        request.setLoginArea(LoginArea.ADMIN);

        when(userRepository.findByUsernameForUpdate("staff")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("correct", "encoded")).thenReturn(true);

        BusinessException exception = assertThrows(BusinessException.class,
                () -> authService.login(request));

        assertEquals("Khu vực đăng nhập này chỉ dành cho quản trị viên hoặc giám đốc",
                exception.getMessage());
        assertEquals(2, user.getFailedAttempts());
        verify(jwtTokenProvider, never()).generateToken(any(User.class));
    }

    @Test
    void internalAreaRejectsAdminRoleAfterPasswordIsVerified() {
        User user = User.builder()
                .username("admin")
                .password("encoded")
                .role(Role.ADMIN)
                .isActive(true)
                .accountLocked(false)
                .failedAttempts(0)
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("admin");
        request.setPassword("correct");
        request.setLoginArea(LoginArea.INTERNAL);

        when(userRepository.findByUsernameForUpdate("admin")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("correct", "encoded")).thenReturn(true);

        BusinessException exception = assertThrows(BusinessException.class,
                () -> authService.login(request));

        assertEquals("Tài khoản không thuộc khu vực người dùng nội bộ", exception.getMessage());
        verify(jwtTokenProvider, never()).generateToken(any(User.class));
    }

    @Test
    void internalAreaRejectsDirectorRoleAfterPasswordIsVerified() {
        User user = User.builder()
                .username("director")
                .password("encoded")
                .role(Role.DIRECTOR)
                .isActive(true)
                .accountLocked(false)
                .failedAttempts(0)
                .build();
        LoginRequest request = new LoginRequest();
        request.setUsername("director");
        request.setPassword("correct");
        request.setLoginArea(LoginArea.INTERNAL);

        when(userRepository.findByUsernameForUpdate("director")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("correct", "encoded")).thenReturn(true);

        BusinessException exception = assertThrows(BusinessException.class,
                () -> authService.login(request));

        assertEquals("Tài khoản không thuộc khu vực người dùng nội bộ", exception.getMessage());
        verify(jwtTokenProvider, never()).generateToken(any(User.class));
    }
}

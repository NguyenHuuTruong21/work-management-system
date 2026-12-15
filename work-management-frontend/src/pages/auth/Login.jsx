import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
    Box, Typography, TextField, Button, Alert, InputAdornment,
    IconButton, Checkbox, FormControlLabel, CircularProgress, Chip,
} from '@mui/material';
import {
    Visibility, VisibilityOff, Layers, ArrowForward, Person, AdminPanelSettings,
} from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import useAuthStore from '../../store/authStore';

const schema = yup.object({
    username: yup.string().required('Vui lòng nhập tên đăng nhập'),
    password: yup.string().required('Vui lòng nhập mật khẩu'),
}).required();

const Login = () => {
    const navigate = useNavigate();
    const { login, isLoading } = useAuthStore();
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [loginArea, setLoginArea] = useState('INTERNAL');

    const { register, handleSubmit, formState: { errors } } = useForm({
        resolver: yupResolver(schema),
    });

    const onSubmit = async (data) => {
        setError('');
        const result = await login({ ...data, loginArea });
        if (result.success) {
            navigate('/dashboard');
        } else {
            setError(result.error);
        }
    };

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: '#d8dee4',
                p: { xs: 2, sm: 4 },
            }}
        >
            {/* Thẻ nổi trung tâm bo góc 24px */}
            <Box
                sx={{
                    width: '100%',
                    maxWidth: 980,
                    bgcolor: '#ffffff',
                    borderRadius: '24px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: { xs: 'column', md: 'row' },
                    boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.15)',
                    minHeight: 580,
                }}
            >
                {/* CỘT TRÁI: FORM ĐĂNG NHẬP (NỀN TRẮNG TINH GỌN) */}
                <Box
                    sx={{
                        flex: { xs: '1', md: '0 0 450px' },
                        p: { xs: 4, sm: 5, md: '48px 44px' },
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                    }}
                >
                    <Box>
                        {/* Logo & Tên đơn vị */}
                        <Box display="flex" alignItems="center" gap={1.2} mb={3.5}>
                            <Box
                                sx={{
                                    width: 34,
                                    height: 34,
                                    bgcolor: '#133e2e',
                                    color: '#ffffff',
                                    borderRadius: '8px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Layers sx={{ fontSize: 20 }} />
                            </Box>
                            <Typography variant="h6" fontWeight={700} sx={{ color: '#0f172a', letterSpacing: '-0.3px' }}>
                                QNU Work
                            </Typography>
                            <Chip
                                label="HỌC LIỆU SỐ"
                                size="small"
                                sx={{
                                    height: 20,
                                    fontSize: '0.65rem',
                                    fontWeight: 700,
                                    bgcolor: '#e8f5e9',
                                    color: '#1b5e20',
                                    borderRadius: '4px',
                                }}
                            />
                        </Box>

                        {/* Tiêu đề */}
                        <Typography variant="h4" fontWeight={700} sx={{ color: '#0f172a', mb: 0.8, fontSize: '1.75rem' }}>
                            Đăng nhập
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#64748b', mb: 3 }}>
                            Chưa có tài khoản?{' '}
                            <Link to="/register" style={{ color: '#133e2e', fontWeight: 600, textDecoration: 'underline' }}>
                                Đăng ký ngay
                            </Link>
                        </Typography>

                        {/* Thông báo lỗi */}
                        {error && (
                            <Alert severity="error" sx={{ mb: 2.5, borderRadius: '8px', py: 0.5 }}>
                                {error}
                            </Alert>
                        )}

                        {/* Form thao tác */}
                        <form onSubmit={handleSubmit(onSubmit)}>
                            <Box mb={2}>
                                <Typography variant="caption" fontWeight={600} sx={{ color: '#475569', display: 'block', mb: 0.8 }}>
                                    Tên đăng nhập
                                </Typography>
                                <TextField
                                    {...register('username')}
                                    fullWidth
                                    size="small"
                                    placeholder="Nhập tên đăng nhập"
                                    error={!!errors.username}
                                    helperText={errors.username?.message}
                                    sx={{
                                        '& .MuiOutlinedInput-root': {
                                            borderRadius: '8px',
                                            bgcolor: '#ffffff',
                                            fontSize: '0.875rem',
                                            '& fieldset': { borderColor: '#e2e8f0' },
                                            '&:hover fieldset': { borderColor: '#cbd5e1' },
                                            '&.Mui-focused fieldset': { borderColor: '#133e2e', borderWidth: 1.5 },
                                        },
                                    }}
                                />
                            </Box>

                            <Box mb={1.5}>
                                <Typography variant="caption" fontWeight={600} sx={{ color: '#475569', display: 'block', mb: 0.8 }}>
                                    Mật khẩu
                                </Typography>
                                <TextField
                                    {...register('password')}
                                    fullWidth
                                    size="small"
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="Nhập mật khẩu"
                                    error={!!errors.password}
                                    helperText={errors.password?.message}
                                    slotProps={{
                                        input: {
                                            endAdornment: (
                                                <InputAdornment position="end">
                                                    <IconButton
                                                        onClick={() => setShowPassword(!showPassword)}
                                                        edge="end"
                                                        size="small"
                                                    >
                                                        {showPassword ? <VisibilityOff sx={{ fontSize: 18 }} /> : <Visibility sx={{ fontSize: 18 }} />}
                                                    </IconButton>
                                                </InputAdornment>
                                            ),
                                        },
                                    }}
                                    sx={{
                                        '& .MuiOutlinedInput-root': {
                                            borderRadius: '8px',
                                            bgcolor: '#ffffff',
                                            fontSize: '0.875rem',
                                            '& fieldset': { borderColor: '#e2e8f0' },
                                            '&:hover fieldset': { borderColor: '#cbd5e1' },
                                            '&.Mui-focused fieldset': { borderColor: '#133e2e', borderWidth: 1.5 },
                                        },
                                    }}
                                />
                            </Box>

                            {/* Ghi nhớ đăng nhập */}
                            <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={rememberMe}
                                            onChange={(e) => setRememberMe(e.target.checked)}
                                            size="small"
                                            sx={{
                                                color: '#cbd5e1',
                                                '&.Mui-checked': { color: '#133e2e' },
                                                p: 0.5,
                                            }}
                                        />
                                    }
                                    label={<Typography variant="caption" sx={{ color: '#64748b' }}>Ghi nhớ đăng nhập</Typography>}
                                />
                            </Box>

                            <Box
                                role="radiogroup"
                                aria-label="Khu vực đăng nhập"
                                sx={{
                                    display: 'flex',
                                    gap: 0.5,
                                    p: 0.5,
                                    mb: 2,
                                    borderRadius: '10px',
                                    bgcolor: '#f1f5f9',
                                }}
                            >
                                {[
                                    { value: 'INTERNAL', label: 'Người dùng nội bộ', Icon: Person },
                                    { value: 'ADMIN', label: 'Quản trị viên', Icon: AdminPanelSettings },
                                ].map(({ value, label, Icon }) => {
                                    const selected = loginArea === value;
                                    return (
                                        <Button
                                            key={value}
                                            type="button"
                                            role="radio"
                                            aria-checked={selected}
                                            onClick={() => setLoginArea(value)}
                                            startIcon={<Icon sx={{ fontSize: '18px !important' }} />}
                                            sx={{
                                                flex: 1,
                                                minWidth: 0,
                                                px: { xs: 0.5, sm: 1 },
                                                py: 1,
                                                borderRadius: '7px',
                                                color: selected ? '#133e2e' : '#64748b',
                                                bgcolor: selected ? '#ffffff' : 'transparent',
                                                boxShadow: selected ? '0 1px 3px rgba(15, 23, 42, 0.12)' : 'none',
                                                fontSize: { xs: '0.72rem', sm: '0.8rem' },
                                                fontWeight: selected ? 600 : 500,
                                                lineHeight: 1.3,
                                                textTransform: 'none',
                                                whiteSpace: 'nowrap',
                                                transition: 'background-color 160ms ease, box-shadow 160ms ease, color 160ms ease',
                                                '&:hover': {
                                                    color: '#133e2e',
                                                    bgcolor: selected ? '#ffffff' : 'rgba(255, 255, 255, 0.65)',
                                                    boxShadow: selected ? '0 1px 3px rgba(15, 23, 42, 0.12)' : 'none',
                                                },
                                            }}
                                        >
                                            {label}
                                        </Button>
                                    );
                                })}
                            </Box>

                            {/* Nút đăng nhập hệ thống */}
                            <Button
                                type="submit"
                                fullWidth
                                variant="contained"
                                disabled={isLoading}
                                endIcon={!isLoading && <ArrowForward sx={{ fontSize: '18px !important' }} />}
                                sx={{
                                    bgcolor: '#133e2e',
                                    color: '#ffffff',
                                    py: 1.25,
                                    borderRadius: '8px',
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    fontSize: '0.9rem',
                                    boxShadow: 'none',
                                    '&:hover': {
                                        bgcolor: '#1b523e',
                                        boxShadow: 'none',
                                    },
                                }}
                            >
                                {isLoading ? <CircularProgress size={22} color="inherit" /> : 'Đăng nhập hệ thống'}
                            </Button>
                        </form>
                    </Box>
                </Box>

                {/* CỘT PHẢI: MÀU XANH RỪNG THÔNG THANH LỊCH (THEO ẢNH MẪU) */}
                <Box
                    sx={{
                        flex: 1,
                        display: { xs: 'none', md: 'flex' },
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        p: 5,
                        bgcolor: '#133e2e',
                        background: 'linear-gradient(150deg, #164333 0%, #0e2e22 100%)',
                        color: '#ffffff',
                    }}
                >
                    {/* Nút capsule nhỏ góc trên */}
                    <Box display="flex" justifyContent="flex-end">
                        <Box
                            sx={{
                                width: 36,
                                height: 16,
                                borderRadius: '12px',
                                bgcolor: 'rgba(255, 255, 255, 0.12)',
                                border: '1px solid rgba(255, 255, 255, 0.08)',
                            }}
                        />
                    </Box>

                    {/* Nội dung giới thiệu tinh giản */}
                    <Box sx={{ maxWidth: 360, my: 'auto' }}>
                        <Typography
                            variant="h5"
                            fontWeight={700}
                            sx={{
                                color: '#ffffff',
                                mb: 1.5,
                                fontSize: '1.45rem',
                                lineHeight: 1.4,
                            }}
                        >
                            Hệ thống Quản lý công việc
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: 'rgba(255, 255, 255, 0.7)',
                                lineHeight: 1.6,
                                mb: 3,
                            }}
                        >
                            Giải pháp theo dõi tiến độ, phân bổ nhiệm vụ và giám sát quy trình công việc hiệu quả, đồng bộ.
                        </Typography>

                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                            {['Quy trình công việc', 'Bảng Kanban', 'Báo cáo & Thống kê'].map((item) => (
                                <Box
                                    key={item}
                                    sx={{
                                        px: 1.5,
                                        py: 0.6,
                                        borderRadius: '6px',
                                        bgcolor: 'rgba(255, 255, 255, 0.08)',
                                        border: '1px solid rgba(255, 255, 255, 0.12)',
                                        fontSize: '0.75rem',
                                        color: 'rgba(255, 255, 255, 0.9)',
                                    }}
                                >
                                    {item}
                                </Box>
                            ))}
                        </Box>
                    </Box>
                </Box>
            </Box>
        </Box>
    );
};

export default Login;

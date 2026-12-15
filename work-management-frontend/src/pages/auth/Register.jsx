import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
    Autocomplete, Box, Typography, TextField, Button, Alert, InputAdornment,
    IconButton, Grid, CircularProgress, Chip,
} from '@mui/material';
import { Visibility, VisibilityOff, Layers, ArrowForward } from '@mui/icons-material';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import useAuthStore from '../../store/authStore';

const schema = yup.object({
    fullName: yup.string().required('Vui lòng nhập họ và tên'),
    username: yup
        .string()
        .min(3, 'Tên đăng nhập tối thiểu 3 ký tự')
        .max(50, 'Tên đăng nhập tối đa 50 ký tự')
        .required('Vui lòng nhập tên đăng nhập'),
    email: yup
        .string()
        .email('Email không đúng định dạng')
        .required('Vui lòng nhập email'),
    phone: yup
        .string()
        .matches(/^[0-9]{10,11}$/, 'Số điện thoại gồm 10-11 số')
        .nullable()
        .notRequired(),
    department: yup.string().nullable().notRequired(),
    password: yup
        .string()
        .min(6, 'Mật khẩu tối thiểu 6 ký tự')
        .required('Vui lòng nhập mật khẩu'),
    confirmPassword: yup
        .string()
        .oneOf([yup.ref('password'), null], 'Mật khẩu xác nhận không khớp')
        .required('Vui lòng xác nhận mật khẩu'),
}).required();

const DEPARTMENT_SUGGESTIONS = [
    'Ban Giám đốc',
    'Tổ Kỹ thuật - Hệ thống số',
    'Tổ Học liệu số',
    'Tổ Hành chính - Văn thư',
    'Tổ Kiểm định chất lượng',
    'Đơn vị phối hợp ngoài Trung tâm',
];

const Register = () => {
    const navigate = useNavigate();
    const { register: registerUser, isLoading } = useAuthStore();
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const { control, register, handleSubmit, formState: { errors } } = useForm({
        resolver: yupResolver(schema),
    });

    const onSubmit = async (data) => {
        setError('');
        const { confirmPassword, ...registerData } = data;
        const result = await registerUser(registerData);
        if (result.success) {
            navigate('/login');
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
                    maxWidth: 1040,
                    bgcolor: '#ffffff',
                    borderRadius: '24px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: { xs: 'column', md: 'row' },
                    boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.15)',
                    minHeight: 640,
                }}
            >
                {/* CỘT TRÁI: FORM ĐĂNG KÝ */}
                <Box
                    sx={{
                        flex: { xs: '1', md: '0 0 520px' },
                        p: { xs: 3.5, sm: 4.5, md: '40px 44px' },
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                    }}
                >
                    <Box>
                        {/* Header thương hiệu */}
                        <Box display="flex" alignItems="center" gap={1.2} mb={3}>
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
                            Tạo tài khoản
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#64748b', mb: 2.5 }}>
                            Đã có tài khoản?{' '}
                            <Link to="/login" style={{ color: '#133e2e', fontWeight: 600, textDecoration: 'underline' }}>
                                Đăng nhập ngay
                            </Link>
                        </Typography>

                        {/* Báo lỗi nếu có */}
                        {error && (
                            <Alert severity="error" sx={{ mb: 2, borderRadius: '8px', py: 0.5 }}>
                                {error}
                            </Alert>
                        )}

                        {/* Biểu mẫu đăng ký gọn gàng dạng Grid 2 cột */}
                        <form onSubmit={handleSubmit(onSubmit)}>
                            <Grid container spacing={1.5}>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" fontWeight={600} sx={{ color: '#475569', display: 'block', mb: 0.5 }}>
                                        Họ và tên *
                                    </Typography>
                                    <TextField
                                        {...register('fullName')}
                                        fullWidth
                                        size="small"
                                        placeholder="Nguyễn Văn A"
                                        error={!!errors.fullName}
                                        helperText={errors.fullName?.message}
                                        sx={{
                                            '& .MuiOutlinedInput-root': {
                                                borderRadius: '8px',
                                                bgcolor: '#ffffff',
                                                fontSize: '0.85rem',
                                                '& fieldset': { borderColor: '#e2e8f0' },
                                                '&:hover fieldset': { borderColor: '#cbd5e1' },
                                                '&.Mui-focused fieldset': { borderColor: '#133e2e', borderWidth: 1.5 },
                                            },
                                        }}
                                    />
                                </Grid>

                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" fontWeight={600} sx={{ color: '#475569', display: 'block', mb: 0.5 }}>
                                        Tên đăng nhập *
                                    </Typography>
                                    <TextField
                                        {...register('username')}
                                        fullWidth
                                        size="small"
                                        placeholder="username"
                                        error={!!errors.username}
                                        helperText={errors.username?.message}
                                        sx={{
                                            '& .MuiOutlinedInput-root': {
                                                borderRadius: '8px',
                                                bgcolor: '#ffffff',
                                                fontSize: '0.85rem',
                                                '& fieldset': { borderColor: '#e2e8f0' },
                                                '&:hover fieldset': { borderColor: '#cbd5e1' },
                                                '&.Mui-focused fieldset': { borderColor: '#133e2e', borderWidth: 1.5 },
                                            },
                                        }}
                                    />
                                </Grid>

                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" fontWeight={600} sx={{ color: '#475569', display: 'block', mb: 0.5 }}>
                                        Email *
                                    </Typography>
                                    <TextField
                                        {...register('email')}
                                        fullWidth
                                        size="small"
                                        placeholder="ten@qnu.edu.vn"
                                        error={!!errors.email}
                                        helperText={errors.email?.message}
                                        sx={{
                                            '& .MuiOutlinedInput-root': {
                                                borderRadius: '8px',
                                                bgcolor: '#ffffff',
                                                fontSize: '0.85rem',
                                                '& fieldset': { borderColor: '#e2e8f0' },
                                                '&:hover fieldset': { borderColor: '#cbd5e1' },
                                                '&.Mui-focused fieldset': { borderColor: '#133e2e', borderWidth: 1.5 },
                                            },
                                        }}
                                    />
                                </Grid>

                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" fontWeight={600} sx={{ color: '#475569', display: 'block', mb: 0.5 }}>
                                        Số điện thoại
                                    </Typography>
                                    <TextField
                                        {...register('phone')}
                                        fullWidth
                                        size="small"
                                        placeholder="0912345678"
                                        error={!!errors.phone}
                                        helperText={errors.phone?.message}
                                        sx={{
                                            '& .MuiOutlinedInput-root': {
                                                borderRadius: '8px',
                                                bgcolor: '#ffffff',
                                                fontSize: '0.85rem',
                                                '& fieldset': { borderColor: '#e2e8f0' },
                                                '&:hover fieldset': { borderColor: '#cbd5e1' },
                                                '&.Mui-focused fieldset': { borderColor: '#133e2e', borderWidth: 1.5 },
                                            },
                                        }}
                                    />
                                </Grid>

                                <Grid item xs={12}>
                                    <Typography variant="caption" fontWeight={600} sx={{ color: '#475569', display: 'block', mb: 0.5 }}>
                                        Đơn vị / Tổ chuyên môn
                                    </Typography>
                                    <Controller
                                        name="department"
                                        control={control}
                                        render={({ field }) => (
                                            <Autocomplete
                                                freeSolo
                                                size="small"
                                                options={DEPARTMENT_SUGGESTIONS}
                                                value={field.value || ''}
                                                onChange={(_, value) => field.onChange(value || '')}
                                                onInputChange={(_, value) => field.onChange(value)}
                                                renderInput={(params) => (
                                                    <TextField
                                                        {...params}
                                                        fullWidth
                                                        placeholder="Chọn tổ chuyên môn hoặc nhập đơn vị"
                                                        sx={{
                                                            '& .MuiOutlinedInput-root': {
                                                                borderRadius: '8px',
                                                                bgcolor: '#ffffff',
                                                                fontSize: '0.85rem',
                                                                '& fieldset': { borderColor: '#e2e8f0' },
                                                                '&:hover fieldset': { borderColor: '#cbd5e1' },
                                                                '&.Mui-focused fieldset': { borderColor: '#133e2e', borderWidth: 1.5 },
                                                            },
                                                        }}
                                                    />
                                                )}
                                            />
                                        )}
                                    />
                                </Grid>

                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" fontWeight={600} sx={{ color: '#475569', display: 'block', mb: 0.5 }}>
                                        Mật khẩu *
                                    </Typography>
                                    <TextField
                                        {...register('password')}
                                        fullWidth
                                        size="small"
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Tối thiểu 6 ký tự"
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
                                                fontSize: '0.85rem',
                                                '& fieldset': { borderColor: '#e2e8f0' },
                                                '&:hover fieldset': { borderColor: '#cbd5e1' },
                                                '&.Mui-focused fieldset': { borderColor: '#133e2e', borderWidth: 1.5 },
                                            },
                                        }}
                                    />
                                </Grid>

                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" fontWeight={600} sx={{ color: '#475569', display: 'block', mb: 0.5 }}>
                                        Xác nhận mật khẩu *
                                    </Typography>
                                    <TextField
                                        {...register('confirmPassword')}
                                        fullWidth
                                        size="small"
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        placeholder="Nhập lại mật khẩu"
                                        error={!!errors.confirmPassword}
                                        helperText={errors.confirmPassword?.message}
                                        slotProps={{
                                            input: {
                                                endAdornment: (
                                                    <InputAdornment position="end">
                                                        <IconButton
                                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                            edge="end"
                                                            size="small"
                                                        >
                                                            {showConfirmPassword ? <VisibilityOff sx={{ fontSize: 18 }} /> : <Visibility sx={{ fontSize: 18 }} />}
                                                        </IconButton>
                                                    </InputAdornment>
                                                ),
                                            },
                                        }}
                                        sx={{
                                            '& .MuiOutlinedInput-root': {
                                                borderRadius: '8px',
                                                bgcolor: '#ffffff',
                                                fontSize: '0.85rem',
                                                '& fieldset': { borderColor: '#e2e8f0' },
                                                '&:hover fieldset': { borderColor: '#cbd5e1' },
                                                '&.Mui-focused fieldset': { borderColor: '#133e2e', borderWidth: 1.5 },
                                            },
                                        }}
                                    />
                                </Grid>
                            </Grid>

                            {/* Nút đăng ký */}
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
                                    mt: 2.5,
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
                                {isLoading ? <CircularProgress size={22} color="inherit" /> : 'Đăng ký tài khoản'}
                            </Button>
                        </form>
                    </Box>

                    {/* Bản quyền */}
                    <Typography variant="caption" sx={{ color: '#94a3b8', fontSize: '0.725rem', textAlign: 'center', mt: 3, display: 'block' }}>
                        Trung tâm Số và Học liệu - Trường Đại học Quy Nhơn © 2026
                    </Typography>
                </Box>

                {/* CỘT PHẢI: MÀU XANH RỪNG THÔNG ĐỒNG BỘ */}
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
                            Tham gia Hệ thống QNU Work
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: 'rgba(255, 255, 255, 0.7)',
                                lineHeight: 1.6,
                                mb: 3,
                            }}
                        >
                            Đăng ký tài khoản để tiếp nhận công việc, phối hợp xử lý nhiệm vụ và trao đổi thông tin trực tuyến.
                        </Typography>

                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                            {['Tiếp nhận công việc', 'Báo cáo tiến độ', 'Đánh giá & Duyệt'].map((item) => (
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

                    <Box sx={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: '0.75rem', textAlign: 'right' }}>
                        Phiên bản 2.0
                    </Box>
                </Box>
            </Box>
        </Box>
    );
};

export default Register;

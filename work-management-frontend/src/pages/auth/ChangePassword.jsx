import { useState } from 'react';
import {
    Box, Typography, Card, CardContent, TextField, Button,
    InputAdornment, IconButton, Alert, CircularProgress, Grid,
} from '@mui/material';
import {
    Lock, Visibility, VisibilityOff, ArrowBack, Shield,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { authApi } from '../../api/authApi';
import toast from 'react-hot-toast';

const schema = yup.object({
    currentPassword: yup.string().required('Vui lòng nhập mật khẩu hiện tại'),
    newPassword: yup
        .string()
        .min(6, 'Mật khẩu tối thiểu 6 ký tự')
        .required('Vui lòng nhập mật khẩu mới'),
    confirmPassword: yup
        .string()
        .oneOf([yup.ref('newPassword'), null], 'Mật khẩu xác nhận không khớp')
        .required('Vui lòng xác nhận mật khẩu'),
}).required();

const ChangePassword = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const { register, handleSubmit, reset, formState: { errors } } = useForm({
        resolver: yupResolver(schema),
    });

    const onSubmit = async (data) => {
        setLoading(true);
        try {
            await authApi.changePassword({
                currentPassword: data.currentPassword,
                newPassword: data.newPassword,
            });
            toast.success('Đổi mật khẩu thành công');
            reset();
        } catch (error) {
            // Error đã được xử lý bởi interceptor
        } finally {
            setLoading(false);
        }
    };

    return (
        <Box className="fade-in">
            <Box display="flex" alignItems="center" gap={2} mb={3}>
                <IconButton
                    onClick={() => navigate('/dashboard')}
                    sx={{ bgcolor: 'white', border: '1px solid #e2e8f0' }}
                >
                    <ArrowBack />
                </IconButton>
                <Box>
                    <Typography variant="h4" fontWeight={700}>
                        Đổi mật khẩu
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                        Cập nhật mật khẩu để bảo vệ tài khoản của bạn
                    </Typography>
                </Box>
            </Box>

            <Grid container spacing={3}>
                <Grid item xs={12} md={8}>
                    <Card>
                        <CardContent sx={{ p: 4 }}>
                            <form onSubmit={handleSubmit(onSubmit)}>
                                <Box mb={3}>
                                    <Typography variant="body2" fontWeight={600} mb={1} sx={{ color: '#334155' }}>
                                        Mật khẩu hiện tại <span style={{ color: '#ef4444' }}>*</span>
                                    </Typography>
                                    <TextField
                                        {...register('currentPassword')}
                                        fullWidth
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Nhập mật khẩu hiện tại"
                                        error={!!errors.currentPassword}
                                        helperText={errors.currentPassword?.message}
                                        slotProps={{
                                            input: {
                                                startAdornment: (
                                                    <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                        <Lock sx={{ color: '#94a3b8', fontSize: 20 }} />
                                                    </InputAdornment>
                                                ),
                                            },
                                        }}
                                    />
                                </Box>

                                <Box mb={3}>
                                    <Typography variant="body2" fontWeight={600} mb={1} sx={{ color: '#334155' }}>
                                        Mật khẩu mới <span style={{ color: '#ef4444' }}>*</span>
                                    </Typography>
                                    <TextField
                                        {...register('newPassword')}
                                        fullWidth
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Tối thiểu 6 ký tự"
                                        error={!!errors.newPassword}
                                        helperText={errors.newPassword?.message}
                                        slotProps={{
                                            input: {
                                                startAdornment: (
                                                    <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                        <Lock sx={{ color: '#94a3b8', fontSize: 20 }} />
                                                    </InputAdornment>
                                                ),
                                                endAdornment: (
                                                    <InputAdornment position="end">
                                                        <IconButton
                                                            onClick={() => setShowPassword(!showPassword)}
                                                            edge="end"
                                                            size="small"
                                                        >
                                                            {showPassword ? <VisibilityOff /> : <Visibility />}
                                                        </IconButton>
                                                    </InputAdornment>
                                                ),
                                            },
                                        }}
                                    />
                                </Box>

                                <Box mb={4}>
                                    <Typography variant="body2" fontWeight={600} mb={1} sx={{ color: '#334155' }}>
                                        Xác nhận mật khẩu mới <span style={{ color: '#ef4444' }}>*</span>
                                    </Typography>
                                    <TextField
                                        {...register('confirmPassword')}
                                        fullWidth
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Nhập lại mật khẩu mới"
                                        error={!!errors.confirmPassword}
                                        helperText={errors.confirmPassword?.message}
                                        slotProps={{
                                            input: {
                                                startAdornment: (
                                                    <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                        <Lock sx={{ color: '#94a3b8', fontSize: 20 }} />
                                                    </InputAdornment>
                                                ),
                                            },
                                        }}
                                    />
                                </Box>

                                <Box display="flex" gap={2} justifyContent="flex-end">
                                    <Button
                                        variant="outlined"
                                        onClick={() => reset()}
                                        disabled={loading}
                                    >
                                        Hủy
                                    </Button>
                                    <Button
                                        type="submit"
                                        variant="contained"
                                        disabled={loading}
                                        startIcon={loading ? <CircularProgress size={18} color="inherit" /> : null}
                                    >
                                        {loading ? 'Đang xử lý...' : 'Cập nhật mật khẩu'}
                                    </Button>
                                </Box>
                            </form>
                        </CardContent>
                    </Card>
                </Grid>

                <Grid item xs={12} md={4}>
                    <Card sx={{ bgcolor: '#eff6ff', border: '1px solid #bfdbfe' }}>
                        <CardContent sx={{ p: 3 }}>
                            <Box display="flex" alignItems="center" gap={1.5} mb={2}>
                                <Box
                                    sx={{
                                        width: 40, height: 40, borderRadius: 2,
                                        bgcolor: '#dbeafe', color: '#2563eb',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    }}
                                >
                                    <Shield />
                                </Box>
                                <Typography variant="h6" fontWeight={600}>
                                    Bảo mật
                                </Typography>
                            </Box>
                            <Typography variant="body2" color="textSecondary" sx={{ lineHeight: 1.7 }}>
                                Để bảo vệ tài khoản, mật khẩu của bạn nên:
                            </Typography>
                            <Box component="ul" sx={{ pl: 2, mt: 1.5, color: '#475569' }}>
                                <Typography component="li" variant="body2" mb={0.8}>
                                    Có ít nhất 6 ký tự
                                </Typography>
                                <Typography component="li" variant="body2" mb={0.8}>
                                    Bao gồm chữ hoa và chữ thường
                                </Typography>
                                <Typography component="li" variant="body2" mb={0.8}>
                                    Có ít nhất 1 số
                                </Typography>
                                <Typography component="li" variant="body2">
                                    Không sử dụng thông tin cá nhân
                                </Typography>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        </Box>
    );
};

export default ChangePassword;
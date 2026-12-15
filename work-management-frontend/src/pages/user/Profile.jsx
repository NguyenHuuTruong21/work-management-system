import { useState, useRef } from 'react';
import {
    Box, Typography, Card, CardContent, Grid, Avatar, Chip,
    Button, Divider, TextField, Stack, InputAdornment, IconButton,
    CircularProgress, Alert, Paper,
} from '@mui/material';
import {
    Edit, Save, Cancel, Email, Phone, Business,
    CalendarToday, Shield, CameraAlt, CheckCircle,
} from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import dayjs from 'dayjs';
import useAuthStore from '../../store/authStore';
import { userApi } from '../../api/userApi';
import { getAssetUrl } from '../../utils/url';
import toast from 'react-hot-toast';

const schema = yup.object({
    fullName: yup.string().required('Vui lòng nhập họ tên'),
    email: yup.string().email('Email không hợp lệ').required('Vui lòng nhập email'),
    phone: yup
        .string()
        .test('phone-validation', 'Số điện thoại không hợp lệ (10-11 số)', (value) => {
            if (!value || value.trim() === '') return true;
            return /^[0-9]{10,11}$/.test(value.trim());
        })
        .nullable(),
    department: yup.string().nullable(),
}).required();

const Profile = () => {
    const { user, updateUser } = useAuthStore();
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const avatarInputRef = useRef(null);

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm({
        resolver: yupResolver(schema),
        defaultValues: {
            fullName: user?.fullName || '',
            email: user?.email || '',
            phone: user?.phone || '',
            department: user?.department || '',
        },
    });

    const getRoleColor = (role) => ({
        ADMIN: '#ef4444',
        DIRECTOR: '#7c3aed',
        MANAGER: '#2563eb',
        STAFF: '#10b981',
        REVIEWER: '#f59e0b',
    }[role] || '#64748b');

    const getRoleLabel = (role) => ({
        ADMIN: 'Quản trị viên',
        DIRECTOR: 'Giám đốc',
        MANAGER: 'Trưởng nhóm',
        STAFF: 'Nhân viên',
        REVIEWER: 'Kiểm tra viên',
    }[role] || role);

    const handleEdit = () => {
        reset({
            fullName: user?.fullName || '',
            email: user?.email || '',
            phone: user?.phone || '',
            department: user?.department || '',
        });
        setIsEditing(true);
    };

    const handleCancel = () => {
        setIsEditing(false);
        reset();
    };

    const handleAvatarClick = () => {
        avatarInputRef.current?.click();
    };

    const handleAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            toast.error('Vui lòng chọn file hình ảnh');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast.error('Dung lượng ảnh tối đa 5MB');
            return;
        }

        setUploadingAvatar(true);
        try {
            const res = await userApi.uploadAvatar(file);
            const updated = res.data.data;
            updateUser(updated);
            toast.success('Cập nhật ảnh đại diện thành công');
        } catch (error) {
            toast.error('Không thể tải ảnh đại diện lên');
        } finally {
            setUploadingAvatar(false);
            if (e.target) e.target.value = '';
        }
    };

    const onSubmit = async (data) => {
        setLoading(true);
        try {
            const res = await userApi.updateProfile(data);
            const updated = res.data.data;
            updateUser(updated);
            toast.success('Cập nhật thông tin thành công');
            setIsEditing(false);
        } catch (error) {
            // Error handled by interceptor
        } finally {
            setLoading(false);
        }
    };

    return (
        <Box className="fade-in">
            {/* Hidden avatar file input */}
            <input
                type="file"
                ref={avatarInputRef}
                hidden
                accept="image/*"
                onChange={handleAvatarChange}
            />

            {/* Header */}
            <Box mb={3}>
                <Typography variant="h4" fontWeight={700}>
                    Trang cá nhân
                </Typography>
                <Typography variant="body2" color="textSecondary">
                    Quản lý thông tin tài khoản của bạn
                </Typography>
            </Box>

            <Grid container spacing={3}>
                {/* Left: Avatar Card */}
                <Grid item xs={12} md={4}>
                    <Card>
                        <CardContent sx={{ p: 3, textAlign: 'center' }}>
                            <Box sx={{ position: 'relative', display: 'inline-block', mb: 2 }}>
                                <Avatar
                                    src={getAssetUrl(user?.avatarUrl)}
                                    sx={{
                                        width: 120,
                                        height: 120,
                                        bgcolor: getRoleColor(user?.role),
                                        fontSize: '3rem',
                                        fontWeight: 600,
                                    }}
                                >
                                    {user?.fullName?.charAt(0)}
                                </Avatar>
                                <IconButton
                                    onClick={handleAvatarClick}
                                    disabled={uploadingAvatar}
                                    title="Đổi ảnh đại diện"
                                    sx={{
                                        position: 'absolute',
                                        bottom: 4,
                                        right: 4,
                                        bgcolor: '#2563eb',
                                        color: 'white',
                                        '&:hover': { bgcolor: '#1d4ed8' },
                                        boxShadow: '0 4px 12px rgba(37,99,235,0.3)',
                                    }}
                                    size="small"
                                >
                                    {uploadingAvatar ? (
                                        <CircularProgress size={16} sx={{ color: 'white' }} />
                                    ) : (
                                        <CameraAlt sx={{ fontSize: 16 }} />
                                    )}
                                </IconButton>
                            </Box>

                            <Typography variant="h5" fontWeight={700} mb={0.5}>
                                {user?.fullName}
                            </Typography>
                            <Typography variant="body2" color="textSecondary" mb={2}>
                                @{user?.username}
                            </Typography>

                            <Chip
                                label={getRoleLabel(user?.role)}
                                sx={{
                                    bgcolor: getRoleColor(user?.role) + '15',
                                    color: getRoleColor(user?.role),
                                    fontWeight: 600,
                                    mb: 3,
                                }}
                            />

                            <Divider sx={{ my: 2 }} />

                            <Stack spacing={1.5} textAlign="left">
                                <Box display="flex" alignItems="center" gap={1.5}>
                                    <Email sx={{ color: '#94a3b8', fontSize: 20 }} />
                                    <Typography variant="body2">{user?.email}</Typography>
                                </Box>
                                {user?.phone && (
                                    <Box display="flex" alignItems="center" gap={1.5}>
                                        <Phone sx={{ color: '#94a3b8', fontSize: 20 }} />
                                        <Typography variant="body2">{user?.phone}</Typography>
                                    </Box>
                                )}
                                {user?.department && (
                                    <Box display="flex" alignItems="center" gap={1.5}>
                                        <Business sx={{ color: '#94a3b8', fontSize: 20 }} />
                                        <Typography variant="body2">{user?.department}</Typography>
                                    </Box>
                                )}
                            </Stack>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Right: Info */}
                <Grid item xs={12} md={8}>
                    <Card sx={{ mb: 3 }}>
                        <CardContent sx={{ p: 3 }}>
                            <Box
                                display="flex"
                                justifyContent="space-between"
                                alignItems="center"
                                mb={3}
                            >
                                <Box>
                                    <Typography variant="h6" fontWeight={600}>
                                        Thông tin cá nhân
                                    </Typography>
                                    <Typography variant="body2" color="textSecondary">
                                        Cập nhật thông tin cá nhân của bạn
                                    </Typography>
                                </Box>
                                {!isEditing ? (
                                    <Button
                                        variant="outlined"
                                        startIcon={<Edit />}
                                        onClick={handleEdit}
                                    >
                                        Chỉnh sửa
                                    </Button>
                                ) : (
                                    <Stack direction="row" spacing={1}>
                                        <Button
                                            variant="outlined"
                                            startIcon={<Cancel />}
                                            onClick={handleCancel}
                                            disabled={loading}
                                        >
                                            Hủy
                                        </Button>
                                        <Button
                                            variant="contained"
                                            startIcon={
                                                loading ? (
                                                    <CircularProgress size={18} color="inherit" />
                                                ) : (
                                                    <Save />
                                                )
                                            }
                                            onClick={handleSubmit(onSubmit)}
                                            disabled={loading}
                                        >
                                            {loading ? 'Đang lưu...' : 'Lưu'}
                                        </Button>
                                    </Stack>
                                )}
                            </Box>

                            <form onSubmit={handleSubmit(onSubmit)}>
                                <Grid container spacing={2.5}>
                                    <Grid item xs={12} sm={6}>
                                        <Typography
                                            variant="body2"
                                            fontWeight={600}
                                            mb={1}
                                            sx={{ color: '#334155' }}
                                        >
                                            Tên đăng nhập
                                        </Typography>
                                        <TextField
                                            fullWidth
                                            value={user?.username}
                                            disabled
                                            slotProps={{ input: { readOnly: true } }}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={6}>
                                        <Typography
                                            variant="body2"
                                            fontWeight={600}
                                            mb={1}
                                            sx={{ color: '#334155' }}
                                        >
                                            Họ và tên
                                        </Typography>
                                        <TextField
                                            {...register('fullName')}
                                            fullWidth
                                            disabled={!isEditing}
                                            error={!!errors.fullName}
                                            helperText={errors.fullName?.message}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={6}>
                                        <Typography
                                            variant="body2"
                                            fontWeight={600}
                                            mb={1}
                                            sx={{ color: '#334155' }}
                                        >
                                            Email
                                        </Typography>
                                        <TextField
                                            {...register('email')}
                                            fullWidth
                                            disabled={!isEditing}
                                            error={!!errors.email}
                                            helperText={errors.email?.message}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={6}>
                                        <Typography
                                            variant="body2"
                                            fontWeight={600}
                                            mb={1}
                                            sx={{ color: '#334155' }}
                                        >
                                            Số điện thoại
                                        </Typography>
                                        <TextField
                                            {...register('phone')}
                                            fullWidth
                                            disabled={!isEditing}
                                            error={!!errors.phone}
                                            helperText={errors.phone?.message}
                                        />
                                    </Grid>

                                    <Grid item xs={12}>
                                        <Typography
                                            variant="body2"
                                            fontWeight={600}
                                            mb={1}
                                            sx={{ color: '#334155' }}
                                        >
                                            Phòng ban
                                        </Typography>
                                        <TextField
                                            {...register('department')}
                                            fullWidth
                                            disabled={!isEditing}
                                            error={!!errors.department}
                                            helperText={errors.department?.message}
                                        />
                                    </Grid>
                                </Grid>
                            </form>
                        </CardContent>
                    </Card>

                    {/* Security */}
                    <Card>
                        <CardContent sx={{ p: 3 }}>
                            <Box display="flex" alignItems="center" gap={1.5} mb={2}>
                                <Box
                                    sx={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: 2,
                                        bgcolor: '#fef2f2',
                                        color: '#ef4444',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Shield />
                                </Box>
                                <Box>
                                    <Typography variant="h6" fontWeight={600}>
                                        Bảo mật
                                    </Typography>
                                    <Typography variant="body2" color="textSecondary">
                                        Quản lý mật khẩu và bảo mật tài khoản
                                    </Typography>
                                </Box>
                            </Box>

                            <Divider sx={{ my: 2 }} />

                            <Box
                                display="flex"
                                justifyContent="space-between"
                                alignItems="center"
                                flexWrap="wrap"
                                gap={2}
                            >
                                <Box>
                                    <Typography variant="body2" fontWeight={600}>
                                        Mật khẩu
                                    </Typography>
                                    <Typography variant="caption" color="textSecondary">
                                        Đổi mật khẩu để bảo vệ tài khoản
                                    </Typography>
                                </Box>
                                <Button variant="outlined" href="/change-password">
                                    Đổi mật khẩu
                                </Button>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        </Box>
    );
};

export default Profile;
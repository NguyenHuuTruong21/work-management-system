import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Typography, Card, CardContent, Grid, Avatar, Chip,
    Button, Divider, IconButton, Stack, CircularProgress, Paper,
} from '@mui/material';
import {
    ArrowBack, Edit, Email, Phone, Business, Badge,
    CheckCircle, Cancel, CalendarToday, Lock, LockOpen, Assignment,
} from '@mui/icons-material';
import { userApi } from '../../api/userApi';
import { getAssetUrl } from '../../utils/url';
import UserFormDialog from '../../components/user/UserFormDialog';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const UserDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [editOpen, setEditOpen] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        fetchUser();
    }, [id]);

    const fetchUser = async () => {
        try {
            const res = await userApi.getById(id);
            setUser(res.data.data);
        } catch (error) {
            setUser(null);
            toast.error('Không thể tải thông tin người dùng');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleLock = async () => {
        if (!user) return;
        setActionLoading(true);
        try {
            if (user.accountLocked) {
                await userApi.unlock(user.id);
                toast.success('Đã mở khóa tài khoản');
            } else {
                await userApi.lock(user.id);
                toast.success('Đã khóa tài khoản');
            }
            fetchUser();
        } catch (error) {
            // Handled
        } finally {
            setActionLoading(false);
        }
    };

    const handleToggleActive = async () => {
        if (!user) return;
        setActionLoading(true);
        try {
            if (user.isActive) {
                await userApi.deactivate(user.id);
                toast.success('Đã vô hiệu hóa tài khoản');
            } else {
                await userApi.activate(user.id);
                toast.success('Đã kích hoạt tài khoản');
            }
            fetchUser();
        } catch (error) {
            // Handled
        } finally {
            setActionLoading(false);
        }
    };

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

    if (loading) {
        return (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
                <CircularProgress />
            </Box>
        );
    }

    if (!user) {
        return (
            <Box>
                <Typography color="textSecondary" mb={2}>
                    Không tìm thấy người dùng hoặc bạn không có quyền truy cập.
                </Typography>
                <Button startIcon={<ArrowBack />} onClick={() => navigate('/users')}>
                    Quay lại danh sách
                </Button>
            </Box>
        );
    }

    return (
        <Box className="fade-in">
            {/* Header */}
            <Box display="flex" alignItems="center" gap={2} mb={3}>
                <IconButton
                    onClick={() => navigate('/users')}
                    sx={{ bgcolor: 'white', border: '1px solid #e2e8f0' }}
                >
                    <ArrowBack />
                </IconButton>
                <Box sx={{ flex: 1 }}>
                    <Typography variant="h4" fontWeight={700}>
                        Chi tiết người dùng
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                        Thông tin chi tiết về {user?.fullName}
                    </Typography>
                </Box>
                <Button
                    variant="contained"
                    startIcon={<Edit />}
                    onClick={() => setEditOpen(true)}
                >
                    Chỉnh sửa
                </Button>
            </Box>

            <Grid container spacing={3}>
                {/* Left: Profile Card */}
                <Grid item xs={12} md={4}>
                    <Card>
                        <CardContent sx={{ p: 3, textAlign: 'center' }}>
                            <Avatar
                                src={getAssetUrl(user?.avatarUrl)}
                                sx={{
                                    width: 100,
                                    height: 100,
                                    mx: 'auto',
                                    mb: 2,
                                    bgcolor: getRoleColor(user?.role),
                                    fontSize: '2.5rem',
                                    fontWeight: 600,
                                }}
                            >
                                {user?.fullName?.charAt(0)}
                            </Avatar>

                            <Typography variant="h5" fontWeight={700} mb={0.5}>
                                {user?.fullName}
                            </Typography>
                            <Typography variant="body2" color="textSecondary" mb={2}>
                                @{user?.username}
                            </Typography>

                            <Stack
                                direction="row"
                                spacing={1}
                                justifyContent="center"
                                mb={3}
                            >
                                <Chip
                                    label={getRoleLabel(user?.role)}
                                    size="small"
                                    sx={{
                                        bgcolor: getRoleColor(user?.role) + '15',
                                        color: getRoleColor(user?.role),
                                        fontWeight: 600,
                                    }}
                                />
                                {user?.isActive ? (
                                    <Chip
                                        label="Hoạt động"
                                        size="small"
                                        sx={{
                                            bgcolor: '#ecfdf5',
                                            color: '#10b981',
                                            fontWeight: 600,
                                        }}
                                    />
                                ) : (
                                    <Chip
                                        label="Vô hiệu"
                                        size="small"
                                        sx={{
                                            bgcolor: '#f1f5f9',
                                            color: '#64748b',
                                            fontWeight: 600,
                                        }}
                                    />
                                )}
                            </Stack>

                            <Divider sx={{ my: 2 }} />

                            <Stack spacing={2}>
                                <Box display="flex" alignItems="center" gap={1.5}>
                                    <Email sx={{ color: '#94a3b8', fontSize: 20 }} />
                                    <Typography variant="body2" sx={{ color: '#0f172a' }}>
                                        {user?.email}
                                    </Typography>
                                </Box>
                                {user?.phone && (
                                    <Box display="flex" alignItems="center" gap={1.5}>
                                        <Phone sx={{ color: '#94a3b8', fontSize: 20 }} />
                                        <Typography variant="body2" sx={{ color: '#0f172a' }}>
                                            {user?.phone}
                                        </Typography>
                                    </Box>
                                )}
                                {user?.department && (
                                    <Box display="flex" alignItems="center" gap={1.5}>
                                        <Business sx={{ color: '#94a3b8', fontSize: 20 }} />
                                        <Typography variant="body2" sx={{ color: '#0f172a' }}>
                                            {user?.department}
                                        </Typography>
                                    </Box>
                                )}
                            </Stack>

                            <Divider sx={{ my: 2 }} />

                            <Stack spacing={1}>
                                <Button
                                    fullWidth
                                    variant="outlined"
                                    onClick={handleToggleLock}
                                    disabled={actionLoading}
                                    startIcon={
                                        user?.accountLocked ? <LockOpen /> : <Lock />
                                    }
                                    sx={{
                                        color: user?.accountLocked
                                            ? '#10b981'
                                            : '#f59e0b',
                                        borderColor: user?.accountLocked
                                            ? '#10b981'
                                            : '#f59e0b',
                                    }}
                                >
                                    {user?.accountLocked ? 'Mở khóa' : 'Khóa tài khoản'}
                                </Button>
                                <Button
                                    fullWidth
                                    variant="outlined"
                                    onClick={handleToggleActive}
                                    disabled={actionLoading}
                                    startIcon={user?.isActive ? <Cancel /> : <CheckCircle />}
                                    color={user?.isActive ? 'error' : 'success'}
                                >
                                    {user?.isActive ? 'Vô hiệu hóa' : 'Kích hoạt'}
                                </Button>
                            </Stack>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Right: Info */}
                <Grid item xs={12} md={8}>
                    <Card sx={{ mb: 3 }}>
                        <CardContent sx={{ p: 3 }}>
                            <Typography variant="h6" fontWeight={600} mb={2}>
                                Thông tin cơ bản
                            </Typography>
                            <Grid container spacing={3}>
                                <InfoItem icon={<Badge />} label="Họ và tên" value={user?.fullName} />
                                <InfoItem icon={<Email />} label="Email" value={user?.email} />
                                <InfoItem
                                    icon={<Phone />}
                                    label="Số điện thoại"
                                    value={user?.phone || '—'}
                                />
                                <InfoItem
                                    icon={<Business />}
                                    label="Phòng ban"
                                    value={user?.department || '—'}
                                />
                                <InfoItem
                                    icon={<Badge />}
                                    label="Vai trò"
                                    value={getRoleLabel(user?.role)}
                                />
                                <InfoItem
                                    icon={<CalendarToday />}
                                    label="Ngày tạo"
                                    value={dayjs(user?.createdAt).format('DD/MM/YYYY HH:mm')}
                                />
                                <InfoItem
                                    icon={<CalendarToday />}
                                    label="Đăng nhập cuối"
                                    value={
                                        user?.lastLogin
                                            ? dayjs(user.lastLogin).format('DD/MM/YYYY HH:mm')
                                            : 'Chưa đăng nhập'
                                    }
                                />
                            </Grid>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent sx={{ p: 3 }}>
                            <Typography variant="h6" fontWeight={600} mb={2}>
                                Hoạt động gần đây
                            </Typography>
                            <Paper
                                elevation={0}
                                sx={{
                                    p: 4,
                                    textAlign: 'center',
                                    bgcolor: '#f8fafc',
                                    borderRadius: 2,
                                    border: '1px dashed #cbd5e1',
                                }}
                            >
                                <Assignment sx={{ fontSize: 40, color: '#cbd5e1', mb: 1 }} />
                                <Typography color="textSecondary">
                                    Chưa có hoạt động nào
                                </Typography>
                            </Paper>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            <UserFormDialog
                open={editOpen}
                user={user}
                onClose={() => setEditOpen(false)}
                onSuccess={fetchUser}
            />
        </Box>
    );
};

const InfoItem = ({ icon, label, value }) => (
    <Grid item xs={12} sm={6}>
        <Box display="flex" gap={1.5}>
            <Box
                sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 2,
                    bgcolor: '#f1f5f9',
                    color: '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                }}
            >
                {icon}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="caption" color="textSecondary">
                    {label}
                </Typography>
                <Typography variant="body2" fontWeight={500} noWrap>
                    {value}
                </Typography>
            </Box>
        </Box>
    </Grid>
);

export default UserDetail;
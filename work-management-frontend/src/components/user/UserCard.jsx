import {
    Card, CardContent, Box, Typography, Avatar, Chip,
    IconButton, Stack, Tooltip, Divider,
} from '@mui/material';
import {
    Edit, Delete, Lock, LockOpen, CheckCircle, Cancel,
    Email, Phone, Business, Visibility,
} from '@mui/icons-material';
import { getAssetUrl } from '../../utils/url';

const UserCard = ({ user, onView, onEdit, onDelete, onToggleLock, onToggleActive }) => {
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

    return (
        <Card
            sx={{
                height: '100%',
                transition: 'all 0.25s ease',
                '&:hover': {
                    transform: 'translateY(-2px)',
                    boxShadow: '0 8px 20px -6px rgba(15,23,42,0.12)',
                },
            }}
        >
            <CardContent sx={{ p: 2.5 }}>
                {/* Header */}
                <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                    <Avatar
                        src={getAssetUrl(user.avatarUrl)}
                        sx={{
                            width: 56,
                            height: 56,
                            bgcolor: getRoleColor(user.role),
                            fontSize: '1.25rem',
                            fontWeight: 600,
                        }}
                    >
                        {user.fullName?.charAt(0)}
                    </Avatar>
                    <Stack direction="row" spacing={0.5}>
                        {onView && (
                            <Tooltip title="Xem chi tiết">
                                <IconButton size="small" onClick={() => onView(user)}>
                                    <Visibility sx={{ fontSize: 18 }} />
                                </IconButton>
                            </Tooltip>
                        )}
                        <Tooltip title="Chỉnh sửa">
                            <IconButton size="small" onClick={() => onEdit(user)}>
                                <Edit sx={{ fontSize: 18 }} />
                            </IconButton>
                        </Tooltip>
                        <Tooltip title="Xóa">
                            <IconButton size="small" color="error" onClick={() => onDelete(user)}>
                                <Delete sx={{ fontSize: 18 }} />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                </Box>

                {/* Name + Role */}
                <Typography variant="h6" fontWeight={600} sx={{ color: '#0f172a' }} noWrap>
                    {user.fullName}
                </Typography>
                <Box display="flex" gap={0.75} mt={0.5} mb={1.5}>
                    <Chip
                        label={getRoleLabel(user.role)}
                        size="small"
                        sx={{
                            height: 22,
                            fontSize: '0.6875rem',
                            fontWeight: 600,
                            bgcolor: getRoleColor(user.role) + '15',
                            color: getRoleColor(user.role),
                        }}
                    />
                    {user.isActive ? (
                        <Chip
                            label="Hoạt động"
                            size="small"
                            sx={{
                                height: 22,
                                fontSize: '0.6875rem',
                                fontWeight: 600,
                                bgcolor: '#ecfdf5',
                                color: '#10b981',
                            }}
                        />
                    ) : (
                        <Chip
                            label="Vô hiệu hóa"
                            size="small"
                            sx={{
                                height: 22,
                                fontSize: '0.6875rem',
                                fontWeight: 600,
                                bgcolor: '#f1f5f9',
                                color: '#64748b',
                            }}
                        />
                    )}
                    {user.accountLocked && (
                        <Chip
                            label="Bị khóa"
                            size="small"
                            sx={{
                                height: 22,
                                fontSize: '0.6875rem',
                                fontWeight: 600,
                                bgcolor: '#fef2f2',
                                color: '#ef4444',
                            }}
                        />
                    )}
                </Box>

                <Divider sx={{ my: 1.5 }} />

                {/* Info */}
                <Stack spacing={1}>
                    <Box display="flex" alignItems="center" gap={1}>
                        <Email sx={{ fontSize: 16, color: '#94a3b8' }} />
                        <Typography variant="body2" color="textSecondary" noWrap>
                            {user.email}
                        </Typography>
                    </Box>
                    {user.phone && (
                        <Box display="flex" alignItems="center" gap={1}>
                            <Phone sx={{ fontSize: 16, color: '#94a3b8' }} />
                            <Typography variant="body2" color="textSecondary">
                                {user.phone}
                            </Typography>
                        </Box>
                    )}
                    {user.department && (
                        <Box display="flex" alignItems="center" gap={1}>
                            <Business sx={{ fontSize: 16, color: '#94a3b8' }} />
                            <Typography variant="body2" color="textSecondary" noWrap>
                                {user.department}
                            </Typography>
                        </Box>
                    )}
                </Stack>

                {/* Actions */}
                <Box display="flex" gap={1} mt={2}>
                    <Tooltip title={user.accountLocked ? 'Mở khóa' : 'Khóa tài khoản'}>
                        <IconButton
                            size="small"
                            onClick={() => onToggleLock(user)}
                            sx={{
                                bgcolor: user.accountLocked ? '#ecfdf5' : '#fffbeb',
                                color: user.accountLocked ? '#10b981' : '#f59e0b',
                                '&:hover': {
                                    bgcolor: user.accountLocked ? '#d1fae5' : '#fef3c7',
                                },
                            }}
                        >
                            {user.accountLocked ? (
                                <LockOpen sx={{ fontSize: 18 }} />
                            ) : (
                                <Lock sx={{ fontSize: 18 }} />
                            )}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title={user.isActive ? 'Vô hiệu hóa' : 'Kích hoạt'}>
                        <IconButton
                            size="small"
                            onClick={() => onToggleActive(user)}
                            sx={{
                                bgcolor: user.isActive ? '#fef2f2' : '#ecfdf5',
                                color: user.isActive ? '#ef4444' : '#10b981',
                                '&:hover': {
                                    bgcolor: user.isActive ? '#fee2e2' : '#d1fae5',
                                },
                            }}
                        >
                            {user.isActive ? (
                                <Cancel sx={{ fontSize: 18 }} />
                            ) : (
                                <CheckCircle sx={{ fontSize: 18 }} />
                            )}
                        </IconButton>
                    </Tooltip>
                </Box>
            </CardContent>
        </Card>
    );
};

export default UserCard;
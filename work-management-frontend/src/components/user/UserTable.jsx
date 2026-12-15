import {
    Box, Table, TableBody, TableCell, TableContainer, TableHead,
    TableRow, Avatar, Typography, Chip, IconButton, Tooltip,
    Stack, Checkbox, LinearProgress,
} from '@mui/material';
import {
    Edit, Delete, Lock, LockOpen, CheckCircle, Cancel, Visibility,
} from '@mui/icons-material';
import { getAssetUrl } from '../../utils/url';

const UserTable = ({
    users,
    selected,
    onSelectAll,
    onSelectOne,
    onView,
    onEdit,
    onDelete,
    onToggleLock,
    onToggleActive,
    loading,
}) => {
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

    const isSelected = (id) => selected.indexOf(id) !== -1;

    if (loading) {
        return (
            <Box sx={{ p: 3 }}>
                <LinearProgress />
            </Box>
        );
    }

    if (!users || users.length === 0) {
        return (
            <Box textAlign="center" py={6}>
                <Typography color="textSecondary">Chưa có người dùng nào</Typography>
            </Box>
        );
    }

    return (
        <TableContainer>
            <Table>
                <TableHead>
                    <TableRow>
                        <TableCell padding="checkbox">
                            <Checkbox
                                indeterminate={
                                    selected.length > 0 && selected.length < users.length
                                }
                                checked={
                                    users.length > 0 && selected.length === users.length
                                }
                                onChange={onSelectAll}
                            />
                        </TableCell>
                        <TableCell>Người dùng</TableCell>
                        <TableCell>Liên hệ</TableCell>
                        <TableCell>Vai trò</TableCell>
                        <TableCell>Phòng ban</TableCell>
                        <TableCell>Trạng thái</TableCell>
                        <TableCell align="right">Thao tác</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {users.map((user) => {
                        const isItemSelected = isSelected(user.id);

                        return (
                            <TableRow
                                key={user.id}
                                hover
                                selected={isItemSelected}
                                sx={{ '&:hover': { bgcolor: '#f8fafc' } }}
                            >
                                <TableCell padding="checkbox">
                                    <Checkbox
                                        checked={isItemSelected}
                                        onChange={(e) => onSelectOne(e, user.id)}
                                    />
                                </TableCell>
                                <TableCell>
                                    <Box display="flex" alignItems="center" gap={1.5}>
                                        <Avatar
                                            src={getAssetUrl(user.avatarUrl)}
                                            sx={{
                                                width: 40,
                                                height: 40,
                                                bgcolor: getRoleColor(user.role),
                                                fontSize: '0.875rem',
                                                fontWeight: 600,
                                            }}
                                        >
                                            {user.fullName?.charAt(0)}
                                        </Avatar>
                                        <Box>
                                            <Typography variant="body2" fontWeight={600}>
                                                {user.fullName}
                                            </Typography>
                                            <Typography
                                                variant="caption"
                                                color="textSecondary"
                                            >
                                                @{user.username}
                                            </Typography>
                                        </Box>
                                    </Box>
                                </TableCell>
                                <TableCell>
                                    <Typography variant="body2">{user.email}</Typography>
                                    {user.phone && (
                                        <Typography variant="caption" color="textSecondary">
                                            {user.phone}
                                        </Typography>
                                    )}
                                </TableCell>
                                <TableCell>
                                    <Chip
                                        label={getRoleLabel(user.role)}
                                        size="small"
                                        sx={{
                                            height: 24,
                                            fontSize: '0.6875rem',
                                            fontWeight: 600,
                                            bgcolor: getRoleColor(user.role) + '15',
                                            color: getRoleColor(user.role),
                                        }}
                                    />
                                </TableCell>
                                <TableCell>
                                    <Typography variant="body2" color="textSecondary">
                                        {user.department || '—'}
                                    </Typography>
                                </TableCell>
                                <TableCell>
                                    <Stack direction="row" spacing={0.5}>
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
                                                label="Vô hiệu"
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
                                    </Stack>
                                </TableCell>
                                <TableCell align="right">
                                    <Stack
                                        direction="row"
                                        spacing={0.5}
                                        justifyContent="flex-end"
                                    >
                                        <Tooltip title="Xem chi tiết">
                                            <IconButton
                                                size="small"
                                                onClick={() => onView(user)}
                                            >
                                                <Visibility sx={{ fontSize: 18 }} />
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title="Chỉnh sửa">
                                            <IconButton
                                                size="small"
                                                onClick={() => onEdit(user)}
                                            >
                                                <Edit sx={{ fontSize: 18 }} />
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip
                                            title={
                                                user.accountLocked
                                                    ? 'Mở khóa'
                                                    : 'Khóa tài khoản'
                                            }
                                        >
                                            <IconButton
                                                size="small"
                                                onClick={() => onToggleLock(user)}
                                                sx={{
                                                    color: user.accountLocked
                                                        ? '#10b981'
                                                        : '#f59e0b',
                                                }}
                                            >
                                                {user.accountLocked ? (
                                                    <LockOpen sx={{ fontSize: 18 }} />
                                                ) : (
                                                    <Lock sx={{ fontSize: 18 }} />
                                                )}
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip
                                            title={
                                                user.isActive
                                                    ? 'Vô hiệu hóa'
                                                    : 'Kích hoạt'
                                            }
                                        >
                                            <IconButton
                                                size="small"
                                                onClick={() => onToggleActive(user)}
                                                sx={{
                                                    color: user.isActive
                                                        ? '#ef4444'
                                                        : '#10b981',
                                                }}
                                            >
                                                {user.isActive ? (
                                                    <Cancel sx={{ fontSize: 18 }} />
                                                ) : (
                                                    <CheckCircle sx={{ fontSize: 18 }} />
                                                )}
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title="Xóa">
                                            <IconButton
                                                size="small"
                                                color="error"
                                                onClick={() => onDelete(user)}
                                            >
                                                <Delete sx={{ fontSize: 18 }} />
                                            </IconButton>
                                        </Tooltip>
                                    </Stack>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </TableContainer>
    );
};

export default UserTable;
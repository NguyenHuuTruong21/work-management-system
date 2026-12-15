import {
    Box, Typography, Avatar, Chip, IconButton, Tooltip,
    ListItemIcon, Stack,
} from '@mui/material';
import {
    Assignment, CheckCircle, Comment, Warning, AccessTime,
    Info, Delete, Schedule,
} from '@mui/icons-material';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/vi';
import { useNavigate } from 'react-router-dom';

dayjs.extend(relativeTime);
dayjs.locale('vi');

const TYPE_CONFIG = {
    TASK_ASSIGNED: {
        icon: <Assignment sx={{ fontSize: 20 }} />,
        color: '#2563eb',
        bg: '#eff6ff',
        label: 'Giao việc',
    },
    TASK_UPDATED: {
        icon: <Assignment sx={{ fontSize: 20 }} />,
        color: '#7c3aed',
        bg: '#f5f3ff',
        label: 'Cập nhật',
    },
    TASK_COMPLETED: {
        icon: <CheckCircle sx={{ fontSize: 20 }} />,
        color: '#10b981',
        bg: '#ecfdf5',
        label: 'Hoàn thành',
    },
    TASK_OVERDUE: {
        icon: <Warning sx={{ fontSize: 20 }} />,
        color: '#ef4444',
        bg: '#fef2f2',
        label: 'Quá hạn',
    },
    TASK_STAGNANT: {
        icon: <Warning sx={{ fontSize: 20 }} />,
        color: '#d97706',
        bg: '#fffbeb',
        label: 'Đình trệ',
    },
    COMMENT_ADDED: {
        icon: <Comment sx={{ fontSize: 20 }} />,
        color: '#06b6d4',
        bg: '#ecfeff',
        label: 'Bình luận',
    },
    COMMENT_MENTIONED: {
        icon: <Comment sx={{ fontSize: 20 }} />,
        color: '#7c3aed',
        bg: '#f5f3ff',
        label: 'Được nhắc đến',
    },
    DEADLINE_REMINDER: {
        icon: <AccessTime sx={{ fontSize: 20 }} />,
        color: '#f59e0b',
        bg: '#fffbeb',
        label: 'Nhắc nhở',
    },
    SLA_WARNING: {
        icon: <AccessTime sx={{ fontSize: 20 }} />,
        color: '#d97706',
        bg: '#fffbeb',
        label: 'Cảnh báo SLA',
    },
    SLA_OVERDUE: {
        icon: <Warning sx={{ fontSize: 20 }} />,
        color: '#dc2626',
        bg: '#fef2f2',
        label: 'SLA quá hạn',
    },
    APPROVAL_NEEDED: {
        icon: <CheckCircle sx={{ fontSize: 20 }} />,
        color: '#7c3aed',
        bg: '#f5f3ff',
        label: 'Chờ phê duyệt',
    },
    RATING_RECEIVED: {
        icon: <CheckCircle sx={{ fontSize: 20 }} />,
        color: '#059669',
        bg: '#ecfdf5',
        label: 'Đánh giá',
    },
    SYSTEM: {
        icon: <Info sx={{ fontSize: 20 }} />,
        color: '#64748b',
        bg: '#f1f5f9',
        label: 'Hệ thống',
    },
};

const NotificationItem = ({ notification, onMarkRead, onDelete, compact = false }) => {
    const navigate = useNavigate();
    const config = TYPE_CONFIG[notification.type] || TYPE_CONFIG.SYSTEM;
    const isUnread = !notification.isRead;
    const requiresAction = [
        'TASK_ASSIGNED',
        'APPROVAL_NEEDED',
        'SLA_OVERDUE',
        'TASK_OVERDUE',
        'ESCALATION',
    ].includes(notification.type);

    const handleClick = () => {
        if (isUnread && onMarkRead) {
            onMarkRead(notification.id);
        }
        if (notification.referenceType === 'Task' && notification.referenceId) {
            const tab = notification.type === 'COMMENT_ADDED' || notification.type === 'COMMENT_MENTIONED'
                ? 1
                : 0;
            navigate(`/tasks/${notification.referenceId}?tab=${tab}`);
        }
    };

    if (compact) {
        return (
            <Box
                onClick={handleClick}
                sx={{
                    display: 'flex',
                    gap: 1.5,
                    p: 1.5,
                    borderRadius: 2,
                    cursor: 'pointer',
                    bgcolor: isUnread ? '#f8fafc' : 'transparent',
                    transition: 'all 0.15s',
                    '&:hover': { bgcolor: '#f1f5f9' },
                }}
            >
                <Box
                    sx={{
                        width: 36,
                        height: 36,
                        borderRadius: 2,
                        bgcolor: config.bg,
                        color: config.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                    }}
                >
                    {config.icon}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box
                        display="flex"
                        alignItems="center"
                        gap={0.75}
                        mb={0.25}
                    >
                        <Typography
                            variant="body2"
                            fontWeight={isUnread ? 700 : 600}
                            noWrap
                            sx={{ flex: 1, color: '#0f172a' }}
                        >
                            {notification.title}
                        </Typography>
                        {isUnread && (
                            <Box
                                sx={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: '50%',
                                    bgcolor: '#2563eb',
                                    flexShrink: 0,
                                }}
                            />
                        )}
                    </Box>
                    <Typography
                        variant="caption"
                        color="textSecondary"
                        sx={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            lineHeight: 1.4,
                        }}
                    >
                        {notification.content}
                    </Typography>
                    <Typography
                        variant="caption"
                        sx={{ color: '#94a3b8', mt: 0.5, display: 'block' }}
                    >
                        {dayjs(notification.createdAt).fromNow()}
                    </Typography>
                </Box>
            </Box>
        );
    }

    return (
        <Box
            onClick={handleClick}
            sx={{
                display: 'flex',
                gap: 2,
                p: 2,
                borderRadius: 2,
                cursor: 'pointer',
                border: '1px solid',
                borderColor: isUnread ? '#bfdbfe' : '#f1f5f9',
                bgcolor: isUnread ? '#f8fafc' : 'white',
                transition: 'all 0.15s',
                position: 'relative',
                '&:hover': {
                    borderColor: '#93c5fd',
                    bgcolor: isUnread ? '#eff6ff' : '#f8fafc',
                    transform: 'translateX(2px)',
                },
                '&::before': isUnread
                    ? {
                          content: '""',
                          position: 'absolute',
                          left: 0,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: 3,
                          height: '60%',
                          bgcolor: '#2563eb',
                          borderRadius: '0 4px 4px 0',
                      }
                    : {},
            }}
        >
            <Avatar
                sx={{
                    width: 44,
                    height: 44,
                    bgcolor: config.bg,
                    color: config.color,
                    flexShrink: 0,
                }}
            >
                {config.icon}
            </Avatar>

            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box
                    display="flex"
                    alignItems="flex-start"
                    justifyContent="space-between"
                    gap={1}
                    mb={0.5}
                >
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                            <Chip
                                label={config.label}
                                size="small"
                                sx={{
                                    height: 20,
                                    fontSize: '0.65rem',
                                    fontWeight: 600,
                                    bgcolor: config.bg,
                                    color: config.color,
                                }}
                            />
                            {isUnread && (
                                <Chip
                                    label="Mới"
                                    size="small"
                                    sx={{
                                        height: 20,
                                        fontSize: '0.65rem',
                                        fontWeight: 700,
                                        bgcolor: '#2563eb',
                                        color: 'white',
                                    }}
                                />
                            )}
                            {requiresAction && (
                                <Chip
                                    label="Cần xử lý"
                                    size="small"
                                    sx={{
                                        height: 20,
                                        fontSize: '0.65rem',
                                        fontWeight: 700,
                                        bgcolor: '#fef2f2',
                                        color: '#dc2626',
                                    }}
                                />
                            )}
                        </Box>
                        <Typography
                            variant="body1"
                            fontWeight={isUnread ? 700 : 600}
                            sx={{ color: '#0f172a', lineHeight: 1.3 }}
                        >
                            {notification.title}
                        </Typography>
                    </Box>
                    <Stack direction="row" spacing={0.5}>
                        {isUnread && (
                            <Tooltip title="Đánh dấu đã đọc">
                                <IconButton
                                    size="small"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onMarkRead?.(notification.id);
                                    }}
                                >
                                    <CheckCircle
                                        sx={{ fontSize: 18, color: '#10b981' }}
                                    />
                                </IconButton>
                            </Tooltip>
                        )}
                        <Tooltip title="Xóa">
                            <IconButton
                                size="small"
                                color="error"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDelete?.(notification.id);
                                }}
                            >
                                <Delete sx={{ fontSize: 18 }} />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                </Box>

                <Typography
                    variant="body2"
                    color="textSecondary"
                    sx={{
                        mb: 1,
                        lineHeight: 1.6,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                    }}
                >
                    {notification.content}
                </Typography>

                <Box display="flex" alignItems="center" gap={1}>
                    <Schedule sx={{ fontSize: 14, color: '#94a3b8' }} />
                    <Typography
                        variant="caption"
                        sx={{ color: '#94a3b8' }}
                    >
                        {dayjs(notification.createdAt).fromNow()}
                    </Typography>
                </Box>
            </Box>
        </Box>
    );
};

export default NotificationItem;
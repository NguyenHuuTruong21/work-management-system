import { useState, useEffect } from 'react';
import {
    Box, Typography, Button, Divider, CircularProgress,
    Badge, Chip,
} from '@mui/material';
import {
    NotificationsNone, DoneAll, ArrowForward,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { notificationApi } from '../../api/notificationApi';
import NotificationItem from './NotificationItem';
import toast from 'react-hot-toast';

const NotificationDropdown = ({ onClose }) => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);

    useEffect(() => {
        fetchNotifications();
    }, []);

    const fetchNotifications = async () => {
        setLoading(true);
        try {
            const [listRes, countRes] = await Promise.all([
                notificationApi.getAll({ page: 0, size: 5 }),
                notificationApi.getUnreadCount(),
            ]);
            setNotifications(listRes.data.data?.content || []);
            setUnreadCount(countRes.data.data?.count || 0);
        } catch (error) {
            setNotifications([]);
            setUnreadCount(0);
            toast.error('Không thể tải thông báo');
        } finally {
            setLoading(false);
        }
    };

    const handleMarkRead = async (id) => {
        try {
            await notificationApi.markAsRead(id);
            setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
            );
            setUnreadCount((c) => Math.max(0, c - 1));
            window.dispatchEvent(new CustomEvent('notification-updated'));
        } catch (error) {
            toast.error('Không thể cập nhật thông báo');
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await notificationApi.markAllAsRead();
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
            setUnreadCount(0);
            window.dispatchEvent(new CustomEvent('notification-updated'));
            toast.success('Đã đánh dấu tất cả là đã đọc');
        } catch (error) {
            toast.error('Không thể đánh dấu thông báo đã đọc');
        }
    };

    const handleDelete = async (id) => {
        const wasUnread = !notifications.find((n) => n.id === id)?.isRead;
        try {
            await notificationApi.delete(id);
            setNotifications((prev) => prev.filter((n) => n.id !== id));
            if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
            window.dispatchEvent(new CustomEvent('notification-updated'));
        } catch (error) {
            toast.error('Không thể xóa thông báo');
        }
    };

    const handleViewAll = () => {
        onClose?.();
        navigate('/notifications');
    };

    return (
        <Box sx={{ width: 400, maxWidth: '100%' }}>
            {/* Header */}
            <Box
                sx={{
                    p: 2,
                    borderBottom: '1px solid #f1f5f9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Box display="flex" alignItems="center" gap={1}>
                    <Typography variant="h6" fontWeight={700} sx={{ fontSize: '1rem' }}>
                        Thông báo
                    </Typography>
                    {unreadCount > 0 && (
                        <Chip
                            label={`${unreadCount} mới`}
                            size="small"
                            sx={{
                                height: 20,
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                bgcolor: '#2563eb',
                                color: 'white',
                            }}
                        />
                    )}
                </Box>
                {unreadCount > 0 && (
                    <Button
                        size="small"
                        startIcon={<DoneAll sx={{ fontSize: 16 }} />}
                        onClick={handleMarkAllRead}
                        sx={{
                            color: '#2563eb',
                            fontWeight: 600,
                            fontSize: '0.75rem',
                        }}
                    >
                        Đọc tất cả
                    </Button>
                )}
            </Box>

            {/* List */}
            <Box
                sx={{
                    maxHeight: 400,
                    overflowY: 'auto',
                    p: 1,
                }}
            >
                {loading ? (
                    <Box textAlign="center" py={4}>
                        <CircularProgress size={32} />
                    </Box>
                ) : notifications.length === 0 ? (
                    <Box textAlign="center" py={5}>
                        <NotificationsNone
                            sx={{ fontSize: 48, color: '#cbd5e1', mb: 1 }}
                        />
                        <Typography color="textSecondary" variant="body2">
                            Không có thông báo nào
                        </Typography>
                    </Box>
                ) : (
                    notifications.map((n) => (
                        <NotificationItem
                            key={n.id}
                            notification={n}
                            onMarkRead={handleMarkRead}
                            onDelete={handleDelete}
                            compact
                        />
                    ))
                )}
            </Box>

            {/* Footer */}
            <Divider />
            <Box sx={{ p: 1.5, textAlign: 'center' }}>
                <Button
                    fullWidth
                    endIcon={<ArrowForward sx={{ fontSize: 16 }} />}
                    onClick={handleViewAll}
                    sx={{
                        color: '#2563eb',
                        fontWeight: 600,
                        fontSize: '0.8125rem',
                    }}
                >
                    Xem tất cả thông báo
                </Button>
            </Box>
        </Box>
    );
};

export default NotificationDropdown;
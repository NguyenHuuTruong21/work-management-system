import { useState, useEffect, useMemo } from 'react';
import {
    Box, Typography, Card, CardContent, Button, TextField,
    InputAdornment, Grid, Stack, Paper, Chip, Tabs, Tab,
    CircularProgress, Pagination, IconButton, Tooltip, Divider,
} from '@mui/material';
import {
    Search, Refresh, DoneAll, Delete, Close, Notifications,
    NotificationsNone, NotificationsActive, Assignment,
    CheckCircle, Comment, Warning, AccessTime, Info,
} from '@mui/icons-material';
import { notificationApi } from '../../api/notificationApi';
import NotificationItem from '../../components/notification/NotificationItem';
import toast from 'react-hot-toast';

const TYPE_FILTERS = [
    { key: 'ALL', label: 'Tất cả' },
    { key: 'TASK_ASSIGNED', label: 'Giao việc', icon: <Assignment /> },
    { key: 'COMMENT_ADDED', label: 'Bình luận', icon: <Comment /> },
    { key: 'COMMENT_MENTIONED', label: 'Được nhắc đến', icon: <Comment /> },
    { key: 'DEADLINE_REMINDER', label: 'Nhắc nhở', icon: <AccessTime /> },
    { key: 'TASK_STAGNANT', label: 'Đình trệ', icon: <Warning /> },
    { key: 'TASK_COMPLETED', label: 'Hoàn thành', icon: <CheckCircle /> },
    { key: 'APPROVAL_NEEDED', label: 'Phê duyệt', icon: <CheckCircle /> },
    { key: 'SLA_WARNING', label: 'Cảnh báo SLA', icon: <AccessTime /> },
    { key: 'SLA_OVERDUE', label: 'SLA quá hạn', icon: <Warning /> },
    { key: 'RATING_RECEIVED', label: 'Đánh giá', icon: <CheckCircle /> },
    { key: 'SYSTEM', label: 'Hệ thống', icon: <Info /> },
];

const NotificationList = () => {
    const [loading, setLoading] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [summary, setSummary] = useState({ total: 0, unread: 0, read: 0 });
    const [keyword, setKeyword] = useState('');
    const [tab, setTab] = useState(0);
    const [typeFilter, setTypeFilter] = useState('ALL');

    const fetchSummary = async () => {
        try {
            const res = await notificationApi.getSummary();
            setSummary(res.data.data || { total: 0, unread: 0, read: 0 });
        } catch {
            // Summary error handled
        }
    };

    useEffect(() => {
        fetchSummary();
    }, []);

    useEffect(() => {
        fetchNotifications();
    }, [page, tab, typeFilter]);

    const fetchNotifications = async () => {
        setLoading(true);
        try {
            const params = { page: page - 1, size: 10 };
            if (tab === 1) params.isRead = false;
            if (tab === 2) params.isRead = true;
            if (typeFilter !== 'ALL') params.type = typeFilter;
            if (keyword.trim()) params.keyword = keyword.trim();

            const res = await notificationApi.getAll(params);
            const data = res.data.data;
            setNotifications(data.content || []);
            setTotalPages(data.totalPages || 1);
            setTotal(data.totalElements || 0);
        } catch (error) {
            setNotifications([]);
            setTotalPages(1);
            setTotal(0);
            toast.error('Không thể tải thông báo');
        } finally {
            setLoading(false);
        }
    };

    const filteredNotifications = useMemo(() => {
        let result = [...notifications];

        if (keyword) {
            const k = keyword.toLowerCase();
            result = result.filter(
                (n) =>
                    n.title.toLowerCase().includes(k) ||
                    (n.content && n.content.toLowerCase().includes(k))
            );
        }

        return result;
    }, [notifications, keyword]);

    const handleMarkRead = async (id) => {
        try {
            await notificationApi.markAsRead(id);
            setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
            );
            fetchSummary();
            window.dispatchEvent(new CustomEvent('notification-updated'));
        } catch (error) {
            toast.error('Không thể cập nhật thông báo');
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await notificationApi.markAllAsRead();
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
            fetchSummary();
            window.dispatchEvent(new CustomEvent('notification-updated'));
            toast.success('Đã đánh dấu tất cả là đã đọc');
        } catch (error) {
            toast.error('Không thể đánh dấu thông báo đã đọc');
        }
    };

    const handleDelete = async (id) => {
        try {
            await notificationApi.delete(id);
            setNotifications((prev) => prev.filter((n) => n.id !== id));
            fetchSummary();
            window.dispatchEvent(new CustomEvent('notification-updated'));
            toast.success('Xóa thông báo thành công');
        } catch (error) {
            toast.error('Không thể xóa thông báo');
        }
    };

    const handleDeleteAll = async () => {
        if (!window.confirm('Bạn có chắc chắn muốn xóa tất cả thông báo?')) return;
        try {
            await notificationApi.deleteAll();
            setNotifications([]);
            fetchSummary();
            window.dispatchEvent(new CustomEvent('notification-updated'));
            toast.success('Đã xóa tất cả thông báo');
        } catch (error) {
            toast.error('Không thể xóa tất cả thông báo');
        }
    };

    const unreadCount = summary.unread;
    const readCount = summary.read;

    return (
        <Box className="fade-in">
            {/* Header */}
            <Box
                display="flex"
                justifyContent="space-between"
                alignItems="center"
                mb={3}
                flexWrap="wrap"
                gap={2}
            >
                <Box>
                    <Typography variant="h4" fontWeight={700} sx={{ color: '#0f172a' }}>
                        Thông báo
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                        Xem và quản lý tất cả thông báo của bạn
                    </Typography>
                </Box>
                <Stack direction="row" spacing={1.5}>
                    {unreadCount > 0 && (
                        <Button
                            variant="outlined"
                            startIcon={<DoneAll />}
                            onClick={handleMarkAllRead}
                            sx={{ borderColor: '#e2e8f0', color: '#10b981' }}
                        >
                            Đọc tất cả
                        </Button>
                    )}
                    <Button
                        variant="outlined"
                        startIcon={<Delete />}
                        onClick={handleDeleteAll}
                        disabled={notifications.length === 0}
                        sx={{ borderColor: '#e2e8f0', color: '#ef4444' }}
                    >
                        Xóa tất cả
                    </Button>
                    <Button
                        variant="outlined"
                        startIcon={<Refresh />}
                        onClick={fetchNotifications}
                        sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                    >
                        Làm mới
                    </Button>
                </Stack>
            </Box>

            {/* Stats */}
            <Grid container spacing={2} mb={3}>
                {[
                    {
                        label: 'Tổng thông báo',
                        value: summary.total,
                        color: '#2563eb',
                        bg: '#eff6ff',
                        icon: <Notifications />,
                    },
                    {
                        label: 'Chưa đọc',
                        value: unreadCount,
                        color: '#f59e0b',
                        bg: '#fffbeb',
                        icon: <NotificationsActive />,
                    },
                    {
                        label: 'Đã đọc',
                        value: readCount,
                        color: '#10b981',
                        bg: '#ecfdf5',
                        icon: <CheckCircle />,
                    },
                    {
                        label: 'Cần xử lý',
                        value: summary.actionRequired || 0,
                        color: '#dc2626',
                        bg: '#fef2f2',
                        icon: <Warning />,
                    },
                    {
                        label: 'Loại',
                        value: new Set(notifications.map((n) => n.type)).size,
                        color: '#7c3aed',
                        bg: '#f5f3ff',
                        icon: <Info />,
                    },
                ].map((stat, i) => (
                    <Grid item xs={6} md={3} key={i}>
                        <Paper
                            elevation={0}
                            sx={{
                                p: 2,
                                borderRadius: 2,
                                border: '1px solid #e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1.5,
                                height: '100%',
                            }}
                        >
                            <Box
                                sx={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 2,
                                    bgcolor: stat.bg,
                                    color: stat.color,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                }}
                            >
                                {stat.icon}
                            </Box>
                            <Box>
                                <Typography variant="h6" fontWeight={700}>
                                    {stat.value}
                                </Typography>
                                <Typography variant="caption" color="textSecondary">
                                    {stat.label}
                                </Typography>
                            </Box>
                        </Paper>
                    </Grid>
                ))}
            </Grid>

            {/* Tabs */}
            <Card sx={{ mb: 2.5 }}>
                <Tabs
                    value={tab}
                    onChange={(e, v) => {
                        setTab(v);
                        setPage(1);
                    }}
                    sx={{
                        px: 2,
                        borderBottom: '1px solid #f1f5f9',
                        '& .MuiTab-root': {
                            textTransform: 'none',
                            fontWeight: 600,
                            minHeight: 56,
                        },
                    }}
                >
                    <Tab
                        label={
                            <Box display="flex" alignItems="center" gap={1}>
                                <Typography variant="body2" fontWeight={600}>
                                    Tất cả
                                </Typography>
                                <Chip
                                    label={summary.total}
                                    size="small"
                                    sx={{ height: 20, fontSize: '0.7rem' }}
                                />
                            </Box>
                        }
                    />
                    <Tab
                        label={
                            <Box display="flex" alignItems="center" gap={1}>
                                <Typography variant="body2" fontWeight={600}>
                                    Chưa đọc
                                </Typography>
                                <Chip
                                    label={unreadCount}
                                    size="small"
                                    sx={{
                                        height: 20,
                                        fontSize: '0.7rem',
                                        bgcolor: '#eff6ff',
                                        color: '#2563eb',
                                    }}
                                />
                            </Box>
                        }
                    />
                    <Tab
                        label={
                            <Box display="flex" alignItems="center" gap={1}>
                                <Typography variant="body2" fontWeight={600}>
                                    Đã đọc
                                </Typography>
                                <Chip
                                    label={readCount}
                                    size="small"
                                    sx={{ height: 20, fontSize: '0.7rem' }}
                                />
                            </Box>
                        }
                    />
                </Tabs>
            </Card>

            {/* Type Filter + Search */}
            <Card sx={{ mb: 2.5 }}>
                <CardContent sx={{ p: 2 }}>
                    <Stack spacing={2}>
                        <TextField
                            placeholder="Tìm kiếm thông báo..."
                            value={keyword}
                            onChange={(e) => setKeyword(e.target.value)}
                            fullWidth
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                            <Search sx={{ color: '#94a3b8', fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                    endAdornment: keyword && (
                                        <InputAdornment position="end">
                                            <IconButton
                                                size="small"
                                                onClick={() => setKeyword('')}
                                            >
                                                <Close sx={{ fontSize: 18 }} />
                                            </IconButton>
                                        </InputAdornment>
                                    ),
                                },
                            }}
                        />

                        <Box
                            display="flex"
                            gap={1}
                            flexWrap="wrap"
                        >
                            {TYPE_FILTERS.map((filter) => {
                                const isActive = typeFilter === filter.key;
                                return (
                                    <Chip
                                        key={filter.key}
                                        label={filter.label}
                                        icon={filter.icon}
                                        onClick={() => setTypeFilter(filter.key)}
                                        sx={{
                                            fontWeight: 600,
                                            fontSize: '0.75rem',
                                            height: 32,
                                            cursor: 'pointer',
                                            bgcolor: isActive
                                                ? '#2563eb'
                                                : 'transparent',
                                            color: isActive ? 'white' : '#64748b',
                                            border: '1px solid',
                                            borderColor: isActive
                                                ? '#2563eb'
                                                : '#e2e8f0',
                                            '& .MuiChip-icon': {
                                                color: isActive
                                                    ? 'white'
                                                    : '#94a3b8',
                                                fontSize: 16,
                                            },
                                            '&:hover': {
                                                bgcolor: isActive
                                                    ? '#1d4ed8'
                                                    : '#f8fafc',
                                            },
                                        }}
                                    />
                                );
                            })}
                        </Box>
                    </Stack>
                </CardContent>
            </Card>

            {/* Content */}
            {loading ? (
                <Card>
                    <Box textAlign="center" py={6}>
                        <CircularProgress />
                    </Box>
                </Card>
            ) : filteredNotifications.length === 0 ? (
                <Card>
                    <CardContent sx={{ p: 6, textAlign: 'center' }}>
                        <NotificationsNone
                            sx={{ fontSize: 64, color: '#cbd5e1', mb: 2 }}
                        />
                        <Typography variant="h6" color="textSecondary" mb={1}>
                            {keyword || typeFilter !== 'ALL'
                                ? 'Không tìm thấy thông báo nào'
                                : tab === 1
                                ? 'Không có thông báo chưa đọc'
                                : 'Chưa có thông báo nào'}
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                            {tab === 1
                                ? 'Bạn đã đọc hết tất cả thông báo!'
                                : 'Các thông báo mới sẽ xuất hiện ở đây'}
                        </Typography>
                    </CardContent>
                </Card>
            ) : (
                <Card>
                    <CardContent sx={{ p: 2 }}>
                        <Stack spacing={1.5}>
                            {filteredNotifications.map((notification) => (
                                <NotificationItem
                                    key={notification.id}
                                    notification={notification}
                                    onMarkRead={handleMarkRead}
                                    onDelete={handleDelete}
                                />
                            ))}
                        </Stack>
                    </CardContent>

                    {totalPages > 1 && (
                        <>
                            <Divider />
                            <Box
                                display="flex"
                                justifyContent="space-between"
                                alignItems="center"
                                p={2}
                            >
                                <Typography variant="body2" color="textSecondary">
                                    Trang {page} / {totalPages} — Tổng{' '}
                                    {filteredNotifications.length} thông báo
                                </Typography>
                                <Pagination
                                    count={totalPages}
                                    page={page}
                                    onChange={(e, v) => setPage(v)}
                                    color="primary"
                                    size="small"
                                />
                            </Box>
                        </>
                    )}
                </Card>
            )}
        </Box>
    );
};

export default NotificationList;
import { useState, useEffect, useRef } from 'react';
import {
    IconButton, Badge, Drawer, Tooltip,
} from '@mui/material';
import { Notifications } from '@mui/icons-material';
import { notificationApi } from '../../api/notificationApi';
import NotificationDropdown from './NotificationDropdown';

const NotificationBell = () => {
    const [anchorEl, setAnchorEl] = useState(null);
    const [unreadCount, setUnreadCount] = useState(0);
    const open = Boolean(anchorEl);
    const intervalRef = useRef();

    useEffect(() => {
        fetchUnreadCount();
        const handleNotificationUpdate = () => fetchUnreadCount();
        window.addEventListener('notification-updated', handleNotificationUpdate);
        // Poll every 30 seconds
        intervalRef.current = setInterval(fetchUnreadCount, 30000);
        return () => {
            clearInterval(intervalRef.current);
            window.removeEventListener('notification-updated', handleNotificationUpdate);
        };
    }, []);

    const fetchUnreadCount = async () => {
        try {
            const res = await notificationApi.getUnreadCount();
            setUnreadCount(res.data.data?.count || 0);
        } catch (error) {
            setUnreadCount(0);
        }
    };

    const handleClick = (e) => {
        setAnchorEl(e.currentTarget);
    };

    const handleClose = () => {
        setAnchorEl(null);
        // Refresh count after closing
        setTimeout(fetchUnreadCount, 300);
    };

    return (
        <>
            <Tooltip title="Thông báo">
                <IconButton
                    onClick={handleClick}
                    size="small"
                    sx={{
                        color: '#64748b',
                        '&:hover': { bgcolor: '#f1f5f9' },
                    }}
                >
                    <Badge
                        badgeContent={unreadCount}
                        max={99}
                        sx={{
                            '& .MuiBadge-badge': {
                                bgcolor: '#ef4444',
                                color: 'white',
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                minWidth: 16,
                                height: 16,
                                padding: '0 4px',
                            },
                        }}
                    >
                        <Notifications sx={{ fontSize: 20 }} />
                    </Badge>
                </IconButton>
            </Tooltip>

            <Drawer
                anchor="right"
                open={open}
                onClose={handleClose}
                PaperProps={{
                    sx: {
                        width: { xs: '100%', sm: 360 },
                        mt: '64px',
                        height: 'calc(100% - 64px)',
                        borderRadius: 0,
                        boxShadow: '0 10px 40px -10px rgba(15,23,42,0.2)',
                        border: '1px solid #e2e8f0',
                        overflow: 'hidden',
                    },
                }}
            >
                <NotificationDropdown onClose={handleClose} />
            </Drawer>
        </>
    );
};

export default NotificationBell;
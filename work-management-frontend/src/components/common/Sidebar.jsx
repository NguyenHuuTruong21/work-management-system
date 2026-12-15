import {
    Drawer, List, ListItem, ListItemIcon, ListItemText,
    Toolbar, Box, Typography, Chip, Divider,
} from '@mui/material';
import {
    Dashboard, People, Category, Assignment,
    Notifications, Assessment, AccountCircle, ViewKanban, CalendarMonth,
    Help, FactCheck, Inbox, History, EventRepeat,
    ReportProblem,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../store/authStore';

const Sidebar = ({ drawerWidth, mobileOpen = false, onClose }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuthStore();

    let menuSections = [
        {
            title: 'TỔNG QUAN',
            items: [
                {
                    path: '/dashboard',
                    label: 'Dashboard',
                    icon: <Dashboard />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
            ],
        },
        {
            title: 'CÔNG VIỆC',
            items: [
                {
                    path: '/tasks/work-queue',
                    label: 'Hàng đợi công việc',
                    icon: <Inbox />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
                {
                    path: '/tasks/my-tasks',
                    label: 'Theo dõi công việc',
                    icon: <Assignment />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
                {
                    path: '/tasks',
                    label: 'Danh sách công việc',
                    icon: <Assignment />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
                {
                    path: '/tasks/kanban',
                    label: 'Kanban Board',
                    icon: <ViewKanban />,
                    roles: ['DIRECTOR', 'MANAGER', 'STAFF'],
                },
                {
                    path: '/tasks/calendar',
                    label: 'Lịch công việc',
                    icon: <CalendarMonth />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
                {
                    path: '/tasks/trace',
                    label: 'Truy vết công việc',
                    icon: <History />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
                {
                    path: '/tasks/approval-queue',
                    label: 'Chờ Ban Giám đốc phê duyệt',
                    icon: <FactCheck />,
                    roles: ['DIRECTOR'],
                },
                {
                    path: '/tasks/deadline-extensions',
                    label: 'Yêu cầu gia hạn',
                    icon: <EventRepeat />,
                    roles: ['DIRECTOR', 'MANAGER'],
                },
                {
                    path: '/tasks/review-queue',
                    label: 'Chờ tôi kiểm tra',
                    icon: <FactCheck />,
                    roles: ['REVIEWER'],
                },
                {
                    path: '/issues',
                    label: 'Vấn đề & bài học',
                    icon: <ReportProblem />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
                {
                    path: '/categories',
                    label: 'Danh mục',
                    icon: <Category />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER'],
                },
            ],
        },
        {
            title: 'QUẢN TRỊ',
            items: [
                {
                    path: '/users',
                    label: 'Người dùng',
                    icon: <People />,
                    roles: ['ADMIN'],
                },
                {
                    path: '/notifications',
                    label: 'Thông báo',
                    icon: <Notifications />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
                {
                    path: '/reports',
                    label: ['STAFF', 'REVIEWER'].includes(user?.role) ? 'Báo cáo cá nhân' : 'Báo cáo',
                    icon: <Assessment />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
            ],
        },
        {
            title: 'CÁ NHÂN',
            items: [
                {
                    path: '/profile',
                    label: 'Trang cá nhân',
                    icon: <AccountCircle />,
                    roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER'],
                },
            ],
        },
    ];
    if (user?.role === 'REVIEWER') {
        menuSections = [
            {
                title: 'TỔNG QUAN',
                items: [
                    { path: '/dashboard', label: 'Dashboard', icon: <Dashboard />, roles: ['REVIEWER'] },
                ],
            },
            {
                title: 'CÔNG VIỆC',
                items: [
                    { path: '/tasks/review-queue', label: 'Chờ tôi kiểm tra', icon: <FactCheck />, roles: ['REVIEWER'] },
                    { path: '/tasks/work-queue', label: 'Hàng đợi công việc', icon: <Inbox />, roles: ['REVIEWER'] },
                    { path: '/tasks/my-tasks', label: 'Theo dõi công việc', icon: <Assignment />, roles: ['REVIEWER'] },
                    { path: '/tasks', label: 'Danh sách công việc', icon: <Assignment />, roles: ['REVIEWER'] },
                    { path: '/tasks/kanban', label: 'Kanban Board', icon: <ViewKanban />, roles: ['REVIEWER'] },
                    { path: '/tasks/calendar', label: 'Lịch công việc', icon: <CalendarMonth />, roles: ['REVIEWER'] },
                    { path: '/tasks/trace', label: 'Truy vết công việc', icon: <History />, roles: ['REVIEWER'] },
                    { path: '/issues', label: 'Vấn đề & bài học', icon: <ReportProblem />, roles: ['REVIEWER'] },
                ],
            },
            {
                title: 'CÁ NHÂN',
                items: [
                    { path: '/reports', label: 'Báo cáo cá nhân', icon: <Assessment />, roles: ['REVIEWER'] },
                    { path: '/profile', label: 'Trang cá nhân', icon: <AccountCircle />, roles: ['REVIEWER'] },
                    { path: '/notifications', label: 'Thông báo', icon: <Notifications />, roles: ['REVIEWER'] },
                ],
            },
        ];
    }
    const menuItems = menuSections.flatMap((section) => section.items);
    const activeMenuPath = menuItems
        .filter((item) =>
            location.pathname === item.path.split('?')[0]
            || location.pathname.startsWith(`${item.path.split('?')[0]}/`)
        )
        .sort((a, b) => b.path.split('?')[0].length - a.path.split('?')[0].length)[0]?.path.split('?')[0];

    const getRoleColor = (role) => {
        const colors = {
            ADMIN: '#ef4444',
            DIRECTOR: '#7c3aed',
            MANAGER: '#2563eb',
            STAFF: '#10b981',
            REVIEWER: '#f59e0b',
        };
        return colors[role] || '#64748b';
    };

    const getRoleLabel = (role) => {
        const labels = {
            ADMIN: 'Quản trị viên',
            DIRECTOR: 'Giám đốc',
            MANAGER: 'Trưởng nhóm',
            STAFF: 'Nhân viên',
            REVIEWER: 'Kiểm tra viên',
        };
        return labels[role] || role;
    };

    const handleNavigate = (path) => {
        navigate(path);
        onClose?.();
    };

    const drawerContent = (
        <Box sx={{ overflow: 'auto', py: 2 }}>
                {/* User card */}
                <Box
                    sx={{
                        mx: 2, mb: 2, p: 1.75,
                        bgcolor: '#f8fafc',
                        borderRadius: '10px',
                        border: '1px solid #e5e7eb',
                    }}
                >
                    <Box display="flex" alignItems="center" gap={1.2}>
                        <Box
                            sx={{
                                width: 38, height: 38, borderRadius: '8px',
                                bgcolor: '#10b981',
                                color: 'white',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: '0.95rem', fontWeight: 700,
                            }}
                        >
                            {user?.fullName?.charAt(0) || 'U'}
                        </Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" fontWeight={700} noWrap sx={{ color: '#0f172a', fontSize: '0.85rem' }}>
                                {user?.fullName || 'Người dùng'}
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{ color: '#64748b', lineHeight: 1.2, fontSize: '0.72rem' }}
                                noWrap
                            >
                                {user?.department || getRoleLabel(user?.role)}
                            </Typography>
                        </Box>
                    </Box>
                </Box>

                {/* Menu sections */}
                {menuSections.map((section, idx) => {
                    const filteredItems = section.items.filter((item) =>
                        item.roles.includes(user?.role)
                    );
                    if (filteredItems.length === 0) return null;

                    return (
                        <Box key={idx} sx={{ mb: 1.5 }}>
                            <Typography
                                variant="caption"
                                sx={{
                                    px: 3, py: 0.5, display: 'block',
                                    color: '#94a3b8',
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.75px',
                                    fontSize: '0.6875rem',
                                }}
                            >
                                {section.title}
                            </Typography>
                            <List dense sx={{ px: 1.5, py: 0.5 }}>
                                {filteredItems.map((item) => {
                                    const itemPath = item.path.split('?')[0];
                                    const itemView = new URLSearchParams(item.path.split('?')[1] || '').get('view');
                                    const currentView = new URLSearchParams(location.search).get('view') || 'waiting';
                                    const isActive = activeMenuPath === itemPath
                                        && (user?.role !== 'REVIEWER'
                                            || !itemView
                                            || itemView === currentView);

                                    return (
                                        <ListItem
                                            key={`${item.path}-${item.label}`}
                                            onClick={() => handleNavigate(item.path)}
                                            sx={{
                                                cursor: 'pointer',
                                                borderRadius: 2,
                                                mb: 0.3,
                                                py: 1,
                                                px: 1.5,
                                                minHeight: 40,
                                                backgroundColor: isActive ? '#ecfdf5' : 'transparent',
                                                color: isActive ? '#059669' : '#475569',
                                                transition: 'all 0.15s ease',
                                                '&:hover': {
                                                    backgroundColor: isActive ? '#d1fae5' : '#f8fafc',
                                                },
                                                position: 'relative',
                                                '&::before': isActive ? {
                                                    content: '""',
                                                    position: 'absolute',
                                                    left: 0,
                                                    top: '50%',
                                                    transform: 'translateY(-50%)',
                                                    width: 3,
                                                    height: 20,
                                                    bgcolor: '#10b981',
                                                    borderRadius: '0 4px 4px 0',
                                                } : {},
                                            }}
                                        >
                                            <ListItemIcon
                                                sx={{
                                                    color: 'inherit',
                                                    minWidth: 34,
                                                }}
                                            >
                                                {item.icon}
                                            </ListItemIcon>
                                            <ListItemText
                                                primary={item.label}
                                                primaryTypographyProps={{
                                                    fontSize: '0.875rem',
                                                    fontWeight: isActive ? 600 : 500,
                                                }}
                                            />
                                            {item.badge && (
                                                <Chip
                                                    label={item.badge}
                                                    size="small"
                                                    sx={{
                                                        height: 20,
                                                        minWidth: 20,
                                                        fontSize: '0.6875rem',
                                                        bgcolor: '#ef4444',
                                                        color: 'white',
                                                        fontWeight: 600,
                                                    }}
                                                />
                                            )}
                                        </ListItem>
                                    );
                                })}
                            </List>
                        </Box>
                    );
                })}

                {/* Help box */}
                <Box sx={{ px: 2, mt: 3 }}>
                    <Box
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                            navigate('/tasks', { state: { openTicket: true } });
                            onClose?.();
                        }}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                navigate('/tasks', { state: { openTicket: true } });
                                onClose?.();
                            }
                        }}
                        sx={{
                            p: 2,
                            bgcolor: '#f8fafc',
                            borderRadius: 2,
                            border: '1px solid #e2e8f0',
                            textAlign: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            '&:hover': {
                                bgcolor: '#f1f5f9',
                                borderColor: '#cbd5e1',
                            },
                        }}
                    >
                        <Help sx={{ color: '#059669', fontSize: 24, mb: 1 }} />
                        <Typography variant="caption" fontWeight={700} color="#0f172a" display="block" mb={0.5}>
                            Cần hỗ trợ?
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{ color: '#64748b', fontWeight: 500 }}
                        >
                            Gửi yêu cầu hỗ trợ kỹ thuật ngay
                        </Typography>
                    </Box>
                </Box>
            </Box>
    );

    return (
        <Box component="nav" sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}>
            <Drawer
                variant="temporary"
                open={mobileOpen}
                onClose={onClose}
                ModalProps={{ keepMounted: true }}
                sx={{
                    display: { xs: 'block', md: 'none' },
                    '& .MuiDrawer-paper': {
                        width: drawerWidth,
                        boxSizing: 'border-box',
                        bgcolor: '#ffffff',
                        borderRight: '1px solid #e2e8f0',
                    },
                }}
            >
                {drawerContent}
            </Drawer>
            <Drawer
                variant="permanent"
                sx={{
                    width: drawerWidth,
                    flexShrink: 0,
                    display: { xs: 'none', md: 'block' },
                    '& .MuiDrawer-paper': {
                        width: drawerWidth,
                        boxSizing: 'border-box',
                        bgcolor: '#ffffff',
                        borderRight: '1px solid #e2e8f0',
                        top: 64,
                        height: 'calc(100% - 64px)',
                        overflowX: 'hidden',
                    },
                }}
            >
                {drawerContent}
            </Drawer>
        </Box>
    );
};

export default Sidebar;
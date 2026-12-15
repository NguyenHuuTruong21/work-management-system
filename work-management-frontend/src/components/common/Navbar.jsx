import { useState } from 'react';
import {
    AppBar, Toolbar, Typography, IconButton, Avatar, Menu, MenuItem,
    ListItemIcon, Divider, Box, Tooltip, Badge, InputBase, Chip,
} from '@mui/material';
import {
    Logout, Person, Settings, Search,
    KeyboardArrowDown, Lock, Menu as MenuIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { styled } from '@mui/material/styles';
import useAuthStore from '../../store/authStore';
import NotificationBell from '../notification/NotificationBell';
import { getAssetUrl } from '../../utils/url';

const SearchBox = styled('div')(({ theme }) => ({
    position: 'relative',
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    '&:hover': {
        backgroundColor: '#e2e8f0',
    },
    marginRight: theme.spacing(2),
    marginLeft: 0,
    width: '100%',
    maxWidth: 360,
    [theme.breakpoints.up('sm')]: {
        marginLeft: theme.spacing(3),
        width: 'auto',
    },
}));

const Navbar = ({ drawerWidth, onMenuClick }) => {
    const navigate = useNavigate();
    const { user, logout } = useAuthStore();
    const [anchorEl, setAnchorEl] = useState(null);
    const [notifAnchor, setNotifAnchor] = useState(null);
    const [searchKeyword, setSearchKeyword] = useState('');

    const handleGlobalSearch = (event) => {
        event.preventDefault();
        const keyword = searchKeyword.trim();
        navigate(keyword ? `/tasks?keyword=${encodeURIComponent(keyword)}` : '/tasks');
    };

    const handleMenu = (e) => setAnchorEl(e.currentTarget);
    const handleClose = () => setAnchorEl(null);

    const handleLogout = () => {
        logout();
        handleClose();
        navigate('/login');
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

    return (
        <AppBar
            position="fixed"
            elevation={0}
            sx={{
                zIndex: (theme) => theme.zIndex.drawer + 1,
                width: { md: `calc(100% - ${drawerWidth}px)` },
                ml: { md: `${drawerWidth}px` },
                bgcolor: '#ffffff',
                borderBottom: '1px solid #e2e8f0',
                color: '#0f172a',
            }}
        >
            <Toolbar sx={{ minHeight: '64px !important', px: { xs: 2, md: 3 } }}>
                <IconButton
                    color="inherit"
                    edge="start"
                    aria-label="Mở menu điều hướng"
                    onClick={onMenuClick}
                    sx={{ mr: 1, display: { xs: 'inline-flex', md: 'none' } }}
                >
                    <MenuIcon />
                </IconButton>
                {/* Logo */}
                <Box
                    display="flex"
                    alignItems="center"
                    gap={1.5}
                    sx={{ cursor: 'pointer', mr: 3 }}
                    onClick={() => navigate('/dashboard')}
                >
                    {/* <Box
                        sx={{
                            width: 36, height: 36, borderRadius: 2,
                            background: 'linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '1.125rem',
                        }}
                    >
                    </Box> */}
                    <Typography
                        variant="h6"
                        sx={{
                            fontWeight: 700,
                            fontSize: '1rem',
                            display: { xs: 'none', sm: 'block' },
                            color: '#0f172a',
                        }}
                    >
                        Không gian làm việc
                    </Typography>
                </Box>

                {/* Search */}
                <SearchBox sx={{ display: { xs: 'none', md: 'block' } }}>
                    <Box component="form" onSubmit={handleGlobalSearch}>
                        <Box
                            sx={{
                                px: 2, height: '100%',
                                position: 'absolute',
                                pointerEvents: 'none',
                                display: 'flex', alignItems: 'center',
                            }}
                        >
                            <Search sx={{ color: '#94a3b8', fontSize: 18 }} />
                        </Box>
                        <InputBase
                            placeholder="Tìm kiếm công việc, mã việc, người phụ trách..."
                            value={searchKeyword}
                            onChange={(event) => setSearchKeyword(event.target.value)}
                            sx={{
                                color: 'inherit',
                                width: '100%',
                                pl: 5, py: 1,
                                fontSize: '0.875rem',
                                '& input::placeholder': { color: '#94a3b8', opacity: 1 },
                            }}
                        />
                    </Box>
                </SearchBox>

                <Box sx={{ flexGrow: 1 }} />

                {/* <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Tooltip title="Thông báo">
                        <IconButton
                            size="small"
                            onClick={(e) => setNotifAnchor(e.currentTarget)}
                            sx={{
                                color: '#64748b',
                                '&:hover': { bgcolor: '#f1f5f9' },
                            }}
                        >
                            <Badge
                                badgeContent={3}
                                sx={{
                                    '& .MuiBadge-badge': {
                                        bgcolor: '#ef4444',
                                        color: 'white',
                                        fontSize: '0.65rem',
                                        minWidth: 16,
                                        height: 16,
                                    },
                                }}
                            >
                                <Notifications sx={{ fontSize: 20 }} />
                            </Badge>
                        </IconButton>
                    </Tooltip> */}
                <NotificationBell />

                {/* User menu */}
                <Box
                    onClick={handleMenu}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.25,
                        cursor: 'pointer',
                        p: '4px 8px',
                        borderRadius: 2,
                        transition: 'background-color 0.15s',
                        '&:hover': { bgcolor: '#f8fafc' },
                        ml: 1,
                    }}
                >
                    <Box sx={{ display: { xs: 'none', md: 'block' }, textAlign: 'right' }}>
                        <Typography
                            variant="body2"
                            fontWeight={600}
                            lineHeight={1.2}
                            sx={{ color: '#0f172a' }}
                        >
                            {user?.fullName}
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{ color: '#94a3b8', lineHeight: 1.2 }}
                        >
                            {getRoleLabel(user?.role)}
                        </Typography>
                    </Box>
                    <Avatar
                        src={getAssetUrl(user?.avatarUrl)}
                        sx={{
                            width: 36, height: 36,
                            bgcolor: getRoleColor(user?.role),
                            fontSize: '0.875rem',
                            fontWeight: 600,
                        }}
                    >
                        {user?.fullName?.charAt(0) || 'U'}
                    </Avatar>
                    <KeyboardArrowDown sx={{ fontSize: 18, color: '#94a3b8' }} />
                </Box>

                {/* User dropdown */}
                <Menu
                    anchorEl={anchorEl}
                    open={Boolean(anchorEl)}
                    onClose={handleClose}
                    PaperProps={{
                        sx: {
                            mt: 1.5,
                            minWidth: 260,
                            borderRadius: 2,
                            boxShadow: '0 10px 40px -10px rgba(15,23,42,0.15)',
                            border: '1px solid #e2e8f0',
                        },
                    }}
                    transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                    anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                >
                    {/* User info */}
                    <Box sx={{ px: 2, py: 2, bgcolor: '#f8fafc' }}>
                        <Box display="flex" gap={1.5} alignItems="center">
                            <Avatar
                                src={getAssetUrl(user?.avatarUrl)}
                                sx={{
                                    width: 44, height: 44,
                                    bgcolor: getRoleColor(user?.role),
                                    fontWeight: 600,
                                }}
                            >
                                {user?.fullName?.charAt(0)}
                            </Avatar>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography variant="body2" fontWeight={600} noWrap>
                                    {user?.fullName}
                                </Typography>
                                <Typography variant="caption" color="textSecondary" noWrap>
                                    {user?.email}
                                </Typography>
                                <Chip
                                    label={getRoleLabel(user?.role)}
                                    size="small"
                                    sx={{
                                        height: 18,
                                        fontSize: '0.65rem',
                                        mt: 0.5,
                                        bgcolor: getRoleColor(user?.role),
                                        color: 'white',
                                        fontWeight: 600,
                                    }}
                                />
                            </Box>
                        </Box>
                    </Box>

                    <Divider />

                    <MenuItem
                        onClick={() => { handleClose(); navigate('/profile'); }}
                        sx={{ py: 1.2 }}
                    >
                        <ListItemIcon>
                            <Person fontSize="small" sx={{ color: '#64748b' }} />
                        </ListItemIcon>
                        <Typography variant="body2">Trang cá nhân</Typography>
                    </MenuItem>

                    <MenuItem
                        onClick={() => { handleClose(); navigate('/change-password'); }}
                        sx={{ py: 1.2 }}
                    >
                        <ListItemIcon>
                            <Lock fontSize="small" sx={{ color: '#64748b' }} />
                        </ListItemIcon>
                        <Typography variant="body2">Đổi mật khẩu</Typography>
                    </MenuItem>

                    <MenuItem
                        onClick={() => { handleClose(); navigate('/profile'); }}
                        sx={{ py: 1.2 }}
                    >
                        <ListItemIcon>
                            <Settings fontSize="small" sx={{ color: '#64748b' }} />
                        </ListItemIcon>
                        <Typography variant="body2">Hồ sơ & cài đặt</Typography>
                    </MenuItem>

                    <Divider />

                    <MenuItem
                        onClick={handleLogout}
                        sx={{ py: 1.2, color: '#ef4444' }}
                    >
                        <ListItemIcon>
                            <Logout fontSize="small" sx={{ color: '#ef4444' }} />
                        </ListItemIcon>
                        <Typography variant="body2" fontWeight={600}>
                            Đăng xuất
                        </Typography>
                    </MenuItem>
                </Menu>
                {/* </Box> */}
            </Toolbar>
        </AppBar>
    );
};

export default Navbar;
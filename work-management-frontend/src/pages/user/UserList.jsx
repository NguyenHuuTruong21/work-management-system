import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, Card, CardContent, Button, TextField, InputAdornment,
    Grid, FormControl, InputLabel, Select, MenuItem, Stack, Pagination,
    ToggleButtonGroup, ToggleButton, Paper, Chip, IconButton, Tooltip,
} from '@mui/material';
import {
    Add, Search, Refresh, ViewList, ViewModule, FilterList,
    Delete, Close, People,
} from '@mui/icons-material';
import { userApi } from '../../api/userApi';
import UserFormDialog from '../../components/user/UserFormDialog';
import UserTable from '../../components/user/UserTable';
import UserCard from '../../components/user/UserCard';
import DeleteUserDialog from '../../components/user/DeleteUserDialog';
import useAuthStore from '../../store/authStore';
import toast from 'react-hot-toast';

const UserList = () => {
    const navigate = useNavigate();
    const { user: currentUser } = useAuthStore();
    const isAdmin = currentUser?.role === 'ADMIN';
    const [loading, setLoading] = useState(false);
    const [users, setUsers] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [view, setView] = useState('table');

    // Filters
    const [filters, setFilters] = useState({
        keyword: '',
        role: '',
        department: '',
    });
    const [showFilters, setShowFilters] = useState(false);

    // Dialog states
    const [formDialog, setFormDialog] = useState({ open: false, user: null });
    const [deleteDialog, setDeleteDialog] = useState({
        open: false,
        user: null,
        loading: false,
    });

    // Selection
    const [selected, setSelected] = useState([]);

    useEffect(() => {
        fetchUsers();
    }, [page, filters.role, filters.department]);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const res = await userApi.getAll({
                page: page - 1,
                size: 20,
                keyword: filters.keyword || undefined,
                role: filters.role || undefined,
                department: filters.department || undefined,
            });
            const data = res.data.data;
            setUsers(data.content || []);
            setTotalPages(data.totalPages || 1);
            setTotal(data.totalElements || 0);
        } catch {
            setUsers([]);
            setTotalPages(1);
            setTotal(0);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = () => {
        if (page === 1) {
            fetchUsers();
        } else {
            setPage(1);
        }
    };

    const handleResetFilters = () => {
        setFilters({ keyword: '', role: '', department: '' });
        setPage(1);
    };

    const handleCreate = () => {
        setFormDialog({ open: true, user: null });
    };

    const handleEdit = (user) => {
        setFormDialog({ open: true, user });
    };

    const handleDelete = (user) => {
        if (user.id === currentUser?.id) {
            toast.error('Không thể xóa chính mình');
            return;
        }
        setDeleteDialog({ open: true, user, loading: false });
    };

    const confirmDelete = async () => {
        try {
            setDeleteDialog({ ...deleteDialog, loading: true });
            await userApi.delete(deleteDialog.user.id);
            toast.success('Đã xóa người dùng khỏi danh sách');
            setDeleteDialog({ open: false, user: null, loading: false });
            fetchUsers();
        } catch (error) {
            const errorMsg = error.response?.data?.message || 'Không thể xóa người dùng';
            toast.error(errorMsg);
            setDeleteDialog({ ...deleteDialog, loading: false });
        }
    };

    const handleToggleLock = async (user) => {
        try {
            if (user.accountLocked) {
                await userApi.unlock(user.id);
                toast.success('Đã mở khóa tài khoản');
            } else {
                await userApi.lock(user.id);
                toast.success('Đã khóa tài khoản');
            }
            fetchUsers();
        } catch (error) {
            // Error handled
        }
    };

    const handleToggleActive = async (user) => {
        try {
            if (user.isActive) {
                await userApi.deactivate(user.id);
                toast.success('Đã vô hiệu hóa tài khoản');
            } else {
                await userApi.activate(user.id);
                toast.success('Đã kích hoạt tài khoản');
            }
            fetchUsers();
        } catch (error) {
            // Error handled
        }
    };

    const handleSelectAll = (event) => {
        if (event.target.checked) {
            setSelected(users.map((u) => u.id));
        } else {
            setSelected([]);
        }
    };

    const handleSelectOne = (event, id) => {
        const selectedIndex = selected.indexOf(id);
        let newSelected = [];

        if (selectedIndex === -1) {
            newSelected = [...selected, id];
        } else {
            newSelected = selected.filter((s) => s !== id);
        }
        setSelected(newSelected);
    };

    // Stats
    const stats = {
        total: users.length,
        active: users.filter((u) => u.isActive).length,
        locked: users.filter((u) => u.accountLocked).length,
        admins: users.filter((u) => u.role === 'ADMIN' || u.role === 'DIRECTOR').length,
    };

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
                        Quản lý người dùng
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                        Danh sách tất cả người dùng trong hệ thống ({total} người dùng)
                    </Typography>
                </Box>
                <Stack direction="row" spacing={1.5}>
                    <ToggleButtonGroup
                        value={view}
                        exclusive
                        onChange={(e, v) => v && setView(v)}
                        size="small"
                        sx={{
                            bgcolor: 'white',
                            '& .MuiToggleButton-root': {
                                border: '1px solid #e2e8f0',
                                px: 1.5,
                                '&.Mui-selected': {
                                    bgcolor: '#eff6ff',
                                    color: '#2563eb',
                                    '&:hover': { bgcolor: '#dbeafe' },
                                },
                            },
                        }}
                    >
                        <ToggleButton value="table">
                            <Tooltip title="Bảng">
                                <ViewList sx={{ fontSize: 20 }} />
                            </Tooltip>
                        </ToggleButton>
                        <ToggleButton value="card">
                            <Tooltip title="Thẻ">
                                <ViewModule sx={{ fontSize: 20 }} />
                            </Tooltip>
                        </ToggleButton>
                    </ToggleButtonGroup>

                    <Button
                        variant="outlined"
                        startIcon={<Refresh />}
                        onClick={fetchUsers}
                        sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                    >
                        Làm mới
                    </Button>

                    <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={handleCreate}
                        sx={{
                            background:
                                'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                            '&:hover': {
                                background:
                                    'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
                            },
                        }}
                    >
                        Thêm người dùng
                    </Button>
                </Stack>
            </Box>

            {/* Stats Cards */}
            <Grid container spacing={2} mb={3}>
                {[
                    {
                        label: 'Tổng người dùng',
                        value: total,
                        color: '#2563eb',
                        bg: '#eff6ff',
                        icon: <People />,
                    },
                    {
                        label: 'Đang hoạt động',
                        value: stats.active,
                        color: '#10b981',
                        bg: '#ecfdf5',
                        icon: <People />,
                    },
                    {
                        label: 'Bị khóa',
                        value: stats.locked,
                        color: '#ef4444',
                        bg: '#fef2f2',
                        icon: <People />,
                    },
                    {
                        label: 'Quản trị / Giám đốc',
                        value: stats.admins,
                        color: '#7c3aed',
                        bg: '#f5f3ff',
                        icon: <People />,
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

            {/* Filters */}
            <Card sx={{ mb: 2.5 }}>
                <CardContent sx={{ p: 2 }}>
                    <Stack
                        direction={{ xs: 'column', md: 'row' }}
                        spacing={2}
                        alignItems="center"
                    >
                        <TextField
                            placeholder="Tìm kiếm theo tên, username, email..."
                            value={filters.keyword}
                            onChange={(e) =>
                                setFilters({ ...filters, keyword: e.target.value })
                            }
                            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                            fullWidth
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                            <Search sx={{ color: '#94a3b8', fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                },
                            }}
                        />

                        <FormControl sx={{ minWidth: 180 }}>
                            <InputLabel>Vai trò</InputLabel>
                            <Select
                                value={filters.role}
                                label="Vai trò"
                                onChange={(e) =>
                                    setFilters({ ...filters, role: e.target.value })
                                }
                            >
                                <MenuItem value="">Tất cả</MenuItem>
                                <MenuItem value="ADMIN">Quản trị viên</MenuItem>
                                <MenuItem value="DIRECTOR">Giám đốc</MenuItem>
                                <MenuItem value="MANAGER">Trưởng nhóm</MenuItem>
                                <MenuItem value="STAFF">Nhân viên</MenuItem>
                                <MenuItem value="REVIEWER">Kiểm tra viên</MenuItem>
                            </Select>
                        </FormControl>

                        <Stack direction="row" spacing={1}>
                            <Button
                                variant="contained"
                                onClick={handleSearch}
                                startIcon={<Search />}
                            >
                                Tìm
                            </Button>
                            <Tooltip title="Xóa bộ lọc">
                                <IconButton
                                    onClick={handleResetFilters}
                                    sx={{ border: '1px solid #e2e8f0' }}
                                >
                                    <Close />
                                </IconButton>
                            </Tooltip>
                        </Stack>
                    </Stack>
                </CardContent>
            </Card>

            {/* Selected banner */}
            {selected.length > 0 && (
                <Paper
                    elevation={0}
                    sx={{
                        p: 1.5,
                        mb: 2,
                        bgcolor: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        borderRadius: 2,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }}
                >
                    <Typography variant="body2" sx={{ color: '#1e40af', fontWeight: 500 }}>
                        Đã chọn <strong>{selected.length}</strong> người dùng
                    </Typography>
                    <Stack direction="row" spacing={1}>
                        <Button
                            size="small"
                            color="error"
                            startIcon={<Delete />}
                            onClick={async () => {
                                if (window.confirm(`Xóa ${selected.length} người dùng đã chọn?`)) {
                                    if (selected.includes(currentUser?.id)) {
                                        toast.error('Không thể xóa tài khoản của bạn');
                                        return;
                                    }
                                    try {
                                        const results = await Promise.allSettled(
                                            selected.map((id) => userApi.delete(id))
                                        );
                                        const deletedCount = results.filter((result) => result.status === 'fulfilled').length;
                                        const rejectedCount = results.length - deletedCount;
                                        setSelected(results
                                            .map((result, index) => result.status === 'rejected' ? selected[index] : null)
                                            .filter(Boolean));
                                        if (deletedCount > 0) {
                                            toast.success(`Đã xóa ${deletedCount} người dùng`);
                                        }
                                        if (rejectedCount > 0) {
                                            toast.error(`${rejectedCount} người dùng không thể xóa; hãy vô hiệu hóa tài khoản thay thế`);
                                        }
                                        fetchUsers();
                                    } catch (error) {
                                        toast.error('Không thể xóa người dùng đã chọn');
                                    }
                                }
                            }}
                        >
                            Xóa
                        </Button>
                        <IconButton size="small" onClick={() => setSelected([])}>
                            <Close sx={{ fontSize: 18 }} />
                        </IconButton>
                    </Stack>
                </Paper>
            )}

            {/* Content */}
            {view === 'table' ? (
                <Card>
                    <UserTable
                        users={users}
                        selected={selected}
                        onSelectAll={handleSelectAll}
                        onSelectOne={handleSelectOne}
                        onView={(u) => navigate(`/users/${u.id}`)}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        onToggleLock={handleToggleLock}
                        onToggleActive={handleToggleActive}
                        loading={loading}
                    />

                    {totalPages > 1 && (
                        <Box
                            display="flex"
                            justifyContent="space-between"
                            alignItems="center"
                            p={2}
                            borderTop="1px solid #f1f5f9"
                        >
                            <Typography variant="body2" color="textSecondary">
                                Trang {page} / {totalPages}
                            </Typography>
                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={(e, v) => setPage(v)}
                                color="primary"
                                size="small"
                            />
                        </Box>
                    )}
                </Card>
            ) : (
                <>
                    <Grid container spacing={2.5}>
                        {loading ? (
                            <Grid item xs={12}>
                                <Box textAlign="center" py={6}>
                                    <Typography color="textSecondary">
                                        Đang tải...
                                    </Typography>
                                </Box>
                            </Grid>
                        ) : (
                            users.map((user) => (
                                <Grid item xs={12} sm={6} md={4} lg={3} key={user.id}>
                                    <UserCard
                                        user={user}
                                        onView={(u) => navigate(`/users/${u.id}`)}
                                        onEdit={handleEdit}
                                        onDelete={handleDelete}
                                        onToggleLock={handleToggleLock}
                                        onToggleActive={handleToggleActive}
                                    />
                                </Grid>
                            ))
                        )}
                    </Grid>

                    {totalPages > 1 && (
                        <Box display="flex" justifyContent="center" mt={3}>
                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={(e, v) => setPage(v)}
                                color="primary"
                            />
                        </Box>
                    )}
                </>
            )}

            {/* Dialogs */}
            <UserFormDialog
                open={formDialog.open}
                user={formDialog.user}
                onClose={() => setFormDialog({ open: false, user: null })}
                onSuccess={fetchUsers}
            />

            <DeleteUserDialog
                open={deleteDialog.open}
                user={deleteDialog.user}
                loading={deleteDialog.loading}
                onClose={() => setDeleteDialog({ open: false, user: null, loading: false })}
                onConfirm={confirmDelete}
            />
        </Box>
    );
};

export default UserList;
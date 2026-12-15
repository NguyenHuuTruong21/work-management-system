import { useState, useEffect, useMemo } from 'react';
import {
    Box, Typography, Card, CardContent, Button, TextField,
    InputAdornment, Grid, Stack, Paper, Chip, IconButton,
    Tooltip, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, ToggleButtonGroup, ToggleButton,
    LinearProgress, FormControl, Select, MenuItem, InputLabel,
    Avatar, Pagination, Divider,
} from '@mui/material';
import {
    Add, Search, Refresh, ViewList, ViewModule, Close,
    Assignment, CheckCircle, Warning, TrendingUp, Edit, Delete,
    Visibility, FilterList, Person,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import { taskApi } from '../../api/taskApi';
import { categoryApi } from '../../api/categoryApi';
import { departmentApi } from '../../api/departmentApi';
import { userApi } from '../../api/userApi';
import TaskFormDialog from '../../components/task/TaskFormDialog';
import TaskCard from '../../components/task/TaskCard';
import DeleteTaskDialog from '../../components/task/DeleteTaskDialog';
import StatusChip, {
    STATUS_CONFIG,
    TASK_STATUSES_BY_TYPE,
    COMPLETED_STATUSES,
    isTerminalTaskStatus,
} from '../../components/ui/StatusChip';
import PriorityChip from '../../components/ui/PriorityChip';
import SlaChip from '../../components/ui/SlaChip';
import TaskViewSwitcher from '../../components/task/TaskViewSwitcher';
import useAuthStore from '../../store/authStore';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const TaskList = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { hasRole, user } = useAuthStore();
    const canCreate = hasRole(['DIRECTOR', 'MANAGER']);
    const canCreateTicket = hasRole(['MANAGER', 'STAFF', 'REVIEWER']);
    const canDelete = hasRole(['DIRECTOR']);
    const canEditTask = (task) =>
        user?.role === 'DIRECTOR'
        || user?.role === 'MANAGER'
            && (task.creatorId === user.id
                || task.assigneeId === user.id
                || task.supervisorId === user.id
                || task.department === user.department
                || ['SUPPORT', 'EMERGENCY'].includes(task.taskType));
    const canUpdateStatus = (task) =>
        !isTerminalTaskStatus(task.status) && (
            user?.role === 'MANAGER' && ![
                'REVIEW', 'PENDING_REVIEW', 'IN_REVIEW', 'PENDING_APPROVAL',
            ].includes(task.status)
            || user?.role === 'STAFF' && task.assigneeId === user.id
                && ![
                    'REVIEW', 'PENDING_REVIEW', 'IN_REVIEW', 'PENDING_APPROVAL',
                ].includes(task.status)
            || user?.role === 'REVIEWER' && task.reviewerId === user.id
                && task.taskType === 'SUPPORT' && task.status === 'IN_PROGRESS'
        );
    const upcomingView = new URLSearchParams(location.search).get('due') === 'upcoming';
    const urlKeyword = new URLSearchParams(location.search).get('keyword') || '';
    const urlTaskType = new URLSearchParams(location.search).get('taskType') || '';
    const urlStatus = new URLSearchParams(location.search).get('status') || '';
    const urlDepartment = new URLSearchParams(location.search).get('department') || '';
    const [loading, setLoading] = useState(false);
    const [tasks, setTasks] = useState([]);
    const [view, setView] = useState('table');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [categories, setCategories] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [users, setUsers] = useState([]);
    const [sort, setSort] = useState({ sortBy: 'createdAt', sortDirection: 'desc' });

    const [filters, setFilters] = useState({
        keyword: urlKeyword,
        taskType: urlTaskType,
        status: urlStatus,
        priority: '',
        assigneeId: '',
        categoryId: '',
        department: urlDepartment,
        relationLevel: '',
        parentTaskId: '',
    });

    const isTicketOpen = location.state?.openTicket === true;
    const isCreateOpen = location.state?.openCreate === true;

    const [formDialog, setFormDialog] = useState({
        open: isCreateOpen || isTicketOpen,
        task: null,
        ticketOnly: isTicketOpen,
    });
    const [deleteDialog, setDeleteDialog] = useState({
        open: false,
        task: null,
        loading: false,
    });

    const availableStatuses = filters.taskType
        ? TASK_STATUSES_BY_TYPE[filters.taskType] || Object.keys(STATUS_CONFIG)
        : Object.keys(STATUS_CONFIG);

    useEffect(() => {
        fetchTasks();
    }, [page, filters.keyword, filters.taskType, filters.status, filters.priority,
        filters.categoryId, filters.assigneeId, filters.department, filters.relationLevel, filters.parentTaskId,
        sort.sortBy, sort.sortDirection, location.search]);

    useEffect(() => {
        const keyword = new URLSearchParams(location.search).get('keyword') || '';
        const taskType = new URLSearchParams(location.search).get('taskType') || '';
        const status = new URLSearchParams(location.search).get('status') || '';
        const department = new URLSearchParams(location.search).get('department') || '';
        setFilters((current) => current.keyword === keyword
            && current.taskType === taskType
            && current.status === status
            && current.department === department
            ? current
            : { ...current, keyword, taskType, status, department });
    }, [location.search]);

    useEffect(() => {
        if (location.state?.openTicket) {
            setFormDialog({ open: true, task: null, ticketOnly: true });
        } else if (location.state?.openCreate) {
            setFormDialog({ open: true, task: null, ticketOnly: false });
        }
    }, [location.state]);

    useEffect(() => {
        categoryApi.getAll({ active: true })
            .then((res) => setCategories(res.data.data || []))
            .catch(() => toast.error('Không thể tải danh sách danh mục'));
        departmentApi.getAll({ active: true })
            .then((res) => setDepartments(res.data.data || []))
            .catch(() => setDepartments([]));
        userApi.lookup()
            .then((res) => setUsers(res.data.data || []))
            .catch(() => toast.error('Không thể tải danh sách nhân sự'));
    }, []);

    const fetchTasks = async () => {
        setLoading(true);
        try {
            if (upcomingView) {
                const res = await taskApi.getUpcoming(7);
                const upcomingTasks = res.data.data || [];
                setTasks(upcomingTasks);
                setTotalPages(1);
                setTotal(upcomingTasks.length);
                return;
            }

            const res = await taskApi.getAll({
                page: page - 1,
                size: 20,
                keyword: filters.keyword || undefined,
                taskType: filters.taskType || undefined,
                status: filters.status || undefined,
                priority: filters.priority || undefined,
                categoryId: filters.categoryId || undefined,
                assigneeId: filters.assigneeId || undefined,
                department: filters.department || undefined,
                relationLevel: filters.relationLevel || undefined,
                parentTaskId: filters.parentTaskId || undefined,
                sortBy: sort.sortBy,
                sortDirection: sort.sortDirection,
            });
            const data = res.data.data;
            setTasks(data.content || []);
            setTotalPages(data.totalPages || 1);
            setTotal(data.totalElements || 0);
        } catch {
            setTasks([]);
            setTotalPages(1);
            setTotal(0);
        } finally {
            setLoading(false);
        }
    };

    const filteredTasks = useMemo(() => {
        let result = [...tasks];
        if (filters.keyword) {
            const k = filters.keyword.toLowerCase();
            result = result.filter(
                (t) =>
                    (t.title || '').toLowerCase().includes(k) ||
                    (t.code || '').toLowerCase().includes(k) ||
                    (t.description && t.description.toLowerCase().includes(k)) ||
                    (t.assigneeName || '').toLowerCase().includes(k)
            );
        }
        if (upcomingView && filters.taskType) {
            result = result.filter((task) => task.taskType === filters.taskType);
        }
        if (upcomingView && filters.status) {
            result = result.filter((task) => task.status === filters.status);
        }
        if (upcomingView && filters.priority) {
            result = result.filter((task) => task.priority === filters.priority);
        }
        if (upcomingView && filters.categoryId) {
            result = result.filter((task) => String(task.categoryId) === String(filters.categoryId));
        }
        if (upcomingView && filters.assigneeId) {
            result = result.filter((task) => String(task.assigneeId) === String(filters.assigneeId));
        }
        if (upcomingView && filters.department) {
            result = result.filter((task) =>
                String(task.department || '').toLowerCase() === filters.department.toLowerCase());
        }
        if (filters.relationLevel === 'PARENT') {
            result = result.filter((task) => (task.subtaskCount ?? task.subtasks?.length ?? 0) > 0);
        }
        if (filters.relationLevel === 'CHILD') {
            result = result.filter((task) => Boolean(task.parentTaskId));
        }
        if (filters.relationLevel === 'INDEPENDENT') {
            result = result.filter((task) =>
                !task.parentTaskId && (task.subtaskCount ?? task.subtasks?.length ?? 0) === 0);
        }
        if (filters.parentTaskId) {
            result = result.filter((task) => String(task.parentTaskId) === String(filters.parentTaskId));
        }
        return result;
    }, [tasks, filters.keyword, filters.taskType, filters.status, filters.priority,
        filters.categoryId, filters.assigneeId, filters.department, filters.relationLevel,
        filters.parentTaskId, upcomingView]);

    const parentTaskOptions = useMemo(
        () => tasks.filter((task) =>
            (task.subtaskCount ?? task.subtasks?.length ?? 0) > 0),
        [tasks],
    );

    const handleCreate = () => {
        setFormDialog({ open: true, task: null, ticketOnly: false });
    };

    const handleCreateTicket = () => {
        setFormDialog({ open: true, task: null, ticketOnly: true });
    };

    const handleEdit = (task) => {
        setFormDialog({ open: true, task, ticketOnly: false });
    };

    const handleDelete = (task) => {
        setDeleteDialog({ open: true, task, loading: false });
    };

    const confirmDelete = async () => {
        try {
            setDeleteDialog({ ...deleteDialog, loading: true });
            await taskApi.delete(deleteDialog.task.id);
            toast.success('Đã xóa công việc');
            setDeleteDialog({ open: false, task: null, loading: false });
            fetchTasks();
        } catch (error) {
            setDeleteDialog({ ...deleteDialog, loading: false });
        }
    };

    const confirmArchive = async () => {
        try {
            setDeleteDialog({ ...deleteDialog, loading: true });
            await taskApi.archive(deleteDialog.task.id);
            toast.success('Đã lưu trữ công việc');
            setDeleteDialog({ open: false, task: null, loading: false });
            fetchTasks();
        } catch (error) {
            setDeleteDialog({ ...deleteDialog, loading: false });
        }
    };

    const handleStatusChange = async (task, newStatus) => {
        let reason;
        if (newStatus === 'CANCELLED') {
            reason = window.prompt('Vui lòng nhập lý do hủy công việc');
            if (reason === null) return;
            if (!reason.trim()) {
                toast.error('Vui lòng nhập lý do hủy công việc');
                return;
            }
        }
        try {
            await taskApi.updateStatus(task.id, newStatus, reason);
            toast.success('Cập nhật trạng thái thành công');
            fetchTasks();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể cập nhật trạng thái');
        }
    };

    const handleResetFilters = () => {
        setFilters({
            keyword: '', taskType: '', status: '', priority: '',
            assigneeId: '', categoryId: '', department: '', relationLevel: '', parentTaskId: '',
        });
        setSort({ sortBy: 'createdAt', sortDirection: 'desc' });
        setPage(1);
        if (upcomingView) {
            navigate('/tasks', { replace: true });
        }
    };

    // Stats
    const stats = useMemo(() => {
        return {
            total: tasks.length,
            doing: tasks.filter((t) => ['DOING', 'IN_PROGRESS'].includes(t.status)).length,
            done: tasks.filter((t) => COMPLETED_STATUSES.has(t.status)).length,
            overdue: tasks.filter(
                (t) =>
                    t.dueDate &&
                    dayjs(t.dueDate).isBefore(dayjs()) &&
                    !isTerminalTaskStatus(t.status, t.taskType)
            ).length,
        };
    }, [tasks]);

    const formatDate = (dateStr) => {
        if (!dateStr) return '—';
        return dayjs(dateStr).format('DD/MM/YYYY');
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
                        {upcomingView ? 'Deadline sắp tới' : 'Quản lý công việc'}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                        {upcomingView
                            ? `Công việc có hạn trong 7 ngày tới (${filteredTasks.length} công việc)`
                            : user?.role === 'DIRECTOR'
                                ? `Phạm vi Ban Giám đốc: toàn bộ công việc (${total})`
                                : user?.role === 'MANAGER'
                                    ? `Phạm vi Trưởng bộ phận: công việc thuộc bộ phận và được giao/phối hợp (${total})`
                                    : user?.role === 'REVIEWER'
                                        ? `Phạm vi kiểm tra viên: công việc được giao và đang kiểm duyệt (${total})`
                                        : `Phạm vi nhân viên: công việc được giao, phối hợp hoặc do bạn tạo (${total})`}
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
                        <ToggleButton value="grid">
                            <Tooltip title="Lưới">
                                <ViewModule sx={{ fontSize: 20 }} />
                            </Tooltip>
                        </ToggleButton>
                        <ToggleButton value="table">
                            <Tooltip title="Bảng">
                                <ViewList sx={{ fontSize: 20 }} />
                            </Tooltip>
                        </ToggleButton>
                    </ToggleButtonGroup>

                    <Button
                        variant="outlined"
                        startIcon={<Refresh />}
                        onClick={fetchTasks}
                        sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                    >
                        Làm mới
                    </Button>

                    <TaskViewSwitcher canBoard={hasRole(['DIRECTOR', 'MANAGER', 'STAFF'])} />

                    {canCreate && (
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
                            Tạo công việc
                        </Button>
                    )}
                    {canCreateTicket && (
                        <Button
                            variant="contained"
                            color="secondary"
                            onClick={handleCreateTicket}
                        >
                            Gửi yêu cầu hỗ trợ
                        </Button>
                    )}
                </Stack>
            </Box>

            {/* Stats */}
            <Grid container spacing={2} mb={3}>
                {[
                    {
                        label: 'Tổng công việc',
                        value: stats.total,
                        color: '#2563eb',
                        bg: '#eff6ff',
                        icon: <Assignment />,
                    },
                    {
                        label: 'Đang thực hiện',
                        value: stats.doing,
                        color: '#f59e0b',
                        bg: '#fffbeb',
                        icon: <TrendingUp />,
                    },
                    {
                        label: 'Hoàn thành',
                        value: stats.done,
                        color: '#10b981',
                        bg: '#ecfdf5',
                        icon: <CheckCircle />,
                    },
                    {
                        label: 'Quá hạn',
                        value: stats.overdue,
                        color: '#ef4444',
                        bg: '#fef2f2',
                        icon: <Warning />,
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

            {/* Filters */}
            <Card sx={{ mb: 2.5 }}>
                <CardContent sx={{ p: 2 }}>
                    <Stack
                        direction={{ xs: 'column', lg: 'row' }}
                        spacing={1.5}
                        alignItems={{ xs: 'stretch', lg: 'center' }}
                        flexWrap="wrap"
                        useFlexGap
                    >
                        <TextField
                            placeholder="Tìm theo mã, tiêu đề, số hiệu văn bản hoặc người phụ trách..."
                            value={filters.keyword}
                            size="small"
                            onChange={(e) =>
                                setFilters({ ...filters, keyword: e.target.value })
                            }
                            sx={{ flex: '1 1 240px' }}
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

                        <FormControl sx={{ minWidth: 170 }} size="small">
                            <InputLabel>Loại công việc</InputLabel>
                            <Select
                                value={filters.taskType}
                                label="Loại công việc"
                                onChange={(e) => {
                                    setFilters({
                                        ...filters,
                                        taskType: e.target.value,
                                        status: '',
                                    });
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">Tất cả loại</MenuItem>
                                <MenuItem value="NORMAL">Thường ngày</MenuItem>
                                <MenuItem value="DOCUMENT_PROCESSING">Xử lý văn bản</MenuItem>
                                <MenuItem value="SUPPORT">Hỗ trợ (Ticket)</MenuItem>
                                <MenuItem value="MAINTENANCE">Bảo trì định kỳ</MenuItem>
                                <MenuItem value="EMERGENCY">Sự cố khẩn cấp</MenuItem>
                            </Select>
                        </FormControl>

                        <FormControl sx={{ minWidth: 170 }} size="small">
                            <InputLabel>Trạng thái</InputLabel>
                            <Select
                                value={filters.status}
                                label="Trạng thái"
                                onChange={(e) => {
                                    setFilters({ ...filters, status: e.target.value });
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">Tất cả trạng thái</MenuItem>
                                {availableStatuses.map((key) => {
                                    const config = STATUS_CONFIG[key];
                                    return (
                                        <MenuItem key={key} value={key}>
                                            <Box display="flex" alignItems="center" gap={1}>
                                                <Box
                                                    sx={{
                                                        width: 8,
                                                        height: 8,
                                                        borderRadius: '50%',
                                                        bgcolor: config.color,
                                                    }}
                                                />
                                                {config.label}
                                            </Box>
                                        </MenuItem>
                                    );
                                })}
                            </Select>
                        </FormControl>

                        <FormControl sx={{ minWidth: 180 }} size="small">
                            <InputLabel>Ưu tiên</InputLabel>
                            <Select
                                value={filters.priority}
                                label="Ưu tiên"
                                onChange={(e) => {
                                    setFilters({ ...filters, priority: e.target.value });
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">Tất cả</MenuItem>
                                <MenuItem value="LOW">Thấp</MenuItem>
                                <MenuItem value="MEDIUM">Trung bình</MenuItem>
                                <MenuItem value="HIGH">Cao</MenuItem>
                                <MenuItem value="URGENT">Khẩn cấp</MenuItem>
                            </Select>
                        </FormControl>

                        <FormControl sx={{ minWidth: 175 }} size="small">
                            <InputLabel>Danh mục</InputLabel>
                            <Select
                                value={filters.categoryId}
                                label="Danh mục"
                                onChange={(e) => {
                                    setFilters({ ...filters, categoryId: e.target.value });
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">Tất cả danh mục</MenuItem>
                                {categories.map((category) => (
                                    <MenuItem key={category.id} value={category.id}>{category.name}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <FormControl sx={{ minWidth: 170 }} size="small">
                            <InputLabel>Bộ phận</InputLabel>
                            <Select
                                value={filters.department}
                                label="Bộ phận"
                                onChange={(e) => {
                                    setFilters({ ...filters, department: e.target.value });
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">Tất cả bộ phận</MenuItem>
                                {departments.map((dept) => (
                                    <MenuItem key={dept.id} value={dept.name}>{dept.name}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <FormControl sx={{ minWidth: 170 }} size="small">
                            <InputLabel>Người phụ trách</InputLabel>
                            <Select
                                value={filters.assigneeId}
                                label="Người phụ trách"
                                onChange={(e) => {
                                    setFilters({ ...filters, assigneeId: e.target.value });
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">Tất cả nhân sự</MenuItem>
                                {users.map((person) => (
                                    <MenuItem key={person.id} value={person.id}>{person.fullName}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <FormControl sx={{ minWidth: 170 }} size="small">
                            <InputLabel>Cấp độ công việc</InputLabel>
                            <Select
                                value={filters.relationLevel}
                                label="Cấp độ công việc"
                                onChange={(e) => {
                                    setFilters({
                                        ...filters,
                                        relationLevel: e.target.value,
                                        parentTaskId: '',
                                    });
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">Tất cả công việc</MenuItem>
                                <MenuItem value="PARENT">Công việc cha</MenuItem>
                                <MenuItem value="CHILD">Công việc con</MenuItem>
                                <MenuItem value="INDEPENDENT">Công việc độc lập</MenuItem>
                            </Select>
                        </FormControl>

                        <FormControl sx={{ minWidth: 190 }} size="small">
                            <InputLabel>Thuộc công việc cha</InputLabel>
                            <Select
                                value={filters.parentTaskId}
                                label="Thuộc công việc cha"
                                onChange={(e) => {
                                    setFilters({ ...filters, parentTaskId: e.target.value });
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">Tất cả công việc cha</MenuItem>
                                {parentTaskOptions.map((parent) => (
                                    <MenuItem key={parent.id} value={parent.id}>
                                        {parent.code} — {parent.title}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <FormControl sx={{ minWidth: 175 }} size="small">
                            <InputLabel>Sắp xếp</InputLabel>
                            <Select
                                value={`${sort.sortBy}:${sort.sortDirection}`}
                                label="Sắp xếp"
                                onChange={(e) => {
                                    const [sortBy, sortDirection] = e.target.value.split(':');
                                    setSort({ sortBy, sortDirection });
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="createdAt:desc">Mới tạo</MenuItem>
                                <MenuItem value="dueDate:asc">Hạn gần nhất</MenuItem>
                                <MenuItem value="priority:desc">Ưu tiên cao</MenuItem>
                                <MenuItem value="progress:desc">Tiến độ cao</MenuItem>
                            </Select>
                        </FormControl>

                        <Tooltip title="Xóa bộ lọc">
                            <IconButton
                                onClick={handleResetFilters}
                                sx={{ border: '1px solid #e2e8f0' }}
                            >
                                <Close />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                </CardContent>
            </Card>

            {/* Content */}
            {loading ? (
                <Card>
                    <Box sx={{ p: 3 }}>
                        <LinearProgress />
                    </Box>
                </Card>
            ) : filteredTasks.length === 0 ? (
                <Card>
                    <CardContent sx={{ p: 6, textAlign: 'center' }}>
                        <Assignment sx={{ fontSize: 64, color: '#cbd5e1', mb: 2 }} />
                        <Typography variant="h6" color="textSecondary" mb={1}>
                            {filters.keyword || filters.status || filters.priority
                                ? 'Không tìm thấy công việc nào'
                                : 'Chưa có công việc nào'}
                        </Typography>
                        <Typography variant="body2" color="textSecondary" mb={3}>
                            {filters.keyword || filters.status || filters.priority
                                ? 'Thử tìm kiếm với tiêu chí khác'
                                : 'Bắt đầu bằng cách tạo công việc đầu tiên'}
                        </Typography>
                        {canCreate &&
                            !filters.keyword &&
                            !filters.status &&
                            !filters.priority && (
                                <Button
                                    variant="contained"
                                    startIcon={<Add />}
                                    onClick={handleCreate}
                                >
                                    Tạo công việc
                                </Button>
                            )}
                    </CardContent>
                </Card>
            ) : view === 'grid' ? (
                <>
                    <Grid container spacing={2.5}>
                        {filteredTasks.map((task) => (
                            <Grid item xs={12} sm={6} md={4} lg={3} key={task.id}>
                                <TaskCard
                                    task={task}
                                    onEdit={canEditTask(task) ? handleEdit : undefined}
                                    onDelete={canDelete ? handleDelete : undefined}
                                    onStatusChange={canUpdateStatus(task) ? handleStatusChange : undefined}
                                />
                            </Grid>
                        ))}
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
            ) : (
                <Card>
                    <TableContainer>
                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ width: 110 }}>Mã</TableCell>
                                    <TableCell>Tóm tắt</TableCell>
                                    <TableCell>Trạng thái</TableCell>
                                    <TableCell>Người phụ trách</TableCell>
                                    <TableCell>Hạn hoàn thành</TableCell>
                                    <TableCell>Ưu tiên</TableCell>
                                    <TableCell align="right">Thao tác</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {filteredTasks.map((task) => {
                                    const isOverdue =
                                        task.dueDate &&
                                        dayjs(task.dueDate).isBefore(dayjs()) &&
                                        !isTerminalTaskStatus(task.status, task.taskType);

                                    return (
                                        <TableRow
                                            key={task.id}
                                            hover
                                            sx={{ '&:hover': { bgcolor: '#f8fafc' } }}
                                        >
                                            <TableCell>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: '#64748b',
                                                        fontFamily: 'monospace',
                                                        fontWeight: 700,
                                                    }}
                                                >
                                                    {task.code}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Box sx={{ minWidth: 180 }}>
                                                    <Typography
                                                        variant="body2"
                                                        fontWeight={600}
                                                        sx={{
                                                            cursor: 'pointer',
                                                            '&:hover': { color: '#059669' },
                                                        }}
                                                        onClick={() => navigate(`/tasks/${task.id}`)}
                                                    >
                                                        {task.title}
                                                    </Typography>
                                                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center" mt={0.25}>
                                                        {(task.subtaskCount ?? task.subtasks?.length ?? 0) > 0 && (
                                                            <Chip
                                                                size="small"
                                                                label="Công việc cha"
                                                                sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#e0f2fe', color: '#0369a1' }}
                                                            />
                                                        )}
                                                        {task.parentTaskId && (
                                                            <Chip
                                                                size="small"
                                                                label="Công việc con"
                                                                sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#ede9fe', color: '#6d28d9' }}
                                                            />
                                                        )}
                                                        {!task.parentTaskId && (task.subtaskCount ?? task.subtasks?.length ?? 0) === 0 && (
                                                            <Chip
                                                                size="small"
                                                                label="Độc lập"
                                                                sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#f1f5f9', color: '#475569' }}
                                                            />
                                                        )}
                                                    </Stack>
                                                    {task.parentTask && (
                                                        <Typography
                                                            variant="caption"
                                                            color="text.secondary"
                                                            sx={{ display: 'block', mt: 0.25, cursor: 'pointer', '&:hover': { color: '#0369a1' } }}
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                navigate(`/tasks/${task.parentTask.id}`);
                                                            }}
                                                            title={`${task.parentTask.code || `#${task.parentTask.id}`} - ${task.parentTask.title}`}
                                                        >
                                                            Thuộc: {task.parentTask.code || `#${task.parentTask.id}`} — {task.parentTask.title}
                                                        </Typography>
                                                    )}
                                                    {(task.department || task.categoryName || task.referenceCode) && (
                                                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center" mt={0.25}>
                                                            {task.referenceCode && (
                                                                <Chip
                                                                    size="small"
                                                                    variant="outlined"
                                                                    label={task.referenceCode}
                                                                    sx={{ height: 20, fontSize: '0.68rem' }}
                                                                />
                                                            )}
                                                            {(task.categoryName || task.department) && (
                                                                <Typography variant="caption" color="text.secondary">
                                                                    {[task.categoryName, task.department].filter(Boolean).join(' · ')}
                                                                </Typography>
                                                            )}
                                                        </Stack>
                                                    )}
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                <Stack direction="row" spacing={0.75} alignItems="center">
                                                    <StatusChip status={task.status} />
                                                    {task.assignmentResponseStatus === 'DECLINED' && (
                                                        <Chip
                                                            size="small"
                                                            color="error"
                                                            variant="outlined"
                                                            label="Cần điều phối lại"
                                                        />
                                                    )}
                                                    {task.reviewerAssignmentResponseStatus === 'DECLINED' && (
                                                        <Chip
                                                            size="small"
                                                            color="error"
                                                            variant="outlined"
                                                            label="Cần điều phối Reviewer"
                                                        />
                                                    )}
                                                    <SlaChip status={task.slaStatus} deadline={task.slaDeadline} />
                                                </Stack>
                                            </TableCell>
                                            <TableCell>
                                                {task.assigneeName ? (
                                                    <Box
                                                        display="flex"
                                                        alignItems="center"
                                                        gap={1}
                                                    >
                                                        <Avatar
                                                            sx={{
                                                                width: 28,
                                                                height: 28,
                                                                bgcolor: '#7c3aed',
                                                                fontSize: '0.7rem',
                                                                fontWeight: 600,
                                                            }}
                                                        >
                                                            {task.assigneeName.charAt(0)}
                                                        </Avatar>
                                                        <Typography variant="body2">
                                                            {task.assigneeName}
                                                        </Typography>
                                                    </Box>
                                                ) : (
                                                    <Typography
                                                        variant="caption"
                                                        color="textSecondary"
                                                    >
                                                        Chưa gán
                                                    </Typography>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: isOverdue
                                                            ? '#ef4444'
                                                            : '#64748b',
                                                        fontWeight: isOverdue ? 700 : 500,
                                                    }}
                                                >
                                                    {formatDate(task.dueDate)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <PriorityChip priority={task.priority} />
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
                                                            onClick={() =>
                                                                navigate(
                                                                    `/tasks/${task.id}`
                                                                )
                                                            }
                                                        >
                                                            <Visibility
                                                                sx={{ fontSize: 18 }}
                                                            />
                                                        </IconButton>
                                                    </Tooltip>
                                                    {canEditTask(task) && (
                                                        <Tooltip title="Chỉnh sửa">
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => handleEdit(task)}
                                                            >
                                                                <Edit sx={{ fontSize: 18 }} />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                    {canDelete && (
                                                        <Tooltip title="Xóa">
                                                            <IconButton
                                                                size="small"
                                                                color="error"
                                                                onClick={() => handleDelete(task)}
                                                            >
                                                                <Delete sx={{ fontSize: 18 }} />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                </Stack>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>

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
            )}

            {/* Dialogs */}
            <TaskFormDialog
                open={formDialog.open}
                task={formDialog.task}
                ticketOnly={formDialog.ticketOnly}
                defaultTaskType={formDialog.ticketOnly ? 'SUPPORT' : 'NORMAL'}
                onClose={() => {
                    setFormDialog({ open: false, task: null, ticketOnly: false });
                    if (location.state?.openCreate || location.state?.openTicket) {
                        navigate(`${location.pathname}${location.search}`, {
                            replace: true,
                            state: null,
                        });
                    }
                }}
                onSuccess={fetchTasks}
            />

            <DeleteTaskDialog
                open={deleteDialog.open}
                task={deleteDialog.task}
                loading={deleteDialog.loading}
                onClose={() =>
                    setDeleteDialog({ open: false, task: null, loading: false })
                }
                onArchive={confirmArchive}
                onConfirm={confirmDelete}
            />
        </Box>
    );
};

export default TaskList;
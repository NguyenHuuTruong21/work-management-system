import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Box, Button, Card, CardContent, CircularProgress, IconButton, MenuItem, Pagination,
    Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Tabs, TextField, Tooltip, Typography, Avatar, Chip,
} from '@mui/material';
import { Refresh, VisibilityOff } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { taskApi } from '../../api/taskApi';
import PriorityChip, { PRIORITY_CONFIG } from '../../components/ui/PriorityChip';
import StatusChip from '../../components/ui/StatusChip';
import TaskTypeChip from '../../components/ui/TaskTypeChip';
import useAuthStore from '../../store/authStore';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import { getAssetUrl } from '../../utils/url';

const TASK_VIEWS = [
    { value: 'ASSIGNED_TO_ME', label: 'Tôi phụ trách' },
    { value: 'ASSIGNED_BY_ME', label: 'Tôi đã giao' },
    { value: 'MINE', label: 'Tôi tham gia' },
    { value: 'WATCHING', label: 'Tôi đang theo dõi' },
];

const PAGE_SIZE = 20;

const MyTasks = () => {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const [view, setView] = useState('ASSIGNED_TO_ME');
    const [loading, setLoading] = useState(true);
    const [tasks, setTasks] = useState([]);
    const [unwatchingTaskId, setUnwatchingTaskId] = useState(null);
    const [page, setPage] = useState(1);
    const [filters, setFilters] = useState({
        keyword: '',
        status: '',
        taskType: '',
        priority: '',
        assigneeId: '',
        reviewerId: '',
        dueDate: '',
    });
    const views = useMemo(
        () => TASK_VIEWS.filter((item) => !item.roles || item.roles.includes(user?.role)),
        [user?.role],
    );

    const fetchMyTasks = useCallback(async () => {
        setLoading(true);
        try {
            const response = await taskApi.getMyTasks(view, 7);
            setTasks(response.data.data || []);
        } catch {
            setTasks([]);
            toast.error('Không thể tải danh sách công việc');
        } finally {
            setLoading(false);
        }
    }, [view]);

    const handleUnwatch = async (taskId) => {
        setUnwatchingTaskId(taskId);
        try {
            await taskApi.unwatch(taskId);
            setTasks((current) => current.filter((task) => task.id !== taskId));
            toast.success('Đã bỏ theo dõi công việc');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể bỏ theo dõi công việc');
        } finally {
            setUnwatchingTaskId(null);
        }
    };

    useEffect(() => {
        fetchMyTasks();
    }, [fetchMyTasks]);

    useEffect(() => {
        setPage(1);
    }, [view, filters]);

    const filteredTasks = useMemo(() => {
        const keyword = filters.keyword.trim().toLowerCase();
        return tasks.filter((task) => {
            if (keyword && !`${task.code || ''} ${task.title || ''}`.toLowerCase().includes(keyword)) return false;
            if (filters.status && task.status !== filters.status) return false;
            if (filters.taskType && task.taskType !== filters.taskType) return false;
            if (filters.priority && task.priority !== filters.priority) return false;
            if (filters.assigneeId && String(task.assigneeId) !== String(filters.assigneeId)) return false;
            if (filters.reviewerId && String(task.reviewerId) !== String(filters.reviewerId)) return false;
            if (filters.dueDate && (!task.dueDate || !dayjs(task.dueDate).isSame(dayjs(filters.dueDate), 'day'))) return false;
            return true;
        });
    }, [tasks, filters]);

    const totalPages = Math.max(1, Math.ceil(filteredTasks.length / PAGE_SIZE));
    const paginatedTasks = filteredTasks.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const assignees = useMemo(() => [...new Map(tasks
        .filter((task) => task.assigneeId)
        .map((task) => [task.assigneeId, { id: task.assigneeId, name: task.assigneeName }])).values()], [tasks]);
    const reviewers = useMemo(() => [...new Map(tasks
        .filter((task) => task.reviewerId)
        .map((task) => [task.reviewerId, { id: task.reviewerId, name: task.reviewerName }])).values()], [tasks]);

    const emptyMessage = {
        MINE: 'Bạn chưa có công việc đang phụ trách hoặc phối hợp.',
        ASSIGNED_TO_ME: 'Bạn chưa được giao công việc nào.',
        ASSIGNED_BY_ME: 'Bạn chưa tạo hoặc giao công việc nào.',
        UPCOMING: 'Không có công việc nào sắp đến hạn trong 7 ngày tới.',
        OVERDUE: 'Tuyệt vời! Bạn không có công việc nào quá hạn.',
        COMPLETED: 'Chưa có công việc nào hoàn thành.',
        RETURNED: 'Không có công việc nào bị trả lại.',
        WATCHING: 'Bạn chưa theo dõi công việc nào.',
    }[view];

    return (
        <Box className="fade-in">
            <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'stretch', sm: 'center' }}
                spacing={2}
                mb={3}
            >
                <Box>
                    <Typography variant="h4" fontWeight={700} sx={{ color: '#0f172a' }}>
                        Theo dõi công việc
                    </Typography>
                </Box>
                <Button
                    variant="outlined"
                    startIcon={<Refresh />}
                    onClick={fetchMyTasks}
                    disabled={loading}
                >
                    Làm mới
                </Button>
            </Stack>

            <Card sx={{ mb: 3 }}>
                <Tabs
                    value={view}
                    onChange={(_, selectedView) => setView(selectedView)}
                    variant="scrollable"
                    scrollButtons="auto"
                    allowScrollButtonsMobile
                    sx={{
                        px: 1,
                        borderBottom: '1px solid #f1f5f9',
                        '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 56 },
                    }}
                >
                    {views.map((item) => (
                        <Tab key={item.value} value={item.value} label={item.label} />
                    ))}
                </Tabs>
            </Card>

            <Stack direction="row" spacing={1} mb={2} sx={{ flexWrap: 'wrap', gap: 1 }}>
                <Chip
                    color="error"
                    variant="outlined"
                    label={`Quá hạn: ${tasks.filter((task) => task.isOverdue).length}`}
                />
                <Chip
                    color="warning"
                    variant="outlined"
                    label={`Bị trả lại: ${tasks.filter((task) => task.status === 'RETURNED' || task.status === 'REVISION_REQUIRED').length}`}
                />
                <Chip
                    variant="outlined"
                    label={`Chờ kiểm tra: ${tasks.filter((task) => ['PENDING_REVIEW', 'IN_REVIEW', 'REVIEW'].includes(task.status)).length}`}
                />
                <Chip
                    color="secondary"
                    variant="outlined"
                    label={`Chờ phê duyệt: ${tasks.filter((task) => task.status === 'PENDING_APPROVAL').length}`}
                />
                <Chip
                    color="warning"
                    variant="outlined"
                    label={`Bị chặn: ${tasks.filter((task) => task.isBlocked).length}`}
                />
            </Stack>

            <Card sx={{ mb: 2 }}>
                <CardContent sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: 1.5,
                }}>
                    <TextField size="small" label="Tìm công việc" value={filters.keyword}
                        onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))} />
                    <TextField select size="small" label="Trạng thái" value={filters.status}
                        onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
                        <MenuItem value="">Tất cả trạng thái</MenuItem>
                        {[...new Set(tasks.map((task) => task.status))].filter(Boolean).sort().map((status) => (
                            <MenuItem key={status} value={status}>{status}</MenuItem>
                        ))}
                    </TextField>
                    <TextField select size="small" label="Loại công việc" value={filters.taskType}
                        onChange={(event) => setFilters((current) => ({ ...current, taskType: event.target.value }))}>
                        <MenuItem value="">Tất cả loại</MenuItem>
                        {[
                            ['NORMAL', 'Thường ngày'],
                            ['DOCUMENT_PROCESSING', 'Xử lý văn bản'],
                            ['SUPPORT', 'Hỗ trợ'],
                            ['MAINTENANCE', 'Bảo trì'],
                            ['EMERGENCY', 'Khẩn cấp'],
                        ].map(([type, label]) => (
                            <MenuItem key={type} value={type}>{label}</MenuItem>
                        ))}
                    </TextField>
                    <TextField select size="small" label="Ưu tiên" value={filters.priority}
                        onChange={(event) => setFilters((current) => ({ ...current, priority: event.target.value }))}>
                        <MenuItem value="">Tất cả mức</MenuItem>
                        {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((priority) => (
                            <MenuItem key={priority} value={priority}>
                                {PRIORITY_CONFIG[priority]?.label || priority}
                            </MenuItem>
                        ))}
                    </TextField>
                    <TextField select size="small" label="Người thực hiện" value={filters.assigneeId}
                        onChange={(event) => setFilters((current) => ({ ...current, assigneeId: event.target.value }))}>
                        <MenuItem value="">Tất cả</MenuItem>
                        {assignees.map((person) => <MenuItem key={person.id} value={person.id}>{person.name}</MenuItem>)}
                    </TextField>
                    <TextField select size="small" label="Người kiểm tra" value={filters.reviewerId}
                        onChange={(event) => setFilters((current) => ({ ...current, reviewerId: event.target.value }))}>
                        <MenuItem value="">Tất cả</MenuItem>
                        {reviewers.map((person) => <MenuItem key={person.id} value={person.id}>{person.name}</MenuItem>)}
                    </TextField>
                    <TextField size="small" type="date" label="Hạn hoàn thành" value={filters.dueDate}
                        onChange={(event) => setFilters((current) => ({ ...current, dueDate: event.target.value }))}
                        slotProps={{ inputLabel: { shrink: true } }} />
                    <Button variant="text" onClick={() => setFilters({
                        keyword: '', status: '', taskType: '', priority: '',
                        assigneeId: '', reviewerId: '', dueDate: '',
                    })}>Xóa bộ lọc</Button>
                </CardContent>
            </Card>

            {loading ? (
                <Box textAlign="center" py={6}>
                    <CircularProgress />
                </Box>
            ) : filteredTasks.length === 0 ? (
                <Card>
                    <CardContent sx={{ p: 6, textAlign: 'center' }}>
                        <Typography variant="h6" color="text.secondary">
                            {emptyMessage}
                        </Typography>
                    </CardContent>
                </Card>
            ) : (
                <Card>
                    <TableContainer sx={{ overflowX: 'auto' }}>
                        <Table size="small" sx={{ minWidth: 1050 }}>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Mã công việc</TableCell>
                                    <TableCell>Tên công việc</TableCell>
                                    <TableCell>Người giao</TableCell>
                                    <TableCell>Người phụ trách</TableCell>
                                    <TableCell>Người phối hợp</TableCell>
                                    <TableCell>Người kiểm tra</TableCell>
                                    <TableCell>Ưu tiên</TableCell>
                                    <TableCell>Trạng thái</TableCell>
                                    <TableCell>Tiến độ</TableCell>
                                    <TableCell>Hạn hoàn thành</TableCell>
                                    <TableCell>Loại</TableCell>
                                    {view === 'WATCHING' && <TableCell align="right">Theo dõi</TableCell>}
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {paginatedTasks.map((task) => (
                                    <TableRow key={task.id} hover sx={{ cursor: 'pointer' }}
                                        onClick={() => navigate(`/tasks/${task.id}`)}>
                                        <TableCell sx={{ fontFamily: 'monospace' }}>{task.code || `#${task.id}`}</TableCell>
                                        <TableCell sx={{ minWidth: 220, fontWeight: 600 }}>
                                            {task.title}
                                            {task.parentTask && (
                                                <Typography variant="caption" display="block" color="primary" noWrap>
                                                    Công việc cha: {task.parentTask.code || `#${task.parentTask.id}`}
                                                </Typography>
                                            )}
                                            <Stack direction="row" spacing={0.5} mt={0.5} flexWrap="wrap">
                                                {task.isOverdue && <Chip size="small" color="error" label="Quá hạn" />}
                                                {(task.status === 'RETURNED' || task.status === 'REVISION_REQUIRED') && <Chip size="small" color="warning" label="Bị trả lại" />}
                                                {task.isBlocked && <Chip size="small" color="warning" label="Bị chặn" />}
                                            </Stack>
                                        </TableCell>
                                        <TableCell>
                                            <Stack direction="row" spacing={0.75} alignItems="center">
                                                <Avatar sx={{ width: 24, height: 24, fontSize: 12 }}>{task.creatorName?.charAt(0)}</Avatar>
                                                <Typography variant="body2">{task.creatorName || '—'}</Typography>
                                            </Stack>
                                        </TableCell>
                                        <TableCell>
                                            <Stack direction="row" spacing={0.75} alignItems="center">
                                                <Avatar src={getAssetUrl(task.assigneeAvatar)} sx={{ width: 24, height: 24, fontSize: 12 }}>
                                                    {task.assigneeName?.charAt(0)}
                                                </Avatar>
                                                <Typography variant="body2">{task.assigneeName || 'Chưa phân công'}</Typography>
                                            </Stack>
                                        </TableCell>
                                        <TableCell>{task.collaboratorNames?.join(', ') || '—'}</TableCell>
                                        <TableCell>{task.reviewerName || 'Chưa gán'}</TableCell>
                                        <TableCell><PriorityChip priority={task.priority} /></TableCell>
                                        <TableCell><StatusChip status={task.status} /></TableCell>
                                        <TableCell sx={{ minWidth: 120 }}>{task.progress ?? 0}%</TableCell>
                                        <TableCell>{task.dueDate ? dayjs(task.dueDate).format('DD/MM/YYYY') : '—'}</TableCell>
                                        <TableCell><TaskTypeChip taskType={task.taskType} /></TableCell>
                                        {view === 'WATCHING' && (
                                            <TableCell align="right">
                                                <Tooltip title="Bỏ theo dõi">
                                                    <span>
                                                        <IconButton
                                                            aria-label="Bỏ theo dõi công việc"
                                                            color="error"
                                                            disabled={unwatchingTaskId === task.id}
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                handleUnwatch(task.id);
                                                            }}
                                                        >
                                                            <VisibilityOff />
                                                        </IconButton>
                                                    </span>
                                                </Tooltip>
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                    {totalPages > 1 && (
                        <Box display="flex" justifyContent="center" py={2}>
                            <Pagination count={totalPages} page={page}
                                onChange={(_, value) => setPage(value)} color="primary" />
                        </Box>
                    )}
                </Card>
            )}
        </Box>
    );
};

export default MyTasks;

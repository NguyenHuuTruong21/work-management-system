import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Alert, Box, Button, Card, CardContent, CircularProgress, MenuItem, Stack,
    Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs,
    TextField, Typography,
} from '@mui/material';
import { OpenInNew, Refresh } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import toast from 'react-hot-toast';
import { taskApi } from '../../api/taskApi';
import { userApi } from '../../api/userApi';
import PriorityChip from '../../components/ui/PriorityChip';
import StatusChip from '../../components/ui/StatusChip';
import TaskTypeChip from '../../components/ui/TaskTypeChip';
import useAuthStore from '../../store/authStore';

dayjs.locale('vi');

const QUEUES = [
    { value: 'REVIEW', label: 'Chờ tôi kiểm tra', roles: ['REVIEWER'] },
    { value: 'PROCESSING', label: 'Đang được tôi xử lý' },
    { value: 'PROCESSED', label: 'Đã được tôi xử lý' },
    { value: 'RETURNED', label: 'Bị trả lại' },
    { value: 'OVERDUE', label: 'Quá hạn xử lý' },
];

const TASK_TYPES = [
    ['NORMAL', 'Thường ngày'],
    ['DOCUMENT_PROCESSING', 'Xử lý văn bản'],
    ['SUPPORT', 'Hỗ trợ'],
    ['MAINTENANCE', 'Bảo trì'],
    ['EMERGENCY', 'Khẩn cấp'],
];

const PRIORITIES = [
    ['LOW', 'Thấp'],
    ['MEDIUM', 'Trung bình'],
    ['HIGH', 'Cao'],
    ['URGENT', 'Khẩn cấp'],
];

const emptyFilters = {
    department: '',
    assigneeId: '',
    taskType: '',
    priority: '',
    dateFrom: '',
    dateTo: '',
};

const formatDuration = (seconds = 0) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (days) return `${days} ngày ${hours} giờ`;
    if (hours) return `${hours} giờ ${minutes} phút`;
    return `${minutes} phút`;
};

const formatDate = (date) => (date ? dayjs(date).format('DD/MM/YYYY HH:mm') : '—');

const TaskWorkQueue = () => {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const queues = useMemo(
        () => QUEUES.filter((item) => !item.roles || item.roles.includes(user?.role)),
        [user?.role],
    );
    const [selectedQueue, setSelectedQueue] = useState(null);
    const activeQueue = queues.some((item) => item.value === selectedQueue)
        ? selectedQueue
        : queues[0]?.value || 'PROCESSING';
    const [filters, setFilters] = useState(emptyFilters);
    const [items, setItems] = useState([]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchQueue = useCallback(async () => {
        setLoading(true);
        const params = Object.fromEntries(
            Object.entries({ queue: activeQueue, ...filters }).filter(([, value]) => value !== ''),
        );
        try {
            const response = await taskApi.getWorkQueue(params);
            setItems(response.data.data || []);
        } catch (error) {
            setItems([]);
            toast.error(error.response?.data?.message || 'Không thể tải hàng đợi công việc');
        } finally {
            setLoading(false);
        }
    }, [activeQueue, filters]);

    useEffect(() => {
        fetchQueue();
    }, [fetchQueue]);

    useEffect(() => {
        userApi.lookup()
            .then((response) => setUsers(response.data.data || []))
            .catch((error) => toast.error(error.response?.data?.message || 'Không thể tải danh sách nhân sự'));
    }, []);

    const departments = useMemo(
        () => [...new Set(users.map((person) => person.department).filter(Boolean))].sort(),
        [users],
    );

    const updateFilter = (key) => (event) => {
        setFilters((current) => ({ ...current, [key]: event.target.value }));
    };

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
                    <Typography variant="h4" fontWeight={700}>Hàng đợi công việc</Typography>
                </Box>
                <Stack direction="row" spacing={1}>
                    {user?.role === 'DIRECTOR' && (
                        <Button variant="outlined" onClick={() => navigate('/tasks/approval-queue')}>
                            Mở hàng đợi phê duyệt
                        </Button>
                    )}
                    <Button variant="outlined" startIcon={<Refresh />} onClick={fetchQueue} disabled={loading}>
                        Làm mới
                    </Button>
                </Stack>
            </Stack>

            <Card sx={{ mb: 2 }}>
                <Tabs
                    value={activeQueue}
                    onChange={(_, value) => setSelectedQueue(value)}
                    variant="scrollable"
                    scrollButtons="auto"
                    allowScrollButtonsMobile
                >
                    {queues.map((item) => (
                        <Tab key={item.value} value={item.value} label={item.label} />
                    ))}
                </Tabs>
            </Card>

            <Card sx={{ mb: 2 }}>
                <CardContent>
                    <Box sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                        gap: 1.5,
                    }}>
                        <TextField select size="small" label="Phòng ban" value={filters.department}
                            onChange={updateFilter('department')}>
                            <MenuItem value="">Tất cả phòng ban</MenuItem>
                            {departments.map((department) => (
                                <MenuItem key={department} value={department}>{department}</MenuItem>
                            ))}
                        </TextField>
                        <TextField select size="small" label="Người thực hiện" value={filters.assigneeId}
                            onChange={updateFilter('assigneeId')}>
                            <MenuItem value="">Tất cả nhân sự</MenuItem>
                            {users.map((person) => (
                                <MenuItem key={person.id} value={person.id}>{person.fullName}</MenuItem>
                            ))}
                        </TextField>
                        <TextField select size="small" label="Loại công việc" value={filters.taskType}
                            onChange={updateFilter('taskType')}>
                            <MenuItem value="">Tất cả loại</MenuItem>
                            {TASK_TYPES.map(([value, label]) => (
                                <MenuItem key={value} value={value}>{label}</MenuItem>
                            ))}
                        </TextField>
                        <TextField select size="small" label="Mức độ ưu tiên" value={filters.priority}
                            onChange={updateFilter('priority')}>
                            <MenuItem value="">Tất cả mức độ</MenuItem>
                            {PRIORITIES.map(([value, label]) => (
                                <MenuItem key={value} value={value}>{label}</MenuItem>
                            ))}
                        </TextField>
                        <TextField size="small" type="date" label="Từ ngày vào hàng đợi"
                            value={filters.dateFrom} onChange={updateFilter('dateFrom')}
                            slotProps={{ inputLabel: { shrink: true } }} />
                        <TextField size="small" type="date" label="Đến ngày vào hàng đợi"
                            value={filters.dateTo} onChange={updateFilter('dateTo')}
                            slotProps={{ inputLabel: { shrink: true } }} />
                        <Button variant="text" onClick={() => setFilters(emptyFilters)}>
                            Xóa bộ lọc
                        </Button>
                    </Box>
                </CardContent>
            </Card>

            <Card>
                {loading ? (
                    <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
                ) : items.length === 0 ? (
                    <Box py={6} px={3} textAlign="center">
                        <Typography fontWeight={600}>Không có công việc trong hàng đợi này</Typography>
                        <Typography color="text.secondary" variant="body2" mt={0.5}>
                            Thử thay đổi bộ lọc hoặc chọn hàng đợi khác.
                        </Typography>
                    </Box>
                ) : (
                    <TableContainer>
                        <Table size="small" sx={{ minWidth: 1500 }}>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Mã / Tên công việc</TableCell>
                                    <TableCell>Loại công việc</TableCell>
                                    <TableCell>Người thực hiện</TableCell>
                                    <TableCell>Người gửi kiểm tra</TableCell>
                                    <TableCell>Bước hiện tại</TableCell>
                                    <TableCell>Ngày gửi kiểm tra</TableCell>
                                    <TableCell>Thời gian chờ</TableCell>
                                    <TableCell>Ưu tiên</TableCell>
                                    <TableCell>Trạng thái</TableCell>
                                    <TableCell>Thao tác</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {items.map((item) => {
                                    const task = item.task;
                                    return (
                                        <TableRow key={task.id} hover>
                                            <TableCell>
                                                <Stack spacing={0.25}>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {task.code || `#${task.id}`}
                                                    </Typography>
                                                    <Typography fontWeight={600}>{task.title}</Typography>
                                                    {task.parentTask && (
                                                        <Typography variant="caption" color="primary" noWrap>
                                                            Công việc cha: {task.parentTask.code || `#${task.parentTask.id}`}
                                                        </Typography>
                                                    )}
                                                </Stack>
                                            </TableCell>
                                            <TableCell><TaskTypeChip taskType={task.taskType} /></TableCell>
                                            <TableCell>{task.assigneeName || 'Chưa phân công'}</TableCell>
                                            <TableCell>{item.submittedByName || '—'}</TableCell>
                                            <TableCell><StatusChip status={item.currentStep} /></TableCell>
                                            <TableCell>{formatDate(item.sentForReviewAt)}</TableCell>
                                            <TableCell>{formatDuration(item.waitingSeconds)}</TableCell>
                                            <TableCell><PriorityChip priority={task.priority} /></TableCell>
                                            <TableCell><StatusChip status={task.status} /></TableCell>
                                            <TableCell>
                                                <Button size="small" endIcon={<OpenInNew />}
                                                    onClick={() => navigate(`/tasks/${task.id}`)}>
                                                    {item.nextAction}
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}
            </Card>
        </Box>
    );
};

export default TaskWorkQueue;

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog,
    DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment,
    MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import {
    Add, CalendarMonth, ChevronLeft, ChevronRight, EventAvailable, Refresh, Search, Today, ViewAgenda,
} from '@mui/icons-material';
import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { taskApi } from '../../api/taskApi';
import { departmentApi } from '../../api/departmentApi';
import TaskFormDialog from '../../components/task/TaskFormDialog';
import TaskViewSwitcher from '../../components/task/TaskViewSwitcher';
import TaskColorPicker from '../../components/task/TaskColorPicker';
import useAuthStore from '../../store/authStore';
import { loadTaskColors, saveTaskColor } from '../../utils/taskColors';
import { TASK_STATUSES_BY_TYPE, STATUS_CONFIG } from '../../components/ui/StatusChip';

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const MONTHS = [
    'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
    'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];

const TaskCalendar = () => {
    const navigate = useNavigate();
    const { hasRole, user } = useAuthStore();
    const [loading, setLoading] = useState(true);
    const [tasks, setTasks] = useState([]);
    const [month, setMonth] = useState(() => dayjs().startOf('month'));
    const [keyword, setKeyword] = useState('');
    const [taskType, setTaskType] = useState('');
    const [status, setStatus] = useState('');
    const [department, setDepartment] = useState('');
    const [departments, setDepartments] = useState([]);
    const [calendarView, setCalendarView] = useState('month');
    const [taskColors, setTaskColors] = useState(loadTaskColors);
    const [formDialog, setFormDialog] = useState({ open: false, ticketOnly: false });
    const [extensionDialog, setExtensionDialog] = useState({
        open: false,
        task: null,
        dueDate: '',
        reason: '',
        reasonCategory: 'OTHER',
        recoveryPlan: '',
        loading: false,
    });

    const canCreate = hasRole(['DIRECTOR', 'MANAGER']);
    const canCreateTicket = hasRole(['MANAGER', 'STAFF', 'REVIEWER']);

    const fetchTasks = useCallback(async () => {
        setLoading(true);
        try {
            const firstPage = await taskApi.getAll({
                page: 0,
                size: 100,
                sortBy: 'dueDate',
                sortDirection: 'asc',
            });
            const firstData = firstPage.data.data;
            const pages = Array.from({ length: Math.max(0, (firstData.totalPages || 1) - 1) }, (_, index) => index + 1);
            const remainingPages = await Promise.all(pages.map((page) => taskApi.getAll({
                page,
                size: 100,
                sortBy: 'dueDate',
                sortDirection: 'asc',
            })));
            setTasks([
                ...(firstData.content || []),
                ...remainingPages.flatMap((response) => response.data.data.content || []),
            ]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể tải lịch công việc');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchTasks();
        departmentApi.getAll({ active: true })
            .then((res) => setDepartments(res.data.data || []))
            .catch(() => setDepartments([]));
    }, [fetchTasks]);

    const visibleTasks = useMemo(() => {
        const query = keyword.trim().toLocaleLowerCase();
        return tasks.filter((task) => {
            const matchesKeyword = !query
                || task.title?.toLocaleLowerCase().includes(query)
                || task.code?.toLocaleLowerCase().includes(query)
                || task.referenceCode?.toLocaleLowerCase().includes(query)
                || task.assigneeName?.toLocaleLowerCase().includes(query);
            return matchesKeyword
                && (!taskType || task.taskType === taskType)
                && (!status || task.status === status)
                && (!department || task.department === department);
        });
    }, [department, keyword, status, taskType, tasks]);

    const upcomingSevenDaysTasks = useMemo(() => {
        const start = dayjs().startOf('day');
        const end = start.add(7, 'day').endOf('day');
        return visibleTasks
            .filter((task) => task.dueDate && dayjs(task.dueDate).isAfter(start.subtract(1, 'ms')) && dayjs(task.dueDate).isBefore(end))
            .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    }, [visibleTasks]);

    const availableStatuses = taskType
        ? TASK_STATUSES_BY_TYPE[taskType] || Object.keys(STATUS_CONFIG)
        : Object.keys(STATUS_CONFIG);

    const days = useMemo(() => {
        const firstDay = month.startOf('month').startOf('week');
        const lastDay = month.endOf('month').endOf('week');
        const dayCount = lastDay.diff(firstDay, 'day') + 1;
        return Array.from({ length: dayCount }, (_, index) => firstDay.add(index, 'day'));
    }, [month]);

    const unscheduledTasks = visibleTasks.filter((task) => !task.dueDate);

    const tasksForDay = (date) => visibleTasks.filter((task) =>
        task.dueDate && dayjs(task.dueDate).format('YYYY-MM-DD') === date.format('YYYY-MM-DD')
    );

    const handleColorChange = (task, color) => {
        try {
            setTaskColors(saveTaskColor(task.id, color));
        } catch {
            toast.error('Không thể lưu màu công việc');
        }
    };

    const handleDragEnd = async ({ destination, draggableId }) => {
        if (!destination) return;
        const task = tasks.find((item) => String(item.id) === draggableId);
        if (!task) return;
        if (destination.droppableId === 'unscheduled') {
            toast.error('Không thể bỏ hạn hoàn thành qua thao tác kéo thả');
            return;
        }

        const targetDate = destination.droppableId.replace('day-', '');
        const proposedDueDate = `${targetDate}T23:59`;
        const newDueDate = dayjs(proposedDueDate);
        if (task.dueDate && dayjs(task.dueDate).format('YYYY-MM-DD') === targetDate) return;
        if (task.startDate && !newDueDate.isAfter(dayjs(task.startDate))) {
            toast.error('Hạn hoàn thành phải sau ngày bắt đầu');
            return;
        }

        if (!task.dueDate) {
            try {
                await taskApi.update(task.id, { dueDate: proposedDueDate });
                setTasks((current) => current.map((item) =>
                    item.id === task.id ? { ...item, dueDate: proposedDueDate } : item
                ));
                toast.success('Đã xếp công việc vào lịch');
            } catch (error) {
                toast.error(error.response?.data?.message || 'Không thể xếp lịch công việc');
            }
            return;
        }

        if (!newDueDate.isAfter(dayjs(task.dueDate))) {
            toast.error('Hạn hiện tại chỉ có thể thay đổi bằng đề xuất gia hạn đến ngày muộn hơn');
            return;
        }
        const isAssignedRequester = user?.role !== 'ADMIN' && task.assigneeId === user.id;
        const managerCanManage = user?.role === 'MANAGER'
            && (task.assigneeId === user.id || task.creatorId === user.id
                || task.supervisorId === user.id
                || Boolean(task.department && user.department
                    && task.department.toLowerCase() === user.department.toLowerCase())
                || ['SUPPORT', 'EMERGENCY'].includes(task.taskType));
        if (!isAssignedRequester && !managerCanManage) {
            toast.error('Chỉ người phụ trách hoặc quản lý có thẩm quyền được xin gia hạn');
            return;
        }
        if (newDueDate.isBefore(dayjs(), 'day')) {
            toast.error('Ngày đề xuất gia hạn không được trước ngày hôm nay');
            return;
        }
        setExtensionDialog({
            open: true,
            task,
            dueDate: proposedDueDate,
            reason: '',
            reasonCategory: 'OTHER',
            recoveryPlan: '',
            loading: false,
        });
    };

    const handleExtensionSubmit = async () => {
        if (!extensionDialog.task || !extensionDialog.reason.trim()) return;
        if (!dayjs(extensionDialog.dueDate).isAfter(dayjs(extensionDialog.task.dueDate))) {
            toast.error('Hạn đề xuất phải sau hạn hiện tại');
            return;
        }
        if (dayjs(extensionDialog.dueDate).isBefore(dayjs(), 'day')) {
            toast.error('Ngày đề xuất gia hạn không được trước ngày hôm nay');
            return;
        }

        setExtensionDialog((current) => ({ ...current, loading: true }));
        try {
            await taskApi.requestDeadlineExtension(extensionDialog.task.id, {
                proposedDueDate: extensionDialog.dueDate,
                reason: extensionDialog.reason.trim(),
                reasonCategory: extensionDialog.reasonCategory,
                recoveryPlan: extensionDialog.recoveryPlan.trim(),
            });
            toast.success('Đã gửi đề xuất gia hạn; lịch sẽ cập nhật khi được duyệt');
            setExtensionDialog({
                open: false,
                task: null,
                dueDate: '',
                reason: '',
                reasonCategory: 'OTHER',
                recoveryPlan: '',
                loading: false,
            });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể gửi đề xuất gia hạn');
            setExtensionDialog((current) => ({ ...current, loading: false }));
        }
    };

    const openCreateDialog = (ticketOnly = false) => {
        setFormDialog({ open: true, ticketOnly });
    };

    return (
        <Box className="fade-in" sx={{ minWidth: 0 }}>
            <Stack
                direction={{ xs: 'column', lg: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'stretch', lg: 'center' }}
                spacing={2}
                mb={2.5}
            >
                <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <CalendarMonth sx={{ color: '#059669' }} />
                        <Typography variant="h5" fontWeight={700} color="#0f172a">
                            Lịch công việc
                        </Typography>
                    </Stack>
                </Box>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                    <TaskViewSwitcher canBoard={hasRole(['DIRECTOR', 'MANAGER', 'STAFF'])} />
                    {canCreate && (
                        <Button variant="contained" startIcon={<Add />} onClick={() => openCreateDialog()}>
                            Tạo công việc
                        </Button>
                    )}
                    {!canCreate && canCreateTicket && (
                        <Button variant="contained" startIcon={<Add />} onClick={() => openCreateDialog(true)}>
                            Gửi yêu cầu hỗ trợ
                        </Button>
                    )}
                </Stack>
            </Stack>

            <Card sx={{ overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 4px 18px rgba(15,23,42,0.04)' }}>
                <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'stretch', md: 'center' }}
                    spacing={1.5}
                    sx={{ p: 2, borderBottom: '1px solid #e8edf4' }}
                >
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Today />}
                            onClick={() => setMonth(dayjs().startOf('month'))}
                        >
                            Hôm nay
                        </Button>
                        <IconButton
                            aria-label="Tháng trước"
                            onClick={() => setMonth((current) => current.subtract(1, 'month'))}
                        >
                            <ChevronLeft />
                        </IconButton>
                        <IconButton
                            aria-label="Tháng sau"
                            onClick={() => setMonth((current) => current.add(1, 'month'))}
                        >
                            <ChevronRight />
                        </IconButton>
                        <Typography variant="h6" fontWeight={700} color="#0f172a">
                            {MONTHS[month.month()]} {month.year()}
                        </Typography>
                        <IconButton
                            aria-label="Làm mới lịch"
                            onClick={fetchTasks}
                            disabled={loading}
                        >
                            <Refresh fontSize="small" />
                        </IconButton>
                    </Stack>
                    <TextField
                        size="small"
                        value={keyword}
                        onChange={(event) => setKeyword(event.target.value)}
                        placeholder="Tìm công việc..."
                        sx={{ width: { xs: '100%', md: 260 } }}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <Search sx={{ fontSize: 19, color: '#94a3b8' }} />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />
                    <TextField
                        select
                        size="small"
                        label="Loại công việc"
                        value={taskType}
                        onChange={(event) => {
                            setTaskType(event.target.value);
                            setStatus('');
                        }}
                        sx={{ width: { xs: '100%', sm: 180 } }}
                    >
                        <MenuItem value="">Tất cả loại</MenuItem>
                        <MenuItem value="NORMAL">Thường ngày</MenuItem>
                        <MenuItem value="DOCUMENT_PROCESSING">Xử lý văn bản</MenuItem>
                        <MenuItem value="SUPPORT">Hỗ trợ</MenuItem>
                        <MenuItem value="MAINTENANCE">Bảo trì</MenuItem>
                        <MenuItem value="EMERGENCY">Khẩn cấp</MenuItem>
                    </TextField>
                    <TextField
                        select
                        size="small"
                        label="Trạng thái"
                        value={status}
                        onChange={(event) => setStatus(event.target.value)}
                        sx={{ width: { xs: '100%', sm: 180 } }}
                    >
                        <MenuItem value="">Tất cả trạng thái</MenuItem>
                        {availableStatuses.map((value) => (
                            <MenuItem key={value} value={value}>
                                {STATUS_CONFIG[value]?.label || value}
                            </MenuItem>
                        ))}
                    </TextField>
                    <TextField
                        select
                        size="small"
                        label="Bộ phận"
                        value={department}
                        onChange={(event) => setDepartment(event.target.value)}
                        sx={{ width: { xs: '100%', sm: 180 } }}
                    >
                        <MenuItem value="">Tất cả bộ phận</MenuItem>
                        {departments.map((dept) => (
                            <MenuItem key={dept.id} value={dept.name}>{dept.name}</MenuItem>
                        ))}
                    </TextField>
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={calendarView}
                        onChange={(_, value) => value && setCalendarView(value)}
                    >
                        <ToggleButton value="month">
                            <CalendarMonth fontSize="small" sx={{ mr: 0.5 }} /> Lịch tháng
                        </ToggleButton>
                        <ToggleButton value="agenda7">
                            <ViewAgenda fontSize="small" sx={{ mr: 0.5 }} /> Sắp hạn 7 ngày ({upcomingSevenDaysTasks.length})
                        </ToggleButton>
                    </ToggleButtonGroup>
                </Stack>

                {loading ? (
                    <Box sx={{ minHeight: 420, display: 'grid', placeItems: 'center' }}>
                        <CircularProgress />
                    </Box>
                ) : calendarView === 'agenda7' ? (
                    <Box sx={{ p: 2 }}>
                        {upcomingSevenDaysTasks.length === 0 ? (
                            <Alert severity="info">Không có công việc nào đến hạn trong 7 ngày tới theo bộ lọc hiện tại.</Alert>
                        ) : (
                            <Stack spacing={1.25}>
                                {upcomingSevenDaysTasks.map((task) => (
                                    <Card
                                        key={task.id}
                                        variant="outlined"
                                        onClick={() => navigate(`/tasks/${task.id}`)}
                                        sx={{ cursor: 'pointer', '&:hover': { borderColor: 'primary.main', bgcolor: '#f8fafc' } }}
                                    >
                                        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                                            <Stack
                                                direction={{ xs: 'column', sm: 'row' }}
                                                justifyContent="space-between"
                                                alignItems={{ sm: 'center' }}
                                                spacing={1}
                                            >
                                                <Box sx={{ minWidth: 0 }}>
                                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" mb={0.5}>
                                                        <Typography variant="caption" fontWeight={700} color="text.secondary">
                                                            {task.code || `#${task.id}`}
                                                        </Typography>
                                                        {task.referenceCode && <Chip size="small" variant="outlined" label={task.referenceCode} />}
                                                        {task.department && <Chip size="small" label={task.department} />}
                                                    </Stack>
                                                    <Typography fontWeight={700}>{task.title}</Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        Phụ trách: {task.assigneeName || 'Chưa phân công'} · Trạng thái: {STATUS_CONFIG[task.status]?.label || task.status}
                                                    </Typography>
                                                </Box>
                                                <Chip
                                                    color="warning"
                                                    variant="outlined"
                                                    label={`Hạn: ${dayjs(task.dueDate).format('DD/MM/YYYY HH:mm')}`}
                                                />
                                            </Stack>
                                        </CardContent>
                                    </Card>
                                ))}
                            </Stack>
                        )}
                    </Box>
                ) : (
                    <DragDropContext onDragEnd={handleDragEnd}>
                        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: 'minmax(0, 1fr) 280px' } }}>
                            <Box sx={{ minWidth: 0, overflowX: 'auto' }}>
                                <Box sx={{ minWidth: 640 }}>
                                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
                                        {WEEKDAYS.map((weekday, index) => (
                                            <Box
                                                key={weekday}
                                                sx={{
                                                    p: 1.25,
                                                    color: '#64748b',
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                    borderBottom: '1px solid #e8edf4',
                                                    borderRight: index < 6 ? '1px solid #e8edf4' : 0,
                                                }}
                                            >
                                                {weekday}
                                            </Box>
                                        ))}
                                    </Box>
                                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
                                        {days.map((date, index) => {
                                            const isCurrentMonth = date.month() === month.month();
                                            const isToday = date.isSame(dayjs(), 'day');
                                            const dateTasks = tasksForDay(date);
                                            const dateKey = date.format('YYYY-MM-DD');

                                            return (
                                                <Droppable key={dateKey} droppableId={`day-${dateKey}`}>
                                                    {(provided, snapshot) => (
                                                        <Box
                                                            ref={provided.innerRef}
                                                            {...provided.droppableProps}
                                                            sx={{
                                                                minHeight: { xs: 112, md: 132 },
                                                                p: 0.75,
                                                                borderBottom: '1px solid #e8edf4',
                                                                borderRight: index % 7 < 6 ? '1px solid #e8edf4' : 0,
                                                                bgcolor: snapshot.isDraggingOver
                                                                    ? '#ecfdf5'
                                                                    : isToday ? '#f0fdf9' : 'white',
                                                                opacity: isCurrentMonth ? 1 : 0.56,
                                                                transition: 'background-color 0.15s',
                                                            }}
                                                        >
                                                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 0.5 }}>
                                                                <Box
                                                                    sx={{
                                                                        minWidth: 25,
                                                                        height: 25,
                                                                        px: 0.5,
                                                                        display: 'grid',
                                                                        placeItems: 'center',
                                                                        borderRadius: '50%',
                                                                        bgcolor: isToday ? '#10b981' : 'transparent',
                                                                        color: isToday ? 'white' : '#334155',
                                                                        fontSize: '0.75rem',
                                                                        fontWeight: 600,
                                                                    }}
                                                                >
                                                                    {date.date()}
                                                                </Box>
                                                            </Box>
                                                            <Stack spacing={0.5}>
                                                                {dateTasks.map((task, taskIndex) => (
                                                                    <Draggable
                                                                        key={task.id}
                                                                        draggableId={String(task.id)}
                                                                        index={taskIndex}
                                                                    >
                                                                        {(dragProvided, dragSnapshot) => {
                                                                            const color = taskColors[task.id] || task.categoryColor;
                                                                            return (
                                                                                <Box
                                                                                    ref={dragProvided.innerRef}
                                                                                    {...dragProvided.draggableProps}
                                                                                    {...dragProvided.dragHandleProps}
                                                                                    onClick={() => navigate(`/tasks/${task.id}`)}
                                                                                    sx={{
                                                                                        display: 'flex',
                                                                                        alignItems: 'center',
                                                                                        gap: 0.25,
                                                                                        minWidth: 0,
                                                                                        px: 0.5,
                                                                                        borderRadius: 1,
                                                                                        border: `1px solid ${color || '#cbd5e1'}`,
                                                                                        borderLeft: `3px solid ${color || '#64748b'}`,
                                                                                        bgcolor: color ? `${color}12` : '#f8fafc',
                                                                                        cursor: dragSnapshot.isDragging ? 'grabbing' : 'pointer',
                                                                                        boxShadow: dragSnapshot.isDragging ? '0 4px 12px rgba(15,23,42,0.16)' : 'none',
                                                                                        ...dragProvided.draggableProps.style,
                                                                                    }}
                                                                                >
                                                                                    <Typography
                                                                                        variant="caption"
                                                                                        noWrap
                                                                                        sx={{ flex: 1, minWidth: 0, fontSize: '0.68rem', color: '#334155' }}
                                                                                    >
                                                                                        {task.title}
                                                                                    </Typography>
                                                                                    <TaskColorPicker
                                                                                        color={color}
                                                                                        onChange={(nextColor) => handleColorChange(task, nextColor)}
                                                                                    />
                                                                                </Box>
                                                                            );
                                                                        }}
                                                                    </Draggable>
                                                                ))}
                                                            </Stack>
                                                            {provided.placeholder}
                                                        </Box>
                                                    )}
                                                </Droppable>
                                            );
                                        })}
                                    </Box>
                                </Box>
                            </Box>

                            <Box sx={{ borderLeft: { xl: '1px solid #e8edf4' }, p: 2, minWidth: 0 }}>
                                <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                                    <Box>
                                        <Typography variant="subtitle2" fontWeight={700}>Chưa xếp lịch</Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {unscheduledTasks.length} công việc
                                        </Typography>
                                    </Box>
                                    <EventAvailable sx={{ color: '#10b981', fontSize: 20 }} />
                                </Stack>
                                <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
                                    Kéo thẻ vào ngày để đặt hạn hoàn thành.
                                </Typography>
                                <Droppable droppableId="unscheduled">
                                    {(provided, snapshot) => (
                                        <Stack
                                            ref={provided.innerRef}
                                            {...provided.droppableProps}
                                            spacing={1}
                                            sx={{
                                                maxHeight: { xl: 'calc(100vh - 360px)' },
                                                overflowY: 'auto',
                                                p: 0.5,
                                                borderRadius: 1.5,
                                                bgcolor: snapshot.isDraggingOver ? '#fff7ed' : 'transparent',
                                            }}
                                        >
                                            {unscheduledTasks.map((task, index) => (
                                                <Draggable
                                                    key={task.id}
                                                    draggableId={String(task.id)}
                                                    index={index}
                                                >
                                                    {(provided, snapshot) => {
                                                        const color = taskColors[task.id] || task.categoryColor;
                                                        return (
                                                            <Card
                                                                ref={provided.innerRef}
                                                                {...provided.draggableProps}
                                                                {...provided.dragHandleProps}
                                                                variant="outlined"
                                                                onClick={() => navigate(`/tasks/${task.id}`)}
                                                                sx={{
                                                                    borderColor: color || '#e2e8f0',
                                                                    cursor: snapshot.isDragging ? 'grabbing' : 'pointer',
                                                                    ...provided.draggableProps.style,
                                                                }}
                                                            >
                                                                <CardContent sx={{ p: '10px !important' }}>
                                                                    <Stack direction="row" alignItems="center" spacing={1}>
                                                                        <Avatar
                                                                            sx={{
                                                                                width: 26,
                                                                                height: 26,
                                                                                bgcolor: color || '#e2e8f0',
                                                                                color: color ? 'white' : '#64748b',
                                                                                fontSize: '0.68rem',
                                                                            }}
                                                                        >
                                                                            {task.assigneeName?.charAt(0) || '?'}
                                                                        </Avatar>
                                                                        <Box sx={{ minWidth: 0, flex: 1 }}>
                                                                            <Typography variant="caption" color="text.secondary" display="block">
                                                                                {task.code}
                                                                            </Typography>
                                                                            <Typography variant="body2" fontWeight={600} noWrap>
                                                                                {task.title}
                                                                            </Typography>
                                                                        </Box>
                                                                        <TaskColorPicker
                                                                            color={color}
                                                                            onChange={(nextColor) => handleColorChange(task, nextColor)}
                                                                        />
                                                                    </Stack>
                                                                </CardContent>
                                                            </Card>
                                                        );
                                                    }}
                                                </Draggable>
                                            ))}
                                            {provided.placeholder}
                                            {unscheduledTasks.length === 0 && (
                                                <Box sx={{ textAlign: 'center', py: 4, color: '#94a3b8' }}>
                                                    <EventAvailable sx={{ fontSize: 30, mb: 0.5 }} />
                                                    <Typography variant="caption" display="block">Không có công việc chưa xếp lịch</Typography>
                                                </Box>
                                            )}
                                        </Stack>
                                    )}
                                </Droppable>
                            </Box>
                        </Box>
                    </DragDropContext>
                )}
            </Card>

            <TaskFormDialog
                open={formDialog.open}
                ticketOnly={formDialog.ticketOnly}
                defaultTaskType={formDialog.ticketOnly ? 'SUPPORT' : 'NORMAL'}
                onClose={() => setFormDialog({ open: false, ticketOnly: false })}
                onSuccess={fetchTasks}
            />

            <Dialog
                open={extensionDialog.open}
                onClose={() => !extensionDialog.loading && setExtensionDialog({
                    open: false, task: null, dueDate: '', reason: '', reasonCategory: 'OTHER',
                    recoveryPlan: '', loading: false,
                })}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle>Đề xuất gia hạn công việc</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <Alert severity="info">
                            Deadline chỉ được cập nhật sau khi đề xuất này được duyệt.
                        </Alert>
                        <Typography variant="body2" color="text.secondary">
                            {extensionDialog.task?.title}
                        </Typography>
                        <TextField
                            label="Hạn hoàn thành đề xuất"
                            type="datetime-local"
                            value={extensionDialog.dueDate}
                            onChange={(event) => setExtensionDialog((current) => ({
                                ...current,
                                dueDate: event.target.value,
                            }))}
                            slotProps={{ inputLabel: { shrink: true } }}
                            required
                        />
                        <TextField
                            select
                            label="Nhóm lý do"
                            value={extensionDialog.reasonCategory}
                            onChange={(event) => setExtensionDialog((current) => ({
                                ...current, reasonCategory: event.target.value,
                            }))}
                        >
                            <MenuItem value="WAITING_FOR_OTHER_UNIT">Chờ đơn vị khác cung cấp thông tin</MenuItem>
                            <MenuItem value="MISSING_INPUT_DOCUMENTS">Thiếu tài liệu đầu vào</MenuItem>
                            <MenuItem value="SCOPE_INCREASE">Phát sinh khối lượng công việc</MenuItem>
                            <MenuItem value="TECHNICAL_ISSUE">Sự cố kỹ thuật</MenuItem>
                            <MenuItem value="STAFF_OVERLOAD">Quá tải nhân sự</MenuItem>
                            <MenuItem value="OTHER">Lý do khác</MenuItem>
                        </TextField>
                        <TextField
                            label="Lý do gia hạn"
                            value={extensionDialog.reason}
                            onChange={(event) => setExtensionDialog((current) => ({
                                ...current,
                                reason: event.target.value,
                            }))}
                            multiline
                            minRows={3}
                            required
                        />
                        <TextField
                            label="Biện pháp khắc phục và kế hoạch hoàn thành"
                            value={extensionDialog.recoveryPlan}
                            onChange={(event) => setExtensionDialog((current) => ({
                                ...current, recoveryPlan: event.target.value,
                            }))}
                            multiline
                            minRows={2}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={() => setExtensionDialog({
                            open: false, task: null, dueDate: '', reason: '', reasonCategory: 'OTHER',
                            recoveryPlan: '', loading: false,
                        })}
                        disabled={extensionDialog.loading}
                    >
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleExtensionSubmit}
                        disabled={extensionDialog.loading || !extensionDialog.dueDate || !extensionDialog.reason.trim()}
                    >
                        Gửi đề xuất
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default TaskCalendar;

import { useState, useEffect, useCallback } from 'react';
import {
    Box, Typography, Card, CardContent, CircularProgress,
    Chip, Button, TextField, InputAdornment, FormControlLabel, Switch,
    FormControl, Select, MenuItem, InputLabel, Stack, Menu,
} from '@mui/material';
import {
    Add, Refresh, Search, FilterList,
} from '@mui/icons-material';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { useNavigate } from 'react-router-dom';
import { taskApi } from '../../api/taskApi';
import { departmentApi } from '../../api/departmentApi';
import TaskKanbanCard from '../../components/task/TaskKanbanCard';
import TaskFormDialog from '../../components/task/TaskFormDialog';
import TaskViewSwitcher from '../../components/task/TaskViewSwitcher';
import { loadTaskColors, saveTaskColor } from '../../utils/taskColors';
import useAuthStore from '../../store/authStore';
import {
    getAllowedNextStatusesForRole,
    findTaskByDraggableId,
    isTerminalTaskStatus,
    STATUS_CONFIG,
    TASK_STATUSES_BY_TYPE,
} from '../../components/ui/StatusChip';
import toast from 'react-hot-toast';

const TASK_TYPES = {
    NORMAL: 'Thường ngày',
    DOCUMENT_PROCESSING: 'Xử lý văn bản',
    SUPPORT: 'Hỗ trợ (Ticket)',
    MAINTENANCE: 'Bảo trì định kỳ',
    EMERGENCY: 'Sự cố khẩn cấp',
};

const PRIORITY_ORDER = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
const PRIORITIES = [
    { value: 'URGENT', label: 'Khẩn cấp' },
    { value: 'HIGH', label: 'Cao' },
    { value: 'MEDIUM', label: 'Trung bình' },
    { value: 'LOW', label: 'Thấp' },
];

const getColumns = (taskType) => (TASK_STATUSES_BY_TYPE[taskType] || []).map((id) => ({
    id,
    title: STATUS_CONFIG[id]?.label || id,
    color: STATUS_CONFIG[id]?.color || '#64748b',
    bg: STATUS_CONFIG[id]?.bg || '#f8fafc',
}));

const TaskKanban = () => {
    const navigate = useNavigate();
    const { hasRole, user } = useAuthStore();
    const [loading, setLoading] = useState(true);
    const [taskType, setTaskType] = useState('NORMAL');
    const [board, setBoard] = useState({});
    const [formDialog, setFormDialog] = useState({ open: false, task: null });
    const [keyword, setKeyword] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('');
    const [departments, setDepartments] = useState([]);
    const [hideTerminalColumns, setHideTerminalColumns] = useState(false);
    const [sortBy, setSortBy] = useState('default');
    const [filterAnchor, setFilterAnchor] = useState(null);
    const [taskColors, setTaskColors] = useState(loadTaskColors);
    const [pendingTaskIds, setPendingTaskIds] = useState(new Set());

    const canCreate = hasRole(['DIRECTOR', 'MANAGER']);
    const columns = getColumns(taskType).filter(
        (col) => !hideTerminalColumns || !isTerminalTaskStatus(col.id),
    );

    const fetchKanban = useCallback(async () => {
        setLoading(true);
        try {
            const res = await taskApi.getKanban(taskType);
            setBoard(res.data.data || {});
        } catch (error) {
            setBoard({});
            toast.error(error.response?.data?.message || 'Không thể tải bảng công việc');
        } finally {
            setLoading(false);
        }
    }, [taskType]);

    useEffect(() => {
        fetchKanban();
    }, [fetchKanban]);

    useEffect(() => {
        departmentApi.getAll({ active: true })
            .then((res) => setDepartments(res.data.data || []))
            .catch(() => setDepartments([]));
    }, []);

    const handleDragEnd = async (result) => {
        const { source, destination, draggableId } = result;
        if (!destination) return;
        if (source.droppableId === destination.droppableId) return;

        const destCol = destination.droppableId;
        const moved = findTaskByDraggableId(board, draggableId);
        if (!moved) return;
        if (pendingTaskIds.has(moved.id)) return;

        if (!getAllowedNextStatusesForRole(moved, user?.role).includes(destCol)) {
            toast.error('Không thể chuyển công việc sang trạng thái này theo workflow');
            return;
        }

        try {
            let reason;
            if (destCol === 'CANCELLED') {
                reason = window.prompt('Vui lòng nhập lý do hủy công việc');
                if (reason === null) return;
                if (!reason.trim()) {
                    toast.error('Vui lòng nhập lý do hủy công việc');
                    return;
                }
            }
            setPendingTaskIds((current) => new Set(current).add(moved.id));
            const response = await taskApi.updateStatus(moved.id, destCol, reason);
            const updatedTask = response.data.data;
            setBoard((current) => {
                const next = { ...current };
                Object.keys(next).forEach((status) => {
                    next[status] = (next[status] || []).filter((task) => task.id !== moved.id);
                });
                const destinationTasks = [...(next[destCol] || [])];
                const insertedIndex = Math.min(destination.index, destinationTasks.length);
                destinationTasks.splice(insertedIndex, 0, updatedTask);
                next[destCol] = destinationTasks;
                return next;
            });
            toast.success(`Đã chuyển sang "${STATUS_CONFIG[destCol]?.label || destCol}"`);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể cập nhật trạng thái công việc');
        } finally {
            setPendingTaskIds((current) => {
                const next = new Set(current);
                next.delete(moved.id);
                return next;
            });
        }
    };

    const filterTasks = (tasks) => {
        const query = keyword.trim().toLowerCase();
        const filtered = tasks.filter((task) => {
            const matchesSearch = !query
                || task.title?.toLowerCase().includes(query)
                || task.code?.toLowerCase().includes(query)
                || task.referenceCode?.toLowerCase().includes(query);
            return matchesSearch
                && (!priorityFilter || task.priority === priorityFilter)
                && (!departmentFilter || task.department === departmentFilter);
        });

        return filtered.sort((a, b) => {
            if (sortBy === 'dueDate') {
                if (!a.dueDate && !b.dueDate) return 0;
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                return new Date(a.dueDate) - new Date(b.dueDate);
            }
            if (sortBy === 'priority') {
                return (PRIORITY_ORDER[b.priority] || 0) - (PRIORITY_ORDER[a.priority] || 0);
            }
            if (sortBy === 'progress') {
                return (Number(b.progress) || 0) - (Number(a.progress) || 0);
            }
            return 0;
        });
    };

    const totalTasks = Object.values(board).reduce((total, tasks) => total + tasks.length, 0);

    const handleColorChange = (task, color) => {
        try {
            setTaskColors(saveTaskColor(task.id, color));
        } catch {
            toast.error('Không thể lưu màu công việc');
        }
    };

    if (loading) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    minHeight: '60vh',
                }}
            >
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box className="fade-in" sx={{ minWidth: 0, width: '100%' }}>
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 2,
                    flexWrap: 'wrap',
                    gap: 1,
                }}
            >
                <Box sx={{ minWidth: 0, flex: '1 1 220px' }}>
                    <Typography variant="h5" fontWeight={700} sx={{ color: '#0f172a', lineHeight: 1.25 }}>
                        Bảng Kanban
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        {TASK_TYPES[taskType]} · {totalTasks} công việc
                    </Typography>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap' }}>
                    <TaskViewSwitcher />
                    <Button
                        variant="outlined"
                        startIcon={<Refresh />}
                        onClick={fetchKanban}
                        disabled={loading}
                        sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                    >
                        Làm mới
                    </Button>
                    {canCreate && (
                        <Button
                            variant="contained"
                            startIcon={<Add />}
                            onClick={() => setFormDialog({ open: true, task: null })}
                            sx={{ whiteSpace: 'nowrap' }}
                        >
                            Tạo công việc
                        </Button>
                    )}
                </Stack>
            </Box>

            <Card sx={{ mb: 2, overflow: 'visible' }}>
                <CardContent sx={{ p: '12px !important' }}>
                    <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        sx={{
                            minWidth: 0,
                            flexWrap: 'wrap',
                            '& > *': { flexShrink: 0 },
                        }}
                    >
                        <TextField
                            placeholder="Tìm theo tên hoặc mã..."
                            value={keyword}
                            onChange={(e) => setKeyword(e.target.value)}
                            size="small"
                            sx={{ flex: '1 1 220px', minWidth: { xs: '100%', sm: 220 } }}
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
                        <FormControl size="small" sx={{ minWidth: 160, flex: '1 1 160px', bgcolor: 'white' }}>
                            <InputLabel id="kanban-task-type-label">Loại công việc</InputLabel>
                            <Select
                                labelId="kanban-task-type-label"
                                value={taskType}
                                label="Loại công việc"
                                onChange={(event) => setTaskType(event.target.value)}
                            >
                                {Object.entries(TASK_TYPES).map(([value, label]) => (
                                    <MenuItem key={value} value={value}>{label}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <FormControl size="small" sx={{ minWidth: 165, bgcolor: 'white' }}>
                            <InputLabel id="kanban-department-label">Bộ phận</InputLabel>
                            <Select
                                labelId="kanban-department-label"
                                value={departmentFilter}
                                label="Bộ phận"
                                onChange={(event) => setDepartmentFilter(event.target.value)}
                            >
                                <MenuItem value="">Tất cả bộ phận</MenuItem>
                                {departments.map((dept) => (
                                    <MenuItem key={dept.id} value={dept.name}>{dept.name}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                            <FormControlLabel
                                control={(
                                    <Switch
                                        size="small"
                                        checked={hideTerminalColumns}
                                        onChange={(event) => setHideTerminalColumns(event.target.checked)}
                                    />
                                )}
                                label={<Typography variant="caption" fontWeight={600}>Ẩn cột kết thúc</Typography>}
                                sx={{ mx: 0.5 }}
                            />
                            <Button
                                variant={priorityFilter ? 'contained' : 'outlined'}
                                startIcon={<FilterList />}
                                onClick={(event) => setFilterAnchor(event.currentTarget)}
                                sx={{ borderColor: '#e2e8f0', whiteSpace: 'nowrap' }}
                            >
                                {priorityFilter
                                    ? `Lọc: ${PRIORITIES.find((priority) => priority.value === priorityFilter)?.label}`
                                    : 'Lọc ưu tiên'}
                            </Button>
                            <Menu
                                anchorEl={filterAnchor}
                                open={Boolean(filterAnchor)}
                                onClose={() => setFilterAnchor(null)}
                            >
                                <MenuItem onClick={() => { setPriorityFilter(''); setFilterAnchor(null); }}>
                                    Tất cả mức ưu tiên
                                </MenuItem>
                                {PRIORITIES.map((priority) => (
                                    <MenuItem
                                        key={priority.value}
                                        selected={priorityFilter === priority.value}
                                        onClick={() => { setPriorityFilter(priority.value); setFilterAnchor(null); }}
                                    >
                                        {priority.label}
                                    </MenuItem>
                                ))}
                            </Menu>
                            <FormControl size="small" sx={{ minWidth: 155, bgcolor: 'white' }}>
                                <InputLabel id="kanban-sort-label">Sắp xếp</InputLabel>
                                <Select
                                    labelId="kanban-sort-label"
                                    value={sortBy}
                                    label="Sắp xếp"
                                    onChange={(event) => setSortBy(event.target.value)}
                                >
                                    <MenuItem value="default">Mặc định</MenuItem>
                                    <MenuItem value="dueDate">Hạn gần nhất</MenuItem>
                                    <MenuItem value="priority">Ưu tiên cao trước</MenuItem>
                                    <MenuItem value="progress">Tiến độ cao trước</MenuItem>
                                </Select>
                            </FormControl>
                        </Stack>
                    </Stack>
                </CardContent>
            </Card>

            <DragDropContext onDragEnd={handleDragEnd}>
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'row',
                        flexWrap: 'nowrap',
                        gap: 1.5,
                        width: '100%',
                        minWidth: 0,
                        overflowX: 'auto',
                        overflowY: 'hidden',
                        pb: 2,
                        alignItems: 'stretch',
                        overscrollBehaviorX: 'contain',
                    }}
                >
                    {columns.map((col) => {
                        const tasks = filterTasks(board[col.id] || []);

                        return (
                            <Box
                                key={col.id}
                                sx={{ flex: '0 0 285px', width: 285, minWidth: 285 }}
                            >
                                <Box
                                    sx={{
                                        bgcolor: '#f1f5f9',
                                        border: '1px solid #e8edf4',
                                        borderRadius: 2.5,
                                        p: 1.25,
                                        minHeight: 'calc(100vh - 330px)',
                                    }}
                                >
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            px: 0.5,
                                            py: 0.75,
                                            mb: 0.5,
                                        }}
                                    >
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <Box
                                                sx={{
                                                    width: 8,
                                                    height: 8,
                                                    borderRadius: '50%',
                                                    bgcolor: col.color,
                                                }}
                                            />
                                            <Typography
                                                variant="subtitle2"
                                                fontWeight={700}
                                                sx={{ color: '#0f172a' }}
                                            >
                                                {col.title}
                                            </Typography>
                                            <Chip
                                                label={(board[col.id] || []).length}
                                                size="small"
                                                sx={{
                                                    height: 21,
                                                    fontSize: '0.7rem',
                                                    bgcolor: 'white',
                                                    fontWeight: 600,
                                                    color: '#475569',
                                                    border: '1px solid #e2e8f0',
                                                }}
                                            />
                                        </Box>
                                    </Box>

                                    <Droppable droppableId={col.id}>
                                        {(provided, snapshot) => (
                                            <Box
                                                ref={provided.innerRef}
                                                {...provided.droppableProps}
                                                sx={{
                                                    minHeight: 120,
                                                    bgcolor: snapshot.isDraggingOver
                                                        ? 'rgba(37,99,235,0.05)'
                                                        : 'transparent',
                                                    borderRadius: 2,
                                                    transition: 'background-color 0.2s',
                                                    p: 0.25,
                                                }}
                                            >
                                                {tasks.map((task, index) => (
                                                    <Draggable
                                                        key={task.id}
                                                        draggableId={String(task.id)}
                                                        index={index}
                                                        isDragDisabled={
                                                            pendingTaskIds.has(task.id)
                                                            || !getAllowedNextStatusesForRole(task, user?.role).length
                                                        }
                                                    >
                                                        {(provided, snapshot) => (
                                                            <Box
                                                                ref={provided.innerRef}
                                                                {...provided.draggableProps}
                                                                {...provided.dragHandleProps}
                                                                sx={{
                                                                    mb: 1.25,
                                                                    transform: snapshot.isDragging
                                                                        ? 'rotate(2deg)'
                                                                        : 'none',
                                                                    ...provided.draggableProps
                                                                        .style,
                                                                }}
                                                            >
                                                                <TaskKanbanCard
                                                                    task={task}
                                                                    color={taskColors[task.id]}
                                                                    onColorChange={handleColorChange}
                                                                    onClick={() =>
                                                                        navigate(
                                                                            `/tasks/${task.id}`
                                                                        )
                                                                    }
                                                                />
                                                            </Box>
                                                        )}
                                                    </Draggable>
                                                ))}
                                                {provided.placeholder}

                                                {tasks.length === 0 && (
                                                    <Box
                                                        sx={{
                                                            py: 3,
                                                            textAlign: 'center',
                                                            color: '#94a3b8',
                                                            fontSize: '0.8125rem',
                                                        }}
                                                    >
                                                        Không có công việc
                                                    </Box>
                                                )}
                                            </Box>
                                        )}
                                    </Droppable>
                                </Box>
                            </Box>
                        );
                    })}
                </Box>
            </DragDropContext>

            {/* Dialog */}
            <TaskFormDialog
                open={formDialog.open}
                task={formDialog.task}
                defaultTaskType={taskType}
                onClose={() => setFormDialog({ open: false, task: null })}
                onSuccess={fetchKanban}
            />
        </Box>
    );
};

export default TaskKanban;
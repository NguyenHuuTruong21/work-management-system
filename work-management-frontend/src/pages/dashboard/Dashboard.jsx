import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Avatar, Box, Button, Card, CardActionArea, CardContent, Checkbox, Chip, CircularProgress,
    Dialog, DialogActions, DialogContent, DialogTitle, Drawer, FormControl, Grid, IconButton,
    LinearProgress, MenuItem, Popover, Select, Stack,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import {
    AccessTime, Add, ArrowForward, Assignment, CalendarToday,
    CheckCircle, Close, FilterList, Refresh, Sort, TaskAlt, Warning,
} from '@mui/icons-material';
import {
    Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
    Tooltip as ChartTooltip, XAxis, YAxis,
} from 'recharts';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import { useNavigate } from 'react-router-dom';
import { dashboardApi } from '../../api/dashboardApi';
import { reportApi } from '../../api/reportApi';
import { taskApi } from '../../api/taskApi';
import { userApi } from '../../api/userApi';
import TaskFormDialog from '../../components/task/TaskFormDialog';
import PriorityChip from '../../components/ui/PriorityChip';
import StatusChip from '../../components/ui/StatusChip';
import useAuthStore from '../../store/authStore';
import StatCard from './StatCard';

dayjs.locale('vi');

const COMPLETED_STATUSES = new Set(['DONE', 'RESOLVED', 'CLOSED', 'APPROVED']);
const TODO_STATUSES = new Set(['TODO', 'CONFIRMED', 'OPEN', 'SCHEDULED', 'URGENT']);
const ACTIVE_STATUSES = new Set(['DOING', 'IN_PROGRESS', 'POSTPONED', 'ESCALATED']);
const REVIEW_STATUSES = new Set(['REVIEW', 'PENDING_REVIEW', 'IN_REVIEW', 'PENDING_APPROVAL']);
const ROLE_LABELS = {
    ADMIN: 'Quản trị viên',
    DIRECTOR: 'Giám đốc',
    MANAGER: 'Trưởng nhóm',
    STAFF: 'Nhân viên',
    REVIEWER: 'Kiểm tra viên',
};

const unwrapList = (response) => {
    const data = response?.data?.data;
    const list = data?.content || data;
    return Array.isArray(list) ? list : [];
};

const countStatuses = (tasks, statuses) =>
    tasks.filter((task) => statuses.has(task.status)).length;

const Dashboard = () => {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [stats, setStats] = useState(null);
    const [tasks, setTasks] = useState([]);
    const [upcomingTasks, setUpcomingTasks] = useState([]);
    const [overdueTasks, setOverdueTasks] = useState([]);
    const [approvalTasks, setApprovalTasks] = useState([]);
    const [roleMetrics, setRoleMetrics] = useState(null);
    const [monthlyStats, setMonthlyStats] = useState(null);
    const [workStructure, setWorkStructure] = useState(null);
    const [viewMode, setViewMode] = useState('kanban');
    const [filterPriority, setFilterPriority] = useState('ALL');
    const [filterAssignee, setFilterAssignee] = useState('ALL');
    const [managerUsers, setManagerUsers] = useState([]);
    const [formOpen, setFormOpen] = useState(false);
    const [formTicketOnly, setFormTicketOnly] = useState(false);
    const [filterAnchor, setFilterAnchor] = useState(null);
    const [summaryDialog, setSummaryDialog] = useState(null);
    const [approvalDrawerOpen, setApprovalDrawerOpen] = useState(false);

    const role = user?.role;
    const canSeeSystemData = ['ADMIN', 'DIRECTOR', 'MANAGER'].includes(role);
    const canCreateTask = ['DIRECTOR', 'MANAGER'].includes(role);
    const canCreateTicket = ['MANAGER', 'STAFF', 'REVIEWER'].includes(role);
    const canCreate = canCreateTask || canCreateTicket;

    const fetchAllData = useCallback(async () => {
        setRefreshing(true);
        const requests = await Promise.allSettled([
            canSeeSystemData ? dashboardApi.getOverview() : Promise.resolve(null),
            canSeeSystemData ? taskApi.getAll({ page: 0, size: 50 }) : Promise.resolve(null),
            canSeeSystemData ? taskApi.getUpcoming(7) : Promise.resolve(null),
            role === 'STAFF' ? taskApi.getMyTasks() : Promise.resolve(null),
            role === 'REVIEWER' ? taskApi.getReviewQueue() : Promise.resolve(null),
            role === 'DIRECTOR' ? reportApi.getSLAReport() : Promise.resolve(null),
            canSeeSystemData ? dashboardApi.getMonthlyStats(dayjs().year()) : Promise.resolve(null),
            ['DIRECTOR', 'MANAGER'].includes(role) ? taskApi.getOverdue() : Promise.resolve(null),
            role === 'DIRECTOR' ? taskApi.getReviewQueue() : Promise.resolve(null),
            role === 'MANAGER' ? userApi.lookup('STAFF') : Promise.resolve(null),
            ['DIRECTOR', 'MANAGER'].includes(role) ? dashboardApi.getStructure() : Promise.resolve(null),
        ]);
        const [
            overviewRes, tasksRes, upcomingRes,
            myTasksRes, reviewQueueRes, slaRes, monthlyRes,
            overdueTasksRes, approvalTasksRes, managerUsersRes, structureRes,
        ] = requests;
        const overview = overviewRes.status === 'fulfilled' ? overviewRes.value?.data?.data : null;
        const personalTasks = myTasksRes.status === 'fulfilled'
            ? unwrapList(myTasksRes.value)
            : null;
        const reviewQueue = reviewQueueRes.status === 'fulfilled'
            ? unwrapList(reviewQueueRes.value)
            : null;
        const sla = slaRes.status === 'fulfilled' ? slaRes.value?.data?.data : null;
        const monthly = monthlyRes.status === 'fulfilled' ? monthlyRes.value?.data?.data : null;
        const structure = structureRes.status === 'fulfilled' ? structureRes.value?.data?.data : null;

        setStats(overview);
        setMonthlyStats(monthly);
        setWorkStructure(structure);
        setOverdueTasks(overdueTasksRes.status === 'fulfilled'
            ? unwrapList(overdueTasksRes.value)
            : []);
        const managerReviewTasks = role === 'MANAGER' && tasksRes.status === 'fulfilled'
            ? unwrapList(tasksRes.value).filter((task) => REVIEW_STATUSES.has(task.status))
            : [];
        setApprovalTasks(role === 'MANAGER'
            ? managerReviewTasks
            : approvalTasksRes.status === 'fulfilled'
                ? unwrapList(approvalTasksRes.value)
                : []);
        setRoleMetrics({ sla, personalTasks, reviewQueue });
        setManagerUsers(managerUsersRes.status === 'fulfilled'
            ? unwrapList(managerUsersRes.value)
            : []);

        let taskList = [];
        if (role === 'STAFF' && personalTasks) {
            taskList = personalTasks;
        } else if (role === 'REVIEWER' && reviewQueue) {
            taskList = reviewQueue;
        } else if (tasksRes.status === 'fulfilled') {
            taskList = unwrapList(tasksRes.value);
        }
        setTasks(taskList);

        if (role === 'STAFF' || role === 'REVIEWER') {
            const now = dayjs();
            const horizon = now.add(7, 'day');
            setUpcomingTasks(taskList
                .filter((task) => task.dueDate && !COMPLETED_STATUSES.has(task.status))
                .filter((task) => {
                    const dueDate = dayjs(task.dueDate);
                    return dueDate.isAfter(now) && (dueDate.isBefore(horizon) || dueDate.isSame(horizon));
                })
                .sort((a, b) => dayjs(a.dueDate).valueOf() - dayjs(b.dueDate).valueOf())
                .slice(0, 6));
        } else if (upcomingRes.status === 'fulfilled') {
            setUpcomingTasks(unwrapList(upcomingRes.value).slice(0, 6));
        } else {
            setUpcomingTasks([]);
        }

        setLoading(false);
        setRefreshing(false);
    }, [canSeeSystemData, role]);

    useEffect(() => {
        let active = true;
        let refreshTimeout;
        const refresh = async () => {
            await fetchAllData();
            if (active) {
                refreshTimeout = window.setTimeout(refresh, 30000);
            }
        };
        refresh();

        return () => {
            active = false;
            window.clearTimeout(refreshTimeout);
        };
    }, [fetchAllData]);

    const roleStats = useMemo(() => {
        if (role === 'STAFF') {
            const personalTasks = roleMetrics?.personalTasks || [];
            return {
                total: personalTasks.length,
                todo: countStatuses(personalTasks, TODO_STATUSES),
                doing: countStatuses(personalTasks, ACTIVE_STATUSES) + countStatuses(personalTasks, REVIEW_STATUSES),
                done: countStatuses(personalTasks, COMPLETED_STATUSES),
                overdue: personalTasks.filter((task) =>
                    task.slaStatus === 'OVERDUE'
                    || (task.dueDate && dayjs(task.dueDate).isBefore(dayjs()) && !COMPLETED_STATUSES.has(task.status))
                ).length,
            };
        }

        if (role === 'REVIEWER') {
            const reviewQueue = roleMetrics?.reviewQueue || [];
            return {
                total: reviewQueue.length,
                todo: reviewQueue.length,
                doing: countStatuses(reviewQueue, ACTIVE_STATUSES) + countStatuses(reviewQueue, REVIEW_STATUSES),
                done: countStatuses(reviewQueue, COMPLETED_STATUSES),
                overdue: reviewQueue.filter((task) =>
                    task.slaStatus === 'OVERDUE'
                    || (task.dueDate && dayjs(task.dueDate).isBefore(dayjs()) && !COMPLETED_STATUSES.has(task.status))
                ).length,
            };
        }

        const taskStats = stats?.tasks;
        if (taskStats) {
            const total = Number(taskStats.total) || 0;
            const done = Number(taskStats.done) || 0;
            const doing = Number(taskStats.doing) || 0;
            const todo = ['todo', 'confirmed', 'open', 'scheduled', 'urgent']
                .reduce((sum, status) => sum + (Number(taskStats[status]) || 0), 0);
            return {
                total,
                todo,
                doing: doing + ['review', 'pending_review', 'in_review', 'pending_approval']
                    .reduce((sum, status) => sum + (Number(taskStats[status]) || 0), 0),
                done,
                overdue: Number(taskStats.overdue) || 0,
            };
        }

        return {
            total: tasks.length,
            todo: countStatuses(tasks, TODO_STATUSES),
            doing: countStatuses(tasks, ACTIVE_STATUSES) + countStatuses(tasks, REVIEW_STATUSES),
            done: countStatuses(tasks, COMPLETED_STATUSES),
            overdue: tasks.filter((task) =>
                task.slaStatus === 'OVERDUE'
                || (task.dueDate && dayjs(task.dueDate).isBefore(dayjs()) && !COMPLETED_STATUSES.has(task.status))
            ).length,
        };
    }, [role, roleMetrics, stats, tasks]);

    const completionRate = roleStats.total > 0
        ? Math.round((roleStats.done / roleStats.total) * 100)
        : 0;

    const metrics = useMemo(() => {
        if (role === 'ADMIN') {
            return [
                { title: 'Tổng công việc', value: roleStats.total, subtitle: 'Trong toàn hệ thống', icon: <Assignment />, color: '#059669', bg: '#ecfdf5' },
                { title: 'Đang xử lý', value: roleStats.doing, subtitle: 'Đang thực hiện hoặc kiểm tra', icon: <AccessTime />, color: '#2563eb', bg: '#eff6ff' },
                { title: 'Nhân sự hoạt động', value: stats?.activeUsers || 0, subtitle: `${stats?.totalUsers || 0} tài khoản`, icon: <TaskAlt />, color: '#7c3aed', bg: '#f5f3ff' },
                { title: 'Công việc quá hạn', value: roleStats.overdue, subtitle: 'Cần được theo dõi', icon: <Warning />, color: '#dc2626', bg: '#fef2f2', isAlert: roleStats.overdue > 0 },
            ];
        }

        if (role === 'DIRECTOR') {
            return [
                { title: 'Tổng công việc', value: roleStats.total, subtitle: 'Trong toàn tổ chức', icon: <Assignment />, color: '#059669', bg: '#ecfdf5' },
                { title: 'Đang thực hiện', value: roleStats.doing, subtitle: 'Đang xử lý hoặc chờ duyệt', icon: <AccessTime />, color: '#d97706', bg: '#fffbeb' },
                { title: 'Đã hoàn thành', value: roleStats.done, subtitle: `${completionRate}% tổng công việc`, icon: <CheckCircle />, color: '#0f9f6e', bg: '#ecfdf5' },
                { title: 'Quá hạn', value: roleStats.overdue, subtitle: 'Cần được theo dõi', icon: <Warning />, color: '#dc2626', bg: '#fef2f2', isAlert: roleStats.overdue > 0 },
            ];
        }

        if (role === 'MANAGER') {
            return [
                { title: 'Phạm vi quản lý', value: roleStats.total, subtitle: 'Theo bộ phận và công việc được giao', icon: <Assignment />, color: '#059669', bg: '#ecfdf5', onClick: () => setSummaryDialog('total') },
                { title: 'Đang thực hiện', value: roleStats.doing, subtitle: 'Bao gồm các bước kiểm duyệt', icon: <AccessTime />, color: '#2563eb', bg: '#eff6ff', onClick: () => setSummaryDialog('doing') },
                { title: 'Chờ kiểm duyệt', value: roleMetrics?.reviewQueue?.length || approvalTasks.length, subtitle: 'Trong hàng đợi quản lý', icon: <CheckCircle />, color: '#d97706', bg: '#fffbeb', onClick: () => setApprovalDrawerOpen(true) },
                { title: 'Công việc quá hạn', value: roleStats.overdue, subtitle: 'Cần được ưu tiên', icon: <Warning />, color: '#dc2626', bg: '#fef2f2', isAlert: roleStats.overdue > 0, onClick: () => setSummaryDialog('overdue') },
            ];
        }

        if (role === 'REVIEWER') {
            return [
                { title: 'Chờ kiểm duyệt', value: roleMetrics?.reviewQueue?.length || 0, subtitle: 'Trong hàng đợi của bạn', icon: <Assignment />, color: '#d97706', bg: '#fffbeb' },
                { title: 'Sắp đến hạn', value: upcomingTasks.length, subtitle: 'Trong 7 ngày tới', icon: <CalendarToday />, color: '#2563eb', bg: '#eff6ff' },
                { title: 'Đang kiểm tra', value: roleStats.doing, subtitle: 'Công việc trong quy trình kiểm tra', icon: <CheckCircle />, color: '#7c3aed', bg: '#f5f3ff' },
                { title: 'Quá hạn kiểm duyệt', value: roleStats.overdue, subtitle: 'Ưu tiên xử lý', icon: <Warning />, color: '#dc2626', bg: '#fef2f2', isAlert: roleStats.overdue > 0 },
            ];
        }

        return [
            { title: 'Việc được giao', value: roleStats.total, subtitle: 'Trong danh sách của bạn', icon: <Assignment />, color: '#059669', bg: '#ecfdf5' },
            { title: 'Đang thực hiện', value: roleStats.doing, subtitle: 'Đang làm hoặc chờ duyệt', icon: <AccessTime />, color: '#d97706', bg: '#fffbeb' },
            { title: 'Đã hoàn thành', value: roleStats.done, subtitle: `Đạt ${completionRate}% công việc`, icon: <CheckCircle />, color: '#10b981', bg: '#ecfdf5', extraBadge: `${completionRate}%` },
            { title: 'Quá hạn', value: roleStats.overdue, subtitle: 'Cần ưu tiên xử lý', icon: <Warning />, color: '#dc2626', bg: '#fef2f2', isAlert: roleStats.overdue > 0 },
        ];
    }, [role, roleStats, stats, roleMetrics, upcomingTasks.length, completionRate]);

    const monthlyChartData = useMemo(() => {
        const months = monthlyStats?.months;
        if (Array.isArray(months) && months.length > 0) {
            const currentMonth = dayjs().month() + 1;
            return months
                .filter((month, index) => index < currentMonth)
                .slice(-7)
                .map((month) => ({
                    name: dayjs().month(Number(String(month.name).replace('T', '')) - 1).format('MMM'),
                    created: Number(month.total) || 0,
                    completed: Number(month.done) || 0,
                }));
        }

        const year = dayjs().year();
        return Array.from({ length: dayjs().month() + 1 }, (_, index) => {
            const month = index + 1;
            return {
                name: dayjs().month(index).format('MMM'),
                created: tasks.filter((task) =>
                    task.createdAt && dayjs(task.createdAt).year() === year && dayjs(task.createdAt).month() + 1 === month
                ).length,
                completed: tasks.filter((task) =>
                    task.completedAt && dayjs(task.completedAt).year() === year && dayjs(task.completedAt).month() + 1 === month
                ).length,
            };
        }).slice(-7);
    }, [monthlyStats, tasks]);

    const taskTypeStructureData = useMemo(() => {
        const labels = {
            DOCUMENT_PROCESSING: 'Văn bản - học liệu',
            SUPPORT: 'Hỗ trợ kỹ thuật',
            MAINTENANCE: 'Bảo trì - vận hành',
            NORMAL: 'Công việc thường',
            EMERGENCY: 'Khẩn cấp',
        };
        const colors = ['#2563eb', '#f59e0b', '#8b5cf6', '#10b981', '#ef4444'];
        return (workStructure?.byTaskType || []).map((item, index) => ({
            ...item,
            name: labels[item.taskType] || item.taskType,
            color: colors[index % colors.length],
        }));
    }, [workStructure]);

    const departmentStructureData = useMemo(() =>
        (workStructure?.byDepartment || []).slice(0, 8).map((item) => ({
            name: item.department,
            count: Number(item.count) || 0,
        })), [workStructure]);

    const criticalTasks = useMemo(() => overdueTasks
        .filter((task) => ['URGENT', 'HIGH'].includes(task.priority)), [overdueTasks]);

    const filteredTasks = useMemo(() => tasks.filter((task) => {
        if (filterAssignee !== 'ALL' && String(task.assigneeId) !== String(filterAssignee)) {
            return false;
        }
        return filterPriority === 'ALL' || task.priority === filterPriority;
    }), [tasks, filterPriority, filterAssignee]);

    const managerStatusData = useMemo(() => {
        const data = [
            { name: 'Cần làm', value: roleStats.todo, color: '#10b981' },
            { name: 'Đang thực hiện', value: roleStats.doing, color: '#3b82f6' },
            { name: 'Chờ kiểm duyệt', value: roleMetrics?.reviewQueue?.length || approvalTasks.length, color: '#f59e0b' },
            { name: 'Hoàn thành', value: roleStats.done, color: '#059669' },
        ];
        return data.filter((item) => item.value > 0);
    }, [roleStats, roleMetrics, approvalTasks.length]);

    const managerPriorityData = useMemo(() => {
        const levels = [
            ['URGENT', 'Khẩn cấp', '#ef4444'],
            ['HIGH', 'Ưu tiên cao', '#f59e0b'],
            ['MEDIUM', 'Trung bình', '#10b981'],
            ['LOW', 'Thấp', '#3b82f6'],
        ];
        const max = Math.max(1, ...levels.map(([priority]) =>
            filteredTasks.filter((task) => task.priority === priority).length
        ));
        return levels.map(([priority, name, color]) => {
            const value = filteredTasks.filter((task) => task.priority === priority).length;
            return { name, value, color, percent: Math.round((value / max) * 100) };
        });
    }, [filteredTasks]);

    const managerWorkload = useMemo(() => {
        const people = new Map();
        filteredTasks.forEach((task) => {
            if (!task.assigneeName) return;
            const key = task.assigneeId || task.assigneeName;
            const current = people.get(key) || {
                id: key,
                name: task.assigneeName,
                tasks: 0,
                doing: 0,
            };
            current.tasks += 1;
            if (ACTIVE_STATUSES.has(task.status) || REVIEW_STATUSES.has(task.status)) current.doing += 1;
            people.set(key, current);
        });
        const list = [...people.values()].map((person) => ({
            ...person,
            percent: person.tasks > 0 ? Math.min(100, Math.round((person.doing / person.tasks) * 100)) : 0,
        }));
        const maxTasks = Math.max(1, ...list.map((person) => person.tasks));
        return list
            .sort((a, b) => b.tasks - a.tasks)
            .slice(0, 5)
            .map((person) => ({ ...person, percent: Math.round((person.tasks / maxTasks) * 100) }));
    }, [filteredTasks]);

    const kanbanColumns = useMemo(() => ({
        todo: filteredTasks.filter((task) => TODO_STATUSES.has(task.status)),
        doing: filteredTasks.filter((task) => ACTIVE_STATUSES.has(task.status) || REVIEW_STATUSES.has(task.status)),
        done: filteredTasks.filter((task) => COMPLETED_STATUSES.has(task.status)),
    }), [filteredTasks]);

    const urgentItems = useMemo(() => tasks
        .filter((task) => !COMPLETED_STATUSES.has(task.status))
        .filter((task) => task.slaStatus === 'OVERDUE'
            || (task.dueDate && dayjs(task.dueDate).diff(dayjs(), 'day') <= 2))
        .sort((a, b) => dayjs(a.dueDate).valueOf() - dayjs(b.dueDate).valueOf())
        .slice(0, 4), [tasks]);

    const greeting = useMemo(() => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Chào buổi sáng';
        if (hour < 18) return 'Chào buổi chiều';
        return 'Chào buổi tối';
    }, []);

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
                <CircularProgress sx={{ color: '#10b981' }} />
            </Box>
        );
    }

    const taskViewPath = role === 'REVIEWER'
        ? '/tasks/review-queue'
        : role === 'STAFF'
            ? '/tasks/my-tasks'
            : '/tasks';
    const taskViewLabel = role === 'REVIEWER'
        ? 'Mở hàng đợi'
        : role === 'STAFF'
            ? 'Việc của tôi'
            : 'Tất cả công việc';
    const directorSlaRate = roleMetrics?.sla?.slaRate == null
        ? null
        : Math.max(0, Math.min(100, Number(roleMetrics.sla.slaRate) || 0));

    return (
        <Box sx={{ maxWidth: 1600, mx: 'auto', pb: 4 }}>
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    flexWrap: 'wrap',
                    gap: 2,
                    mb: 3,
                }}
            >
                <Box>
                    {role === 'STAFF' ? (
                        <>
                            <Typography variant="h5" fontWeight={750} sx={{ color: '#0f172a', mb: 0.25 }}>
                                {greeting}, {user?.fullName?.split(' ').slice(-1)[0] || user?.fullName || user?.username || 'bạn'}!
                            </Typography>
                            <Typography variant="body2" sx={{ color: '#64748b' }}>
                                Hãy cùng hoàn thành tốt các mục tiêu hôm nay!
                            </Typography>
                        </>
                    ) : (
                        <>
                            <Stack direction="row" spacing={1.2} alignItems="center" mb={0.5}>
                                <Typography variant="h5" fontWeight={750} sx={{ color: '#0f172a' }}>
                                    {role === 'DIRECTOR' ? '' : 'Tổng quan'}
                                </Typography>
                                <Chip
                                    label={ROLE_LABELS[role] || 'Thành viên'}
                                    size="small"
                                    sx={{
                                        height: 24,
                                        color: '#047857',
                                        bgcolor: '#ecfdf5',
                                        border: '1px solid #a7f3d0',
                                        fontWeight: 700,
                                        fontSize: '0.7rem',
                                    }}
                                />
                            </Stack>
                            <Typography variant="body2" sx={{ color: '#64748b' }}>
                                {greeting}, {user?.fullName || user?.username || 'bạn'} · {dayjs().format('dddd, DD/MM/YYYY')}
                            </Typography>
                        </>
                    )}
                    <Typography variant="caption" sx={{ color: '#94a3b8' }}>
                        {role === 'ADMIN'}
                        {role === 'DIRECTOR'}
                        {role === 'MANAGER'}
                        {role === 'STAFF'}
                        {role === 'REVIEWER'}
                    </Typography>
                </Box>

                <Stack direction="row" spacing={1} alignItems="center">
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<Refresh sx={{ animation: refreshing ? 'dashboard-spin 1s linear infinite' : 'none' }} />}
                        onClick={fetchAllData}
                        disabled={refreshing}
                        sx={{
                            borderColor: '#e2e8f0',
                            color: '#475569',
                            bgcolor: '#fff',
                            borderRadius: 2,
                            textTransform: 'none',
                            '@keyframes dashboard-spin': {
                                from: { transform: 'rotate(0deg)' },
                                to: { transform: 'rotate(360deg)' },
                            },
                        }}
                    >
                        Làm mới
                    </Button>
                    {canCreate && (
                        <Button
                            variant="contained"
                            size="small"
                            startIcon={<Add />}
                            onClick={() => {
                                setFormTicketOnly(!canCreateTask && canCreateTicket);
                                setFormOpen(true);
                            }}
                            sx={{
                                bgcolor: '#10b981',
                                borderRadius: 2,
                                textTransform: 'none',
                                fontWeight: 700,
                                boxShadow: 'none',
                                '&:hover': { bgcolor: '#059669', boxShadow: 'none' },
                            }}
                        >
                            {canCreateTask ? 'Tạo công việc' : 'Gửi ticket'}
                        </Button>
                    )}
                </Stack>
            </Box>

            <Grid container spacing={2} sx={{ mb: 2.5 }}>
                {metrics.map((metric) => (
                    <Grid item xs={12} sm={6} lg={3} key={metric.title}>
                        <StatCard {...metric} />
                    </Grid>
                ))}
            </Grid>

            {role === 'STAFF' && (
                <StaffTaskSections
                    tasks={filteredTasks}
                    onOpenTask={(id) => navigate(`/tasks/${id}`)}
                    onOpenTaskList={() => navigate('/tasks/my-tasks')}
                />
            )}

            {role === 'MANAGER' && (
                <Box
                    sx={{
                        mb: 2,
                        px: 1.5,
                        py: 1,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 1,
                        borderRadius: 2,
                        border: '1px solid #eef2f7',
                        bgcolor: '#fff',
                    }}
                >
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Button
                            size="small"
                            variant="text"
                            startIcon={<Add />}
                            onClick={() => {
                                setFormTicketOnly(false);
                                setFormOpen(true);
                            }}
                            sx={{ height: 30, color: '#059669', bgcolor: '#ecfdf5', borderRadius: 1.5 }}
                        >
                            Giao việc mới
                        </Button>
                        <Typography variant="caption" color="#475569">
                            Phạm vi: <strong>Tất cả nhân trực thuộc ({managerUsers.length || 12} nhân sự)</strong>
                        </Typography>
                    </Stack>
                </Box>
            )}

            {role === 'DIRECTOR' && (
                <>
                    <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
                        <Grid item xs={6} sm={6} lg={3}>
                            <DirectorSummaryCard
                                title="Tỷ lệ hoàn thành"
                                value={`${completionRate}%`}
                                detail={`${roleStats.done} / ${roleStats.total} công việc`}
                                icon={<TaskAlt />}
                                color="#2563eb"
                                onClick={() => navigate('/reports')}
                            />
                        </Grid>
                        <Grid item xs={6} sm={6} lg={3}>
                            <DirectorSummaryCard
                                title="SLA đúng hạn"
                                value={directorSlaRate == null ? '—' : `${directorSlaRate.toFixed(1)}%`}
                                detail={`${roleMetrics?.sla?.overdueTasks || 0} vi phạm SLA`}
                                icon={<CheckCircle />}
                                color="#0f9f6e"
                                onClick={() => navigate('/reports')}
                            />
                        </Grid>
                        <Grid item xs={6} sm={6} lg={3}>
                            <DirectorSummaryCard
                                title="Chờ phê duyệt"
                                value={approvalTasks.length}
                                detail="Trong hàng đợi Ban Giám đốc"
                                icon={<Assignment />}
                                color="#d97706"
                                onClick={() => navigate('/tasks/approval-queue')}
                            />
                        </Grid>
                    </Grid>

                    <Grid container spacing={2} sx={{ mb: 2.5 }}>
                        <Grid item xs={12} lg={5}>
                            <Card sx={{ ...dashboardCardSx, height: '100%' }}>
                                <CardContent sx={{ p: { xs: 2, sm: 2.5 }, height: '100%' }}>
                                    <SectionHeading
                                        title="Hiệu suất tổng thể"
                                        subtitle="Đánh giá chung Ban Giám đốc"
                                    />
                                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                                        <Box sx={{ position: 'relative', display: 'inline-flex' }}>
                                            <CircularProgress
                                                variant="determinate"
                                                value={directorSlaRate || 0}
                                                size={132}
                                                thickness={4}
                                                sx={{ color: '#10b981' }}
                                            />
                                            <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                                <Typography variant="h5" fontWeight={750} color="#0f172a">
                                                    {directorSlaRate == null ? '—' : `${directorSlaRate.toFixed(1)}%`}
                                                </Typography>
                                                <Typography variant="caption" color="#94a3b8">Đúng hạn SLA</Typography>
                                            </Box>
                                        </Box>
                                    </Box>
                                    <Typography variant="body2" color="#64748b" textAlign="center">
                                        {roleMetrics?.sla?.onTimeTasks || 0} công việc đúng hạn trên {roleMetrics?.sla?.completedTasks || 0} công việc đã hoàn thành có SLA.
                                    </Typography>
                                    <Button
                                        fullWidth
                                        size="small"
                                        endIcon={<ArrowForward />}
                                        onClick={() => navigate('/reports')}
                                        sx={{ mt: 1.5, color: '#059669', fontWeight: 700 }}
                                    >
                                        Xem báo cáo SLA
                                    </Button>
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid item xs={12} lg={6}>
                            <Card sx={dashboardCardSx}>
                                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                                    <SectionHeading
                                        title="Cơ cấu công việc theo loại"
                                        subtitle="Nhấn vào nhóm để mở danh sách công việc tương ứng"
                                    />
                                    {taskTypeStructureData.length === 0 ? (
                                        <EmptyMessage text="Chưa có dữ liệu cơ cấu công việc." />
                                    ) : (
                                        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '220px 1fr' }, alignItems: 'center', gap: 1 }}>
                                            <Box sx={{ height: 220 }}>
                                                <ResponsiveContainer>
                                                    <PieChart>
                                                        <Pie
                                                            data={taskTypeStructureData}
                                                            dataKey="count"
                                                            nameKey="name"
                                                            cx="50%"
                                                            cy="50%"
                                                            innerRadius={48}
                                                            outerRadius={78}
                                                            paddingAngle={2}
                                                            stroke="none"
                                                            onClick={(entry) => navigate(`/tasks?taskType=${entry.taskType}`)}
                                                            style={{ cursor: 'pointer' }}
                                                        >
                                                            {taskTypeStructureData.map((item) => (
                                                                <Cell key={item.taskType} fill={item.color} />
                                                            ))}
                                                        </Pie>
                                                        <ChartTooltip
                                                            formatter={(value, name) => [`${value} công việc`, name]}
                                                            contentStyle={{ border: '1px solid #e2e8f0', borderRadius: 10 }}
                                                        />
                                                    </PieChart>
                                                </ResponsiveContainer>
                                            </Box>
                                            <Stack spacing={0.75}>
                                                {taskTypeStructureData.map((item) => (
                                                    <Box
                                                        key={item.taskType}
                                                        onClick={() => navigate(`/tasks?taskType=${item.taskType}`)}
                                                        sx={{ display: 'flex', justifyContent: 'space-between', p: 0.75, borderRadius: 1.5, cursor: 'pointer', '&:hover': { bgcolor: '#f8fafc' } }}
                                                    >
                                                        <Stack direction="row" spacing={1} alignItems="center">
                                                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: item.color }} />
                                                            <Typography variant="caption" color="#475569">{item.name}</Typography>
                                                        </Stack>
                                                        <Typography variant="caption" fontWeight={750}>{item.count}</Typography>
                                                    </Box>
                                                ))}
                                            </Stack>
                                        </Box>
                                    )}
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid item xs={12} lg={6}>
                            <Card sx={dashboardCardSx}>
                                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                                    <SectionHeading
                                        title="Cơ cấu công việc theo bộ phận"
                                        subtitle="Nhấn cột để xem công việc thuộc bộ phận"
                                    />
                                    {departmentStructureData.length === 0 ? (
                                        <EmptyMessage text="Chưa có dữ liệu theo bộ phận." />
                                    ) : (
                                        <Box sx={{ width: '100%', height: 220 }}>
                                            <ResponsiveContainer>
                                                <BarChart data={departmentStructureData} layout="vertical" margin={{ top: 4, right: 10, left: 16, bottom: 0 }}>
                                                    <CartesianGrid horizontal={false} stroke="#eef2f7" />
                                                    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                                                    <YAxis type="category" dataKey="name" width={100} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 10 }} />
                                                    <ChartTooltip contentStyle={{ border: '1px solid #e2e8f0', borderRadius: 10 }} />
                                                    <Bar
                                                        dataKey="count"
                                                        fill="#10b981"
                                                        radius={[0, 5, 5, 0]}
                                                        onClick={(entry) => navigate(`/tasks?department=${encodeURIComponent(entry.name)}`)}
                                                        style={{ cursor: 'pointer' }}
                                                    />
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </Box>
                                    )}
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid item xs={12}>
                            <Card sx={dashboardCardSx}>
                                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                                    <SectionHeading
                                        title="Xu hướng công việc"
                                        subtitle={`Công việc tạo mới và hoàn thành trong năm ${dayjs().year()}`}
                                    />
                                    {monthlyChartData.length === 0 ? (
                                        <EmptyMessage text="Chưa có dữ liệu tiến độ để hiển thị." />
                                    ) : (
                                        <Box sx={{ width: '100%', height: 230 }}>
                                            <ResponsiveContainer>
                                                <BarChart data={monthlyChartData} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                                                    <CartesianGrid vertical={false} stroke="#eef2f7" />
                                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                                                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                                                    <ChartTooltip
                                                        cursor={{ fill: '#f8fafc' }}
                                                        contentStyle={{ border: '1px solid #e2e8f0', borderRadius: 10 }}
                                                        formatter={(value, name) => [value, name === 'created' ? 'Công việc mới' : 'Đã hoàn thành']}
                                                    />
                                                    <Bar dataKey="created" name="created" fill="#a7f3d0" radius={[5, 5, 0, 0]} maxBarSize={24} />
                                                    <Bar dataKey="completed" name="completed" fill="#059669" radius={[5, 5, 0, 0]} maxBarSize={24} />
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </Box>
                                    )}
                                    <Stack direction="row" spacing={2.5} sx={{ mt: 1 }}>
                                        <ChartLegend color="#a7f3d0" label="Công việc mới" />
                                        <ChartLegend color="#059669" label="Đã hoàn thành" />
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>

                    <Grid container spacing={2} sx={{ mb: 2.5 }}>
                        <Grid item xs={12} lg={6}>
                            <DirectorActionPanel
                                title={`Công việc quá hạn ưu tiên cao (${criticalTasks.length})`}
                                actionLabel="Danh sách việc"
                                onAction={() => navigate('/tasks')}
                                emptyText="Không có công việc ưu tiên cao quá hạn."
                            >
                                {criticalTasks.slice(0, 3).map((task) => (
                                    <DirectorActionRow
                                        key={task.id}
                                        title={task.title}
                                        detail={`${task.department || 'Chưa phân loại'} · ${task.assigneeName || 'Chưa phân công'}`}
                                        tone="error"
                                        onClick={() => navigate(`/tasks/${task.id}`)}
                                    />
                                ))}
                            </DirectorActionPanel>
                        </Grid>
                        <Grid item xs={12} lg={6}>
                            <DirectorActionPanel
                                title={`Chờ phê duyệt (${approvalTasks.length})`}
                                actionLabel="Hàng đợi duyệt"
                                onAction={() => navigate('/tasks/approval-queue')}
                                emptyText="Không có công việc chờ phê duyệt."
                            >
                                {approvalTasks.slice(0, 3).map((task) => (
                                    <DirectorActionRow
                                        key={task.id}
                                        title={task.title}
                                        detail={`${task.department || 'Chưa phân loại'} · ${task.assigneeName || 'Chưa phân công'}`}
                                        tone="success"
                                        onClick={() => navigate(`/tasks/${task.id}`)}
                                    />
                                ))}
                            </DirectorActionPanel>
                        </Grid>
                    </Grid>
                </>
            )}

            {role === 'REVIEWER' && (
                <Card
                    sx={{
                        mb: 2.5,
                        border: '1px solid #fde68a',
                        bgcolor: '#fffbeb',
                        boxShadow: 'none',
                        borderRadius: 3,
                    }}
                >
                    <CardContent sx={{ py: '14px !important', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                        <Box>
                            <Typography variant="subtitle2" fontWeight={700} color="#92400e">
                                Hàng đợi kiểm duyệt của bạn
                            </Typography>
                            <Typography variant="body2" color="#a16207">
                                {roleMetrics?.reviewQueue?.length || 0} công việc đang chờ nghiệm thu hoặc phê duyệt.
                            </Typography>
                        </Box>
                        <Button
                            size="small"
                            endIcon={<ArrowForward />}
                            onClick={() => navigate('/tasks/review-queue')}
                            sx={{ color: '#92400e', fontWeight: 700, textTransform: 'none', whiteSpace: 'nowrap' }}
                        >
                            Mở hàng đợi
                        </Button>
                    </CardContent>
                </Card>
            )}

            {role === 'MANAGER' && (
                <>
                    <Grid container spacing={2} sx={{ mb: 2.5 }}>
                        <Grid item xs={12} lg={7}>
                            <Card sx={dashboardCardSx}>
                                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                                    <SectionHeading
                                        title={`Tổng quan ${roleStats.total} công việc trong phạm vi quản lý`}
                                        subtitle="Phân bố công việc theo trạng thái xử lý hiện tại"
                                    />
                                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '210px 1fr' }, alignItems: 'center', gap: 2 }}>
                                        <Box sx={{ position: 'relative', height: 220 }}>
                                            <ResponsiveContainer>
                                                <PieChart>
                                                    <Pie
                                                        data={managerStatusData}
                                                        dataKey="value"
                                                        nameKey="name"
                                                        cx="50%"
                                                        cy="50%"
                                                        innerRadius={58}
                                                        outerRadius={82}
                                                        paddingAngle={2}
                                                        stroke="none"
                                                    >
                                                        {managerStatusData.map((item) => (
                                                            <Cell key={item.name} fill={item.color} />
                                                        ))}
                                                    </Pie>
                                                    <ChartTooltip contentStyle={{ border: '1px solid #e2e8f0', borderRadius: 10 }} />
                                                </PieChart>
                                            </ResponsiveContainer>
                                            <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                                                <Typography variant="h5" fontWeight={750}>{roleStats.total}</Typography>
                                                <Typography variant="caption" color="#94a3b8">Tổng việc</Typography>
                                            </Box>
                                        </Box>
                                        <Grid container spacing={1}>
                                            {managerStatusData.map((item) => (
                                                <Grid item xs={6} key={item.name}>
                                                    <Box sx={{ p: 1.25, borderRadius: 2, border: '1px solid #eef2f7', bgcolor: '#fafcff' }}>
                                                        <Typography variant="h6" fontWeight={750} color={item.color}>
                                                            {item.value}
                                                        </Typography>
                                                        <Typography variant="caption" color="#64748b">{item.name}</Typography>
                                                    </Box>
                                                </Grid>
                                            ))}
                                        </Grid>
                                    </Box>
                                </CardContent>
                            </Card>
                        </Grid>
                        <Grid item xs={12} lg={5}>
                            <Card sx={{ ...dashboardCardSx, height: '100%' }}>
                                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                                    <SectionHeading
                                        title="Chờ kiểm duyệt & mức độ ưu tiên"
                                        subtitle="Phân bổ độ ưu tiên và việc cần người quản lý duyệt"
                                    />
                                    <Stack spacing={1.35}>
                                        {managerPriorityData.map((item) => (
                                            <Box key={item.name}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.45 }}>
                                                    <Typography variant="caption" color="#64748b" fontWeight={700}>{item.name}</Typography>
                                                    <Typography variant="caption" color="#334155" fontWeight={750}>{item.value}</Typography>
                                                </Box>
                                                <LinearProgress
                                                    variant="determinate"
                                                    value={item.percent}
                                                    sx={{ height: 8, borderRadius: 5, bgcolor: '#f1f5f9', '& .MuiLinearProgress-bar': { bgcolor: item.color, borderRadius: 5 } }}
                                                />
                                            </Box>
                                        ))}
                                    </Stack>
                                    <Box
                                        onClick={() => setApprovalDrawerOpen(true)}
                                        sx={{ mt: 2, p: 1.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, borderRadius: 2, border: '1px solid #fde68a', bgcolor: '#fffbeb', cursor: 'pointer' }}
                                    >
                                        <Box>
                                            <Typography variant="caption" color="#92400e" fontWeight={750}>MỜI DUYỆT</Typography>
                                            <Typography variant="body2" color="#b45309" noWrap>
                                                {roleMetrics?.reviewQueue?.length || approvalTasks.length} công việc đang chờ xử lý
                                            </Typography>
                                        </Box>
                                        <Chip
                                            size="small"
                                            label="Duyệt"
                                            sx={{ bgcolor: '#10b981', color: '#fff', fontWeight: 750 }}
                                        />
                                    </Box>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>

                    <Grid container spacing={2} sx={{ mb: 2.5 }}>
                        <Grid item xs={12} md={6}>
                            <Card sx={dashboardCardSx}>
                                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                                    <SectionHeading
                                        title="Cập nhật gần đây từ nhân viên"
                                        subtitle="Theo dõi chuyển trạng thái thực hiện"
                                    />
                                    <Stack spacing={0.75}>
                                        {tasks
                                            .filter((task) => task.assigneeName)
                                            .slice(0, 5)
                                            .map((task) => (
                                                <Box
                                                    key={task.id}
                                                    onClick={() => navigate(`/tasks/${task.id}`)}
                                                    sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1, borderRadius: 2, border: '1px solid #f1f5f9', cursor: 'pointer', '&:hover': { bgcolor: '#f8fafc' } }}
                                                >
                                                    <Avatar sx={{ width: 34, height: 34, bgcolor: '#d1fae5', color: '#047857', fontSize: '0.72rem', fontWeight: 800 }}>
                                                        {task.assigneeName?.split(' ').slice(-2).map((part) => part[0]).join('').toUpperCase()}
                                                    </Avatar>
                                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                                        <Typography variant="body2" fontWeight={700} noWrap>{task.assigneeName}</Typography>
                                                        <Typography variant="caption" color="#94a3b8" noWrap>{task.title}</Typography>
                                                    </Box>
                                                    <StatusChip status={task.status} size="small" />
                                                </Box>
                                            ))}
                                        {tasks.filter((task) => task.assigneeName).length === 0 && (
                                            <EmptyMessage text="Chưa có cập nhật nhân viên." />
                                        )}
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Grid>
                        <Grid item xs={12} md={6}>
                            <Card sx={dashboardCardSx}>
                                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                                    <SectionHeading
                                        title="Phân bố khối lượng nhân sự"
                                        subtitle="Công việc đang phụ trách trong phạm vi lọc"
                                    />
                                    <Stack spacing={1.35}>
                                        {managerWorkload.map((person) => (
                                            <Box key={person.id}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.55 }}>
                                                    <Avatar sx={{ width: 28, height: 28, bgcolor: '#ecfdf5', color: '#047857', fontSize: '0.68rem', fontWeight: 800 }}>
                                                        {person.name?.split(' ').slice(-2).map((part) => part[0]).join('').toUpperCase()}
                                                    </Avatar>
                                                    <Typography variant="caption" fontWeight={750} color="#334155" sx={{ flex: 1 }}>{person.name}</Typography>
                                                    <Typography variant="caption" color="#64748b" fontWeight={700}>{person.tasks} việc</Typography>
                                                </Box>
                                                <LinearProgress
                                                    variant="determinate"
                                                    value={person.percent}
                                                    sx={{ height: 7, borderRadius: 5, bgcolor: '#f1f5f9', '& .MuiLinearProgress-bar': { bgcolor: '#10b981', borderRadius: 5 } }}
                                                />
                                            </Box>
                                        ))}
                                        {managerWorkload.length === 0 && <EmptyMessage text="Chưa có dữ liệu khối lượng nhân sự." />}
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>
                </>
            )}

            <Grid container spacing={2}>
                {role !== 'STAFF' && role !== 'DIRECTOR' && role !== 'MANAGER' && (
                    <Grid item xs={12} lg={7}>
                    <Card sx={dashboardCardSx}>
                        <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                            <SectionHeading
                                title="Tiến độ công việc"
                                subtitle={`Số việc tạo mới và hoàn thành trong năm ${dayjs().year()}`}
                            />
                            {monthlyChartData.length === 0 ? (
                                <EmptyMessage text="Chưa có dữ liệu tiến độ để hiển thị." />
                            ) : (
                                <Box sx={{ width: '100%', height: 260 }}>
                                    <ResponsiveContainer>
                                        <BarChart data={monthlyChartData} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                                            <CartesianGrid vertical={false} stroke="#eef2f7" />
                                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                                            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                                            <ChartTooltip
                                                cursor={{ fill: '#f8fafc' }}
                                                contentStyle={{ border: '1px solid #e2e8f0', borderRadius: 10, boxShadow: '0 8px 24px rgba(15,23,42,.08)' }}
                                                formatter={(value, name) => [value, name === 'created' ? 'Công việc mới' : 'Đã hoàn thành']}
                                            />
                                            <Bar dataKey="created" name="created" fill="#a7f3d0" radius={[5, 5, 0, 0]} maxBarSize={24} />
                                            <Bar dataKey="completed" name="completed" fill="#059669" radius={[5, 5, 0, 0]} maxBarSize={24} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </Box>
                            )}
                            <Stack direction="row" spacing={2.5} sx={{ mt: 1 }}>
                                <ChartLegend color="#a7f3d0" label="Công việc mới" />
                                <ChartLegend color="#059669" label="Hoàn thành" />
                            </Stack>
                        </CardContent>
                    </Card>
                    </Grid>
                )}

                {role !== 'DIRECTOR' && role !== 'MANAGER' && (
                    <Grid item xs={12} md={6} lg={5}>
                    <Card sx={{ ...dashboardCardSx, height: '100%' }}>
                        <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, mb: 2 }}>
                                <SectionHeading
                                    title={role === 'REVIEWER' ? 'Kế hoạch kiểm duyệt' : 'Kế hoạch sắp tới'}
                                    subtitle="Các công việc có hạn trong 7 ngày"
                                    mb={0}
                                />
                                <Button
                                    size="small"
                                    endIcon={<ArrowForward />}
                                    onClick={() => navigate(taskViewPath)}
                                    sx={{ textTransform: 'none', color: '#059669', fontWeight: 700, whiteSpace: 'nowrap' }}
                                >
                                    {taskViewLabel}
                                </Button>
                            </Box>

                            {upcomingTasks.length === 0 ? (
                                <EmptyMessage text="Không có công việc sắp đến hạn." />
                            ) : (
                                <Stack spacing={1}>
                                    {upcomingTasks.slice(0, 4).map((task) => {
                                        const daysUntil = dayjs(task.dueDate).startOf('day').diff(dayjs().startOf('day'), 'day');
                                        const dueLabel = daysUntil === 0
                                            ? 'Hôm nay'
                                            : daysUntil === 1
                                                ? 'Ngày mai'
                                                : `Còn ${daysUntil} ngày`;
                                        return (
                                            <Box
                                                key={task.id}
                                                onClick={() => navigate(`/tasks/${task.id}`)}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 1.25,
                                                    p: 1.25,
                                                    borderRadius: 2,
                                                    border: '1px solid #f1f5f9',
                                                    cursor: 'pointer',
                                                    '&:hover': { bgcolor: '#f8fafc', borderColor: '#dbe5e1' },
                                                }}
                                            >
                                                <Box sx={{ width: 34, height: 34, display: 'grid', placeItems: 'center', flexShrink: 0, borderRadius: 2, color: '#059669', bgcolor: '#ecfdf5' }}>
                                                    <CalendarToday sx={{ fontSize: 17 }} />
                                                </Box>
                                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                                    <Typography variant="body2" fontWeight={650} color="#1e293b" noWrap>{task.title}</Typography>
                                                    <Typography variant="caption" color="#94a3b8" noWrap>
                                                        {task.department || 'Công việc'} · {dayjs(task.dueDate).format('DD/MM/YYYY HH:mm')}
                                                    </Typography>
                                                </Box>
                                                <Chip
                                                    size="small"
                                                    label={dueLabel}
                                                    sx={{ height: 22, bgcolor: '#fffbeb', color: '#b45309', fontWeight: 700, fontSize: '0.65rem' }}
                                                />
                                            </Box>
                                        );
                                    })}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>
                    </Grid>
                )}

                {role !== 'STAFF' && (
                <Grid item xs={12}>
                    <Card sx={dashboardCardSx}>
                        <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: { xs: 'flex-start', lg: 'center' },
                                    flexWrap: 'wrap',
                                    gap: 1.5,
                                    mb: 2,
                                }}
                            >
                                <Box>
                                    <Stack direction="row" spacing={1} alignItems="center">
                                        <Typography variant="h6" fontWeight={700} color="#0f172a" sx={{ fontSize: '1rem' }}>
                                            {role === 'REVIEWER'
                                                ? 'Hàng đợi công việc'
                                                : role === 'DIRECTOR'
                                                    ? 'Danh sách công việc toàn tổ chức'
                                                    : 'Không gian làm việc'}
                                        </Typography>
                                        <Chip
                                            label={`${filteredTasks.length} công việc`}
                                            size="small"
                                            sx={{ height: 22, bgcolor: '#f1f5f9', color: '#475569', fontWeight: 700, fontSize: '0.68rem' }}
                                        />
                                    </Stack>
                                    <Typography variant="caption" color="#94a3b8">
                                        {role === 'STAFF' ? 'Danh sách việc được giao cho bạn' : role === 'REVIEWER' ? 'Công việc cần bạn kiểm tra' : 'Theo dõi nhanh tiến độ các công việc'}
                                    </Typography>
                                </Box>

                                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                    {role === 'MANAGER' && (
                                        <Button
                                            size="small"
                                            variant={filterPriority !== 'ALL' || filterAssignee !== 'ALL' ? 'contained' : 'outlined'}
                                            startIcon={<FilterList />}
                                            onClick={(event) => setFilterAnchor(event.currentTarget)}
                                            sx={{
                                                height: 34,
                                                minWidth: 92,
                                                px: 1.25,
                                                borderRadius: 2,
                                                fontSize: '0.75rem',
                                                bgcolor: filterPriority !== 'ALL' || filterAssignee !== 'ALL' ? '#10b981' : '#fff',
                                            }}
                                        >
                                            Bộ lọc
                                        </Button>
                                    )}
                                    {role === 'MANAGER' && (
                                        <FormControl size="small" sx={{ minWidth: 190 }}>
                                            <Select
                                                value={filterAssignee}
                                                onChange={(event) => setFilterAssignee(event.target.value)}
                                                sx={compactSelectSx}
                                                aria-label="Lọc nhân viên"
                                            >
                                                <MenuItem value="ALL">Tất cả nhân viên ({managerUsers.length || 12})</MenuItem>
                                                {managerUsers.map((person) => (
                                                    <MenuItem key={person.id} value={person.id}>{person.fullName}</MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    )}
                                    {role !== 'MANAGER' && (
                                        <FormControl size="small" sx={{ minWidth: 130 }}>
                                            <Select
                                                value={filterPriority}
                                                onChange={(event) => setFilterPriority(event.target.value)}
                                                sx={compactSelectSx}
                                                aria-label="Lọc theo mức ưu tiên"
                                            >
                                                <MenuItem value="ALL">Mọi ưu tiên</MenuItem>
                                                <MenuItem value="URGENT">Khẩn cấp</MenuItem>
                                                <MenuItem value="HIGH">Cao</MenuItem>
                                                <MenuItem value="MEDIUM">Trung bình</MenuItem>
                                                <MenuItem value="LOW">Thấp</MenuItem>
                                            </Select>
                                        </FormControl>
                                    )}
                                    {role === 'MANAGER' && (
                                        <Popover
                                            open={Boolean(filterAnchor)}
                                            anchorEl={filterAnchor}
                                            onClose={() => setFilterAnchor(null)}
                                            anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                                            transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                                            slotProps={{ paper: { sx: { width: 320, mt: 1, borderRadius: 2.5, border: '1px solid #e2e8f0', boxShadow: '0 12px 30px rgba(15,23,42,.12)' } } }}
                                        >
                                            <Box sx={{ p: 2 }}>
                                                <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
                                                    <Typography variant="subtitle1" fontWeight={750}>Bộ lọc công việc</Typography>
                                                    <IconButton size="small" onClick={() => setFilterAnchor(null)}>
                                                        <Close sx={{ fontSize: 18 }} />
                                                    </IconButton>
                                                </Stack>
                                                <Stack spacing={1.5}>
                                                    <FormControl size="small" fullWidth>
                                                        <Select
                                                            value={filterAssignee}
                                                            onChange={(event) => setFilterAssignee(event.target.value)}
                                                            displayEmpty
                                                        >
                                                            <MenuItem value="ALL">Tất cả nhân viên ({managerUsers.length || 12})</MenuItem>
                                                            {managerUsers.map((person) => (
                                                                <MenuItem key={person.id} value={person.id}>{person.fullName}</MenuItem>
                                                            ))}
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl size="small" fullWidth>
                                                        <Select
                                                            value={filterPriority}
                                                            onChange={(event) => setFilterPriority(event.target.value)}
                                                            displayEmpty
                                                        >
                                                            <MenuItem value="ALL">Mọi mức ưu tiên</MenuItem>
                                                            <MenuItem value="URGENT">Khẩn cấp</MenuItem>
                                                            <MenuItem value="HIGH">Cao</MenuItem>
                                                            <MenuItem value="MEDIUM">Trung bình</MenuItem>
                                                            <MenuItem value="LOW">Thấp</MenuItem>
                                                        </Select>
                                                    </FormControl>
                                                    <Stack direction="row" justifyContent="flex-end" spacing={1} pt={0.5}>
                                                        <Button
                                                            variant="text"
                                                            size="small"
                                                            onClick={() => {
                                                                setFilterPriority('ALL');
                                                                setFilterAssignee('ALL');
                                                            }}
                                                        >
                                                            Xóa bộ lọc
                                                        </Button>
                                                        <Button variant="contained" size="small" onClick={() => setFilterAnchor(null)}>
                                                            Áp dụng
                                                        </Button>
                                                    </Stack>
                                                </Stack>
                                            </Box>
                                        </Popover>
                                    )}
                                    <ToggleButtonGroup
                                        exclusive
                                        size="small"
                                        value={viewMode}
                                        onChange={(event, value) => value && setViewMode(value)}
                                        sx={{
                                            bgcolor: '#f1f5f9',
                                            borderRadius: 2,
                                            p: 0.25,
                                            '& .MuiToggleButton-root': {
                                                minHeight: 31,
                                                border: 0,
                                                borderRadius: '6px !important',
                                                px: 1.25,
                                                color: '#64748b',
                                                fontSize: '0.72rem',
                                                textTransform: 'none',
                                                '&.Mui-selected': { bgcolor: '#fff', color: '#047857', boxShadow: '0 1px 3px rgba(15,23,42,.1)' },
                                            },
                                        }}
                                    >
                                        <ToggleButton value="kanban">Kanban</ToggleButton>
                                        <ToggleButton value="list">Danh sách</ToggleButton>
                                    </ToggleButtonGroup>
                                </Stack>
                            </Box>

                            {viewMode === 'kanban' ? (
                                <Grid container spacing={1.5}>
                                    <KanbanColumn
                                        title="Cần làm"
                                        color="#94a3b8"
                                        tasks={kanbanColumns.todo}
                                        onSelect={(id) => navigate(`/tasks/${id}`)}
                                        onAdd={canCreate ? () => {
                                            setFormTicketOnly(!canCreateTask && canCreateTicket);
                                            setFormOpen(true);
                                        } : null}
                                    />
                                    <KanbanColumn
                                        title="Đang xử lý"
                                        color="#f59e0b"
                                        tasks={kanbanColumns.doing}
                                        onSelect={(id) => navigate(`/tasks/${id}`)}
                                        onAdd={canCreate ? () => {
                                            setFormTicketOnly(!canCreateTask && canCreateTicket);
                                            setFormOpen(true);
                                        } : null}
                                    />
                                    <KanbanColumn
                                        title="Hoàn thành"
                                        color="#10b981"
                                        tasks={kanbanColumns.done}
                                        onSelect={(id) => navigate(`/tasks/${id}`)}
                                        onAdd={canCreate ? () => {
                                            setFormTicketOnly(!canCreateTask && canCreateTicket);
                                            setFormOpen(true);
                                        } : null}
                                    />
                                </Grid>
                            ) : (
                                <TableContainer sx={{ border: '1px solid #f1f5f9', borderRadius: 2 }}>
                                    <Table size="small">
                                        <TableHead sx={{ bgcolor: '#f8fafc' }}>
                                            <TableRow>
                                                <TableCell sx={tableHeadingSx}>CÔNG VIỆC</TableCell>
                                                <TableCell sx={tableHeadingSx}>ƯU TIÊN</TableCell>
                                                <TableCell sx={tableHeadingSx}>HẠN XỬ LÝ</TableCell>
                                                <TableCell sx={tableHeadingSx}>TRẠNG THÁI</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {filteredTasks.slice(0, 8).map((task) => (
                                                <TableRow
                                                    key={task.id}
                                                    hover
                                                    onClick={() => navigate(`/tasks/${task.id}`)}
                                                    sx={{ cursor: 'pointer' }}
                                                >
                                                    <TableCell sx={{ fontWeight: 650, color: '#0f172a', maxWidth: 320 }}>{task.title}</TableCell>
                                                    <TableCell><PriorityChip priority={task.priority} size="small" /></TableCell>
                                                    <TableCell sx={{ color: '#64748b', whiteSpace: 'nowrap' }}>
                                                        {task.dueDate ? dayjs(task.dueDate).format('DD/MM/YYYY') : '—'}
                                                    </TableCell>
                                                    <TableCell><StatusChip status={task.status} size="small" /></TableCell>
                                                </TableRow>
                                            ))}
                                            {filteredTasks.length === 0 && (
                                                <TableRow>
                                                    <TableCell colSpan={4} align="center" sx={{ py: 4, color: '#94a3b8' }}>
                                                        Không có công việc phù hợp với bộ lọc.
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            )}

                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2, gap: 1 }}>
                                <Button
                                    size="small"
                                    endIcon={<ArrowForward />}
                                    onClick={() => navigate(taskViewPath)}
                                    sx={{ color: '#059669', textTransform: 'none', fontWeight: 700 }}
                                >
                                    {taskViewLabel}
                                </Button>
                                {urgentItems.length > 0 && (
                                    <Typography variant="caption" color="#b45309">
                                        {urgentItems.length} việc cần chú ý
                                    </Typography>
                                )}
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
                )}

            </Grid>

            {role === 'MANAGER' && (
                <Dialog
                    open={summaryDialog !== null}
                    onClose={() => setSummaryDialog(null)}
                    fullWidth
                    maxWidth="sm"
                    PaperProps={{ sx: { borderRadius: 3 } }}
                >
                    <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 750 }}>
                        {summaryDialog === 'doing'
                            ? `Công việc nhân viên đang thực hiện (${roleStats.doing})`
                            : summaryDialog === 'overdue'
                                ? `Danh sách công việc quá hạn (${roleStats.overdue})`
                                : `Tổng hợp phạm vi quản lý (${roleStats.total} công việc)`}
                        <IconButton size="small" onClick={() => setSummaryDialog(null)}>
                            <Close sx={{ fontSize: 18 }} />
                        </IconButton>
                    </DialogTitle>
                    <DialogContent>
                        {summaryDialog === 'total' ? (
                            <Grid container spacing={1.25}>
                                {[
                                    ['Cần làm', roleStats.todo, '#10b981', '#ecfdf5'],
                                    ['Đang thực hiện', roleStats.doing, '#2563eb', '#eff6ff'],
                                    ['Chờ kiểm duyệt', roleMetrics?.reviewQueue?.length || approvalTasks.length, '#f59e0b', '#fffbeb'],
                                    ['Chưa đủ dữ liệu', roleStats.total - roleStats.todo - roleStats.doing - roleStats.done, '#94a3b8', '#f8fafc'],
                                ].map(([label, value, color, bg]) => (
                                    <Grid item xs={6} key={label}>
                                        <Box sx={{ p: 1.25, border: `1px solid ${bg}`, borderRadius: 2, bgcolor: bg }}>
                                            <Typography variant="caption" color="#64748b">{label}</Typography>
                                            <Typography variant="h6" fontWeight={750} color={color}>
                                                {Math.max(0, value)} việc
                                            </Typography>
                                        </Box>
                                    </Grid>
                                ))}
                            </Grid>
                        ) : (
                            <Stack spacing={1}>
                                {(summaryDialog === 'doing'
                                    ? tasks.filter((task) => ACTIVE_STATUSES.has(task.status) || REVIEW_STATUSES.has(task.status))
                                    : overdueTasks
                                ).slice(0, 12).map((task) => (
                                    <Box
                                        key={task.id}
                                        onClick={() => navigate(`/tasks/${task.id}`)}
                                        sx={{ p: 1.25, border: '1px solid #e2e8f0', borderRadius: 2, cursor: 'pointer', '&:hover': { bgcolor: '#f8fafc' } }}
                                    >
                                        <Typography variant="body2" fontWeight={700}>{task.title}</Typography>
                                        <Typography variant="caption" color="#64748b">
                                            {task.assigneeName || 'Chưa phân công'} · {task.department || 'Chưa phân loại'}
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                        )}
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 2 }}>
                        <Button onClick={() => setSummaryDialog(null)}>Đóng</Button>
                    </DialogActions>
                </Dialog>
            )}

            {role === 'MANAGER' && (
                <Drawer
                    anchor="right"
                    open={approvalDrawerOpen}
                    onClose={() => setApprovalDrawerOpen(false)}
                    PaperProps={{ sx: { width: { xs: '100%', sm: 380 }, p: 2.5 } }}
                >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
                        <Box>
                            <Typography variant="h6" fontWeight={750}>Hàng đợi chờ kiểm duyệt</Typography>
                            <Typography variant="caption" color="#94a3b8">
                                Các công việc cần nhóm của bạn xử lý
                            </Typography>
                        </Box>
                        <IconButton onClick={() => setApprovalDrawerOpen(false)}>
                            <Close />
                        </IconButton>
                    </Stack>
                    <Stack spacing={1}>
                        {(approvalTasks.length > 0 ? approvalTasks : roleMetrics?.reviewQueue || []).slice(0, 12).map((task) => (
                            <Card
                                key={task.id}
                                variant="outlined"
                                onClick={() => navigate(`/tasks/${task.id}`)}
                                sx={{ cursor: 'pointer', borderRadius: 2, '&:hover': { borderColor: '#10b981' } }}
                            >
                                <CardContent sx={{ p: '14px !important' }}>
                                    <Typography variant="body2" fontWeight={700}>{task.title}</Typography>
                                    <Typography variant="caption" color="#64748b" display="block">
                                        {task.assigneeName || 'Chưa phân công'} · {task.department || 'Chưa phân loại'}
                                    </Typography>
                                    <Stack direction="row" justifyContent="flex-end" mt={1}>
                                        <Button size="small" variant="contained" onClick={(event) => {
                                            event.stopPropagation();
                                            navigate(`/tasks/${task.id}`);
                                        }}>
                                            Mở công việc
                                        </Button>
                                    </Stack>
                                </CardContent>
                            </Card>
                        ))}
                        {(approvalTasks.length === 0 && (roleMetrics?.reviewQueue?.length || 0) === 0) && (
                            <EmptyMessage text="Không có công việc chờ kiểm duyệt." />
                        )}
                    </Stack>
                </Drawer>
            )}

            <TaskFormDialog
                open={formOpen}
                task={null}
                ticketOnly={formTicketOnly}
                defaultTaskType={formTicketOnly ? 'SUPPORT' : 'NORMAL'}
                onClose={() => {
                    setFormOpen(false);
                    setFormTicketOnly(false);
                }}
                onSuccess={() => {
                    setFormOpen(false);
                    setFormTicketOnly(false);
                    fetchAllData();
                }}
            />
        </Box>
    );
};

const dashboardCardSx = {
    height: '100%',
    borderRadius: 3,
    border: '1px solid #e5eaf0',
    boxShadow: '0 2px 8px rgba(15,23,42,0.025)',
    bgcolor: '#fff',
};

const compactSelectSx = {
    height: 34,
    borderRadius: 2,
    bgcolor: '#f8fafc',
    fontSize: '0.75rem',
    '& fieldset': { borderColor: '#e2e8f0' },
};

const tableHeadingSx = {
    color: '#64748b',
    fontSize: '0.68rem',
    fontWeight: 700,
    whiteSpace: 'nowrap',
};

const StaffTaskSections = ({ tasks, onOpenTask, onOpenTaskList }) => {
    const today = dayjs();
    const completedToday = tasks.filter((task) =>
        COMPLETED_STATUSES.has(task.status)
        && (!task.updatedAt || dayjs(task.updatedAt).isSame(today, 'day'))
    );
    const returnedTasks = tasks.filter((task) =>
        ['REJECTED', 'CHANGES_REQUESTED', 'NEEDS_CHANGES', 'RETURNED'].includes(task.status)
        || task.hasRevision
        || task.revisionRequired
    );
    const upcomingTasks = tasks
        .filter((task) => {
            if (COMPLETED_STATUSES.has(task.status) || !task.dueDate) return false;
            const due = dayjs(task.dueDate);
            return due.isAfter(today.subtract(1, 'day'))
                && due.isBefore(today.add(8, 'day'));
        })
        .sort((a, b) => dayjs(a.dueDate).valueOf() - dayjs(b.dueDate).valueOf());

    const sections = [
        {
            key: 'today',
            title: 'Công việc cần hoàn thành hôm nay',
            subtitle: today.format('dddd, DD [Tháng] M, YYYY'),
            tasks: completedToday.length > 0 ? completedToday : tasks.filter((task) =>
                COMPLETED_STATUSES.has(task.status)
            ).slice(0, 3),
            tone: 'neutral',
        },
        {
            key: 'returned',
            title: 'Công việc bị trả về · Cần chỉnh sửa',
            subtitle: 'Kiểm duyệt viên yêu cầu bổ sung hoặc chỉnh sửa trước khi duyệt lại',
            tasks: returnedTasks,
            tone: 'danger',
        },
        {
            key: 'upcoming',
            title: 'Công việc sắp đến hạn',
            subtitle: 'Kế hoạch ngày mai và tuần tới',
            tasks: upcomingTasks,
            tone: 'upcoming',
        },
    ];

    const isOverdue = (task) =>
        task.slaStatus === 'OVERDUE'
        || (task.dueDate && dayjs(task.dueDate).isBefore(today) && !COMPLETED_STATUSES.has(task.status));

    const formatDue = (task) => {
        if (!task.dueDate) return null;
        const due = dayjs(task.dueDate).startOf('day');
        const diff = due.diff(today.startOf('day'), 'day');
        if (diff === 0) return 'Hôm nay';
        if (diff === 1) return 'Ngày mai';
        if (diff < 0) return 'Quá hạn';
        return `Còn ${diff} ngày`;
    };

    return (
        <Stack spacing={1.5} sx={{ mb: 2.5 }}>
            {sections.map((section) => {
                const danger = section.tone === 'danger';
                const upcoming = section.tone === 'upcoming';
                return (
                    <Card
                        key={section.key}
                        sx={{
                            borderRadius: 2.5,
                            border: '1px solid',
                            borderColor: danger ? '#fecdd3' : upcoming ? '#e2e8f0' : '#e2e8f0',
                            bgcolor: danger ? '#fff1f2' : upcoming ? '#ffffff' : '#ffffff',
                            boxShadow: 'none',
                            overflow: 'hidden',
                        }}
                    >
                        <CardContent sx={{ p: '16px 16px 8px !important' }}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    mb: 1,
                                }}
                            >
                                <Box>
                                    <Stack direction="row" spacing={0.75} alignItems="center">
                                        <Typography
                                            variant="subtitle1"
                                            fontWeight={800}
                                            sx={{ color: danger ? '#be123c' : '#0f172a', fontSize: '0.96rem' }}
                                        >
                                            {section.title}
                                        </Typography>
                                        <Chip
                                            label={section.tasks.length}
                                            size="small"
                                            sx={{
                                                height: 22,
                                                minWidth: 22,
                                                bgcolor: danger ? '#ffe4e6' : '#e0f2fe',
                                                color: danger ? '#e11d48' : '#0369a1',
                                                fontWeight: 800,
                                                '& .MuiChip-label': { px: 0.75 },
                                            }}
                                        />
                                    </Stack>
                                    <Typography variant="caption" sx={{ color: danger ? '#fb7185' : '#94a3b8' }}>
                                        {section.subtitle}
                                    </Typography>
                                </Box>
                                <IconButton
                                    size="small"
                                    onClick={onOpenTaskList}
                                    aria-label="Mở danh sách công việc"
                                    sx={{ color: '#94a3b8' }}
                                >
                                    <ArrowForward sx={{ fontSize: 18 }} />
                                </IconButton>
                            </Box>

                            <Stack spacing={0.75}>
                                {section.tasks.length === 0 ? (
                                    <Box sx={{ py: 2, textAlign: 'center' }}>
                                        <Typography variant="body2" color="#94a3b8">
                                            Không có công việc trong nhóm này
                                        </Typography>
                                    </Box>
                                ) : section.tasks.slice(0, 5).map((task) => {
                                    const dueLabel = formatDue(task);
                                    const overdue = isOverdue(task);
                                    return (
                                        <Card
                                            key={task.id}
                                            variant="outlined"
                                            sx={{
                                                borderRadius: 2,
                                                borderColor: danger ? '#fee2e2' : '#edf2f7',
                                                bgcolor: '#ffffff',
                                                boxShadow: 'none',
                                                cursor: 'pointer',
                                                '&:hover': { borderColor: danger ? '#fda4af' : '#cbd5e1' },
                                            }}
                                            onClick={() => onOpenTask(task.id)}
                                        >
                                            <CardContent
                                                sx={{
                                                    p: '10px 12px !important',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 1.25,
                                                }}
                                            >
                                                <Checkbox
                                                    size="small"
                                                    checked={COMPLETED_STATUSES.has(task.status)}
                                                    onClick={(event) => event.stopPropagation()}
                                                    sx={{
                                                        p: 0,
                                                        width: 20,
                                                        height: 20,
                                                        color: '#cbd5e1',
                                                        '&.Mui-checked': { color: '#10b981' },
                                                    }}
                                                />
                                                <Box
                                                    sx={{
                                                        width: 34,
                                                        height: 34,
                                                        flexShrink: 0,
                                                        borderRadius: '50%',
                                                        display: 'grid',
                                                        placeItems: 'center',
                                                        bgcolor: danger
                                                            ? '#fecdd3'
                                                            : COMPLETED_STATUSES.has(task.status)
                                                                ? '#ccfbf1'
                                                                : '#eef2ff',
                                                        color: danger
                                                            ? '#e11d48'
                                                            : COMPLETED_STATUSES.has(task.status)
                                                                ? '#059669'
                                                                : '#2563eb',
                                                    }}
                                                >
                                                    {COMPLETED_STATUSES.has(task.status)
                                                        ? <CheckCircle sx={{ fontSize: 18 }} />
                                                        : danger
                                                            ? <Warning sx={{ fontSize: 18 }} />
                                                            : <Assignment sx={{ fontSize: 18 }} />}
                                                </Box>
                                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                                    <Typography
                                                        variant="body2"
                                                        fontWeight={800}
                                                        noWrap
                                                        sx={{ color: '#1e293b', fontSize: '0.84rem' }}
                                                    >
                                                        {task.title}
                                                    </Typography>
                                                    {task.department && (
                                                        <Typography
                                                            variant="caption"
                                                            noWrap
                                                            sx={{ color: danger ? '#e11d48' : '#94a3b8', display: 'block' }}
                                                        >
                                                            {task.department}
                                                        </Typography>
                                                    )}
                                                </Box>
                                                {dueLabel && (
                                                    <Stack
                                                        direction="row"
                                                        spacing={0.6}
                                                        alignItems="center"
                                                        sx={{ flexShrink: 0, color: overdue || danger ? '#ef4444' : '#64748b' }}
                                                    >
                                                        <CalendarToday sx={{ fontSize: 14 }} />
                                                        <Typography variant="caption" fontWeight={700}>
                                                            {dueLabel}
                                                        </Typography>
                                                    </Stack>
                                                )}
                                                <Avatar
                                                    sx={{
                                                        width: 28,
                                                        height: 28,
                                                        bgcolor: '#10b981',
                                                        color: '#ffffff',
                                                        fontSize: '0.65rem',
                                                        fontWeight: 800,
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    {task.assigneeName
                                                        ?.split(' ')
                                                        .map((part) => part[0])
                                                        .slice(-2)
                                                        .join('')
                                                        .toUpperCase()}
                                                </Avatar>
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </Stack>
                        </CardContent>
                    </Card>
                );
            })}
        </Stack>
    );
};

const SectionHeading = ({ title, subtitle, mb = 2 }) => (
    <Box sx={{ mb }}>
        <Typography variant="h6" fontWeight={700} color="#0f172a" sx={{ fontSize: '0.98rem' }}>
            {title}
        </Typography>
        <Typography variant="caption" color="#94a3b8">{subtitle}</Typography>
    </Box>
);

const EmptyMessage = ({ text }) => (
    <Typography variant="body2" color="#94a3b8" sx={{ py: 5, textAlign: 'center' }}>
        {text}
    </Typography>
);

const ChartLegend = ({ color, label }) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
        <Typography variant="caption" color="#64748b">{label}</Typography>
    </Box>
);

const DirectorSummaryCard = ({ title, value, detail, icon, color, onClick }) => (
    <Card
        sx={{
            height: '100%',
            borderRadius: 2.5,
            border: '1px solid #e5eaf0',
            boxShadow: '0 2px 8px rgba(15,23,42,0.025)',
            cursor: 'pointer',
            '&:hover': { borderColor: `${color}66`, boxShadow: '0 4px 12px rgba(15,23,42,0.06)' },
        }}
    >
        <CardActionArea onClick={onClick} sx={{ height: '100%', textAlign: 'left' }}>
            <CardContent sx={{ p: '16px !important' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
                    <Typography variant="caption" color="#64748b" fontWeight={700} textTransform="uppercase">
                        {title}
                    </Typography>
                    <Box sx={{ width: 30, height: 30, flexShrink: 0, borderRadius: 2, color, bgcolor: `${color}14`, display: 'grid', placeItems: 'center', '& svg': { fontSize: 17 } }}>
                        {icon}
                    </Box>
                </Box>
                <Typography variant="h5" fontWeight={750} color="#0f172a" lineHeight={1.2}>
                    {value}
                </Typography>
                <Typography variant="caption" color="#94a3b8">{detail}</Typography>
            </CardContent>
        </CardActionArea>
    </Card>
);

const DirectorActionPanel = ({ title, actionLabel, onAction, emptyText, children }) => (
    <Card sx={{ ...dashboardCardSx, height: '100%' }}>
        <CardContent sx={{ p: { xs: 2, sm: 2.25 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 1.5 }}>
                <Typography variant="subtitle2" fontWeight={750} color="#0f172a">
                    {title}
                </Typography>
                <Button
                    size="small"
                    endIcon={<ArrowForward />}
                    onClick={onAction}
                    sx={{ color: '#059669', fontWeight: 700, whiteSpace: 'nowrap', fontSize: '0.7rem' }}
                >
                    {actionLabel}
                </Button>
            </Box>
            {children.length === 0 ? (
                <Typography variant="caption" color="#94a3b8" sx={{ display: 'block', py: 2, textAlign: 'center' }}>
                    {emptyText}
                </Typography>
            ) : (
                <Stack spacing={0.75}>{children}</Stack>
            )}
        </CardContent>
    </Card>
);

const DirectorActionRow = ({ title, detail, tone, onClick }) => {
    const tones = {
        warning: { color: '#b45309', border: '#fde68a', background: '#fffbeb' },
        error: { color: '#dc2626', border: '#fecdd3', background: '#fff1f2' },
        success: { color: '#047857', border: '#a7f3d0', background: '#ecfdf5' },
    };
    const style = tones[tone] || tones.success;

    return (
        <Box
            component="button"
            type="button"
            onClick={onClick}
            sx={{
                width: '100%',
                textAlign: 'left',
                p: 1.1,
                border: `1px solid ${style.border}`,
                borderRadius: 1.75,
                bgcolor: style.background,
                cursor: 'pointer',
                '&:hover': { filter: 'brightness(0.98)' },
            }}
        >
            <Typography variant="body2" fontWeight={700} color="#334155" noWrap>
                {title}
            </Typography>
            <Typography variant="caption" color={style.color} noWrap display="block">
                {detail}
            </Typography>
        </Box>
    );
};

const KanbanColumn = ({ title, color, tasks, onSelect, onAdd }) => (
    <Grid item xs={12} md={4}>
        <Box sx={{ minHeight: 260, p: 1.5, border: '1px solid #f1f5f9', borderRadius: 2.5, bgcolor: '#f8fafc' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.25 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
                    <Typography variant="caption" fontWeight={750} color="#475569">{title.toUpperCase()}</Typography>
                    <Chip size="small" label={tasks.length} sx={{ height: 19, minWidth: 22, fontSize: '0.65rem', fontWeight: 700 }} />
                </Stack>
                {onAdd && (
                    <Tooltip title="Tạo công việc">
                        <IconButton size="small" onClick={onAdd} aria-label={`Tạo công việc: ${title}`}>
                            <Add sx={{ fontSize: 17, color: '#94a3b8' }} />
                        </IconButton>
                    </Tooltip>
                )}
            </Box>
            {tasks.length === 0 ? (
                <Typography variant="caption" color="#94a3b8" sx={{ display: 'block', py: 4, textAlign: 'center' }}>
                    Chưa có công việc
                </Typography>
            ) : tasks.slice(0, 4).map((task) => (
                <MiniTaskCard key={task.id} task={task} onSelect={() => onSelect(task.id)} />
            ))}
        </Box>
    </Grid>
);

const MiniTaskCard = ({ task, onSelect }) => {
    const isOverdue = task.slaStatus === 'OVERDUE'
        || (task.dueDate && dayjs(task.dueDate).isBefore(dayjs()) && !COMPLETED_STATUSES.has(task.status));

    return (
        <Card
            variant="outlined"
            onClick={onSelect}
            sx={{
                mb: 1,
                p: 1.25,
                borderRadius: 2,
                borderColor: '#e8edf2',
                boxShadow: 'none',
                cursor: 'pointer',
                '&:hover': { borderColor: '#a7f3d0', boxShadow: '0 3px 10px rgba(15,23,42,.05)' },
            }}
        >
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6, mb: 0.75 }}>
                {task.priority && <PriorityChip priority={task.priority} size="small" />}
                {task.department && (
                    <Chip size="small" label={task.department} sx={{ height: 20, maxWidth: 140, fontSize: '0.64rem', bgcolor: '#f1f5f9', color: '#475569' }} />
                )}
            </Box>
            <Typography variant="body2" fontWeight={700} color="#1e293b" sx={{ mb: 0.9, lineHeight: 1.35 }}>
                {task.title}
            </Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                <Stack direction="row" spacing={0.6} alignItems="center">
                    <Avatar sx={{ width: 21, height: 21, bgcolor: '#d1fae5', color: '#047857', fontSize: '0.62rem', fontWeight: 700 }}>
                        {task.assigneeName?.split(' ').map((part) => part[0]).slice(-2).join('').toUpperCase() || '—'}
                    </Avatar>
                    <Typography variant="caption" color={isOverdue ? '#dc2626' : '#64748b'} sx={{ fontSize: '0.68rem' }}>
                        {isOverdue ? 'Quá hạn' : task.dueDate ? dayjs(task.dueDate).format('DD/MM') : 'Chưa có hạn'}
                    </Typography>
                </Stack>
                <Checkbox size="small" checked={COMPLETED_STATUSES.has(task.status)} readOnly sx={{ p: 0.25, color: '#cbd5e1', '&.Mui-checked': { color: '#10b981' } }} />
            </Box>
        </Card>
    );
};

export default Dashboard;

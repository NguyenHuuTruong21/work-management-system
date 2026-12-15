import { useState, useEffect } from 'react';
import {
    Box, Typography, Card, Tabs, Tab, CircularProgress, Stack,
    Button, Tooltip, CardContent, Grid, Chip,
} from '@mui/material';
import {
    Assessment, Assignment, Speed, VerifiedUser,
    Refresh, FileDownload, Search, CalendarMonth, Warning,
} from '@mui/icons-material';
import { reportApi } from '../../api/reportApi';
import ReportFilter from '../../components/report/ReportFilter';
import TaskReportTab from '../../components/report/TaskReportTab';
import PerformanceReportTab from '../../components/report/PerformanceReportTab';
import SLAReportTab from '../../components/report/SLAReportTab';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import ReportTable from '../../components/report/ReportTable';
import { TASK_TYPE_CONFIG } from '../../components/ui/TaskTypeChip';
import { STATUS_CONFIG } from '../../components/ui/StatusChip';
import useAuthStore from '../../store/authStore';
import { useNavigate } from 'react-router-dom';

const ReportDashboard = () => {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const canExport = ['DIRECTOR', 'MANAGER'].includes(user?.role);
    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [tab, setTab] = useState(0);
    const [users, setUsers] = useState([]);
    const [taskReport, setTaskReport] = useState(null);
    const [performanceReport, setPerformanceReport] = useState(null);
    const [slaReport, setSlaReport] = useState(null);
    const [taskTypeOutcomeReport, setTaskTypeOutcomeReport] = useState(null);
    const [supportReport, setSupportReport] = useState(null);
    const [workloadReport, setWorkloadReport] = useState(null);
    const [departmentReport, setDepartmentReport] = useState(null);
    const [timeSeriesReport, setTimeSeriesReport] = useState(null);
    const [progressAnalysis, setProgressAnalysis] = useState(null);
    const [ticketIssueAnalysis, setTicketIssueAnalysis] = useState(null);

    const [filters, setFilters] = useState({
        periodMode: 'custom',
        fromDate: dayjs().subtract(30, 'day').format('YYYY-MM-DD'),
        toDate: dayjs().format('YYYY-MM-DD'),
        userId: ['STAFF', 'REVIEWER'].includes(user?.role) ? user.id : null,
        department: null,
        taskType: null,
    });

    useEffect(() => {
        fetchUsers();
    }, []);

    useEffect(() => {
        fetchReportData();
    }, [tab, filters.fromDate, filters.toDate, filters.userId, filters.department, filters.taskType]);

    const fetchUsers = async () => {
        try {
            const res = await reportApi.getPerformanceUsers();
            setUsers(res.data.data || []);
        } catch (error) {
            setUsers([]);
            toast.error('Không thể tải danh sách người dùng');
        }
    };

    const fetchReportData = async () => {
        setLoading(true);
        try {
            const params = {
                from: filters.fromDate ? `${filters.fromDate}T00:00:00` : undefined,
                to: filters.toDate ? `${filters.toDate}T23:59:59` : undefined,
                userId: filters.userId || undefined,
                department: filters.department || undefined,
                taskType: filters.taskType || undefined,
            };

            if (tab === 0) {
                const res = await reportApi.getTaskReport(params);
                setTaskReport(res.data.data);
            } else if (tab === 1) {
                const res = await reportApi.getSLAReport(params);
                setSlaReport(res.data.data);
            } else if (tab === 2) {
                if (filters.userId) {
                    const res = await reportApi.getPerformanceReport(
                        filters.userId,
                        params
                    );
                    setPerformanceReport(res.data.data);
                } else {
                    setPerformanceReport(null);
                }
            } else if (tab === 3) {
                const res = await reportApi.getTaskTypeOutcomeReport();
                setTaskTypeOutcomeReport(res.data.data);
            } else if (tab === 4) {
                const res = await reportApi.getSupportReport();
                setSupportReport(res.data.data);
                const analysis = await reportApi.getTicketIssueAnalysis(params);
                setTicketIssueAnalysis(analysis.data.data);
            } else if (tab === 5) {
                const res = await reportApi.getWorkloadReport(params);
                setWorkloadReport(res.data.data);
            } else if (tab === 6) {
                const res = await reportApi.getDepartmentReport(params);
                setDepartmentReport(res.data.data);
            } else if (tab === 7) {
                const res = await reportApi.getTimeSeriesReport({
                    ...params,
                    granularity: filters.periodMode === 'custom' ? 'month' : filters.periodMode,
                });
                setTimeSeriesReport(res.data.data);
            } else if (tab === 8) {
                const res = await reportApi.getProgressAnalysis(params);
                setProgressAnalysis(res.data.data);
            }
        } catch (error) {
            if (tab === 0) setTaskReport(null);
            if (tab === 1) setSlaReport(null);
            if (tab === 2) setPerformanceReport(null);
            if (tab === 3) setTaskTypeOutcomeReport(null);
            if (tab === 4) setSupportReport(null);
            if (tab === 5) setWorkloadReport(null);
            if (tab === 6) setDepartmentReport(null);
            if (tab === 7) setTimeSeriesReport(null);
            if (tab === 8) setProgressAnalysis(null);
            toast.error('Không thể tải dữ liệu báo cáo');
        } finally {
            setLoading(false);
        }
    };

    const handleFilterChange = (newFilters) => setFilters(newFilters);

    const handleResetFilters = () => {
        setFilters({
            periodMode: 'custom',
            fromDate: dayjs().subtract(30, 'day').format('YYYY-MM-DD'),
            toDate: dayjs().format('YYYY-MM-DD'),
            userId: ['STAFF', 'REVIEWER'].includes(user?.role) ? user.id : null,
            department: null,
            taskType: null,
        });
        toast.success('Đã đặt lại bộ lọc');
    };

    const handleExport = async () => {
        setExporting(true);
        try {
            const type = [
                'tasks', 'sla', 'performance', 'task-types', 'support',
                'workload', 'departments', 'time-series', 'progress', 'ticket-issue',
            ][tab];
            const res = await reportApi.exportCsv({
                type,
                from: filters.fromDate ? `${filters.fromDate}T00:00:00` : undefined,
                to: filters.toDate ? `${filters.toDate}T23:59:59` : undefined,
                userId: filters.userId || undefined,
                department: filters.department || undefined,
                taskType: filters.taskType || undefined,
                granularity: filters.periodMode === 'custom' ? 'month' : filters.periodMode,
            });
            const url = window.URL.createObjectURL(res.data);
            const link = document.createElement('a');
            link.href = url;
            link.download = `bao-cao-${type}-${dayjs().format('DDMMYYYY')}.csv`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            toast.success('Xuất báo cáo CSV thành công');
        } catch {
            toast.error('Không thể xuất báo cáo CSV');
        } finally {
            setExporting(false);
        }
    };

    const TABS = [
        { label: 'Báo cáo công việc', icon: <Assignment sx={{ fontSize: 18 }} /> },
        { label: 'Báo cáo SLA', icon: <VerifiedUser sx={{ fontSize: 18 }} /> },
        { label: 'Báo cáo hiệu suất', icon: <Speed sx={{ fontSize: 18 }} /> },
        { label: 'Theo loại công việc', icon: <Assignment sx={{ fontSize: 18 }} /> },
        { label: 'Hỗ trợ & đánh giá', icon: <VerifiedUser sx={{ fontSize: 18 }} /> },
        { label: 'Khối lượng công việc', icon: <Assignment sx={{ fontSize: 18 }} /> },
        { label: 'Hiệu quả theo bộ phận', icon: <Assessment sx={{ fontSize: 18 }} /> },
        { label: 'Phân tích theo thời gian', icon: <CalendarMonth sx={{ fontSize: 18 }} /> },
        { label: 'Tồn đọng & chậm trễ', icon: <Warning sx={{ fontSize: 18 }} /> },
    ];
    const allowedTabIndices = {
        ADMIN: [0, 1, 5, 6, 7, 8],
        DIRECTOR: [0, 1, 2, 3, 4, 5, 6, 7, 8],
        MANAGER: [0, 1, 2, 5, 6, 7, 8],
        STAFF: [0, 2],
        REVIEWER: [0, 2],
    }[user?.role] || [];
    const visibleTabs = TABS
        .map((item, index) => ({
            ...item,
            index,
            label: index === 0 && ['MANAGER', 'STAFF', 'REVIEWER'].includes(user?.role)
                ? user.role === 'MANAGER' ? 'Báo cáo Team' : 'Báo cáo cá nhân'
                : index === 2 && ['STAFF', 'REVIEWER'].includes(user?.role)
                    ? 'Hiệu suất cá nhân'
                    : item.label,
        }))
        .filter((item) => allowedTabIndices.includes(item.index));

    return (
        <Box className="fade-in">
            <style>{`
                @media print {
                    header, nav, aside, .MuiDrawer-root, .no-print { display: none !important; }
                    body { background: #fff !important; }
                    .MuiTabs-root, .MuiAutocomplete-root, .MuiTextField-root { display: none !important; }
                    .MuiCard-root { box-shadow: none !important; border: 1px solid #ddd !important; break-inside: avoid; }
                    .MuiTableContainer-root { overflow: visible !important; }
                }
            `}</style>
            {/* Header */}
            <Box
                className="no-print"
                display="flex"
                justifyContent="space-between"
                alignItems="center"
                mb={3}
                flexWrap="wrap"
                gap={2}
            >
                <Box>
                    <Stack direction="row" alignItems="center" gap={1.5} mb={0.5}>
                        <Box
                            sx={{
                                width: 40,
                                height: 40,
                                borderRadius: 2,
                                background:
                                    'linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)',
                                color: 'white',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Assessment />
                        </Box>
                        <Typography
                            variant="h4"
                            fontWeight={700}
                            sx={{ color: '#0f172a' }}
                        >
                            Báo cáo & Thống kê
                        </Typography>
                    </Stack>
                    <Typography variant="body2" color="textSecondary">
                        Phân tích chuyên sâu về công việc, hiệu suất và SLA
                    </Typography>
                </Box>

                <Stack direction="row" spacing={1.5}>
                    <Button
                        variant="contained"
                        startIcon={<Search />}
                        onClick={fetchReportData}
                        disabled={loading}
                    >
                        Tìm kiếm
                    </Button>
                    <Button
                        variant="outlined"
                        startIcon={<Refresh />}
                        onClick={fetchReportData}
                        disabled={loading}
                        sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                    >
                        Làm mới
                    </Button>

                    {canExport && (
                        <Tooltip title={`Xuất CSV báo cáo ${TABS[tab].label}`}>
                            <Button
                                variant="contained"
                                startIcon={
                                    exporting ? (
                                        <CircularProgress size={18} color="inherit" />
                                    ) : (
                                        <FileDownload />
                                    )
                                }
                                onClick={handleExport}
                                disabled={exporting || loading}
                                sx={{
                                    background:
                                        'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                                    '&:hover': {
                                        background:
                                            'linear-gradient(135deg, #b91c1c 0%, #991b1b 100%)',
                                    },
                                }}
                            >
                                {exporting ? 'Đang xuất...' : 'Xuất CSV'}
                            </Button>
                        </Tooltip>
                    )}
                    {canExport && (
                        <Tooltip title="In báo cáo đang hiển thị">
                            <Button
                                variant="outlined"
                                onClick={() => window.print()}
                                sx={{ borderColor: '#e2e8f0', color: '#475569' }}
                            >
                                In báo cáo
                            </Button>
                        </Tooltip>
                    )}
                </Stack>
            </Box>

            {/* Filter */}
            <ReportFilter
                filters={filters}
                onChange={handleFilterChange}
                onReset={handleResetFilters}
                users={users}
            />

            {/* Tabs */}
            <Card className="no-print" sx={{ mb: 3 }}>
                <Tabs
                    value={tab}
                    onChange={(e, v) => setTab(v)}
                    variant="scrollable"
                    scrollButtons="auto"
                    sx={{
                        px: 2,
                        borderBottom: '1px solid #f1f5f9',
                        '& .MuiTab-root': {
                            textTransform: 'none',
                            fontWeight: 600,
                            minHeight: 60,
                            gap: 1,
                        },
                    }}
                >
                    {visibleTabs.map((t) => (
                        <Tab
                            key={t.index}
                            value={t.index}
                            icon={t.icon}
                            iconPosition="start"
                            label={t.label}
                        />
                    ))}
                </Tabs>
            </Card>

            {/* Content */}
            {loading ? (
                <Card>
                    <Box
                        display="flex"
                        flexDirection="column"
                        alignItems="center"
                        justifyContent="center"
                        py={10}
                    >
                        <CircularProgress size={48} />
                        <Typography variant="body2" color="textSecondary" mt={2}>
                            Đang tải dữ liệu báo cáo...
                        </Typography>
                    </Box>
                </Card>
            ) : (
                <>
                    {tab === 0 && <TaskReportTab data={taskReport} />}
                    {tab === 1 && <SLAReportTab data={slaReport} />}
                    {tab === 2 && <PerformanceReportTab data={performanceReport} />}
                    {tab === 3 && (
                        <Card>
                            <CardContent>
                                <Typography variant="h6" fontWeight={700} mb={2}>Số lượng và kết quả theo loại công việc</Typography>
                                <Grid container spacing={2}>
                                    {Object.entries(taskTypeOutcomeReport || {}).map(([type, metrics]) => (
                                        <Grid item xs={12} md={6} key={type}>
                                            <Card variant="outlined">
                                                <CardContent>
                                                    <Typography variant="subtitle1" fontWeight={700}>
                                                        {TASK_TYPE_CONFIG[type]?.label || type}
                                                    </Typography>
                                                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap my={1}>
                                                        <Chip label={`Tổng: ${metrics.total}`} />
                                                        <Chip label={`Hoàn tất: ${metrics.completed}`} color="success" />
                                                        <Chip label={`Quá hạn: ${metrics.overdue}`} color={metrics.overdue ? 'error' : 'default'} />
                                                    </Stack>
                                                    <Typography variant="body2" color="textSecondary" mb={0.75}>
                                                        Kết quả theo trạng thái
                                                    </Typography>
                                                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                                        {Object.entries(metrics.byStatus || {})
                                                            .filter(([, count]) => count > 0)
                                                            .map(([status, count]) => (
                                                                <Chip
                                                                    key={status}
                                                                    size="small"
                                                                    variant="outlined"
                                                                    label={`${STATUS_CONFIG[status]?.label || status}: ${count}`}
                                                                />
                                                            ))}
                                                        {metrics.total === 0 && (
                                                            <Typography variant="body2" color="textSecondary">
                                                                Chưa có công việc
                                                            </Typography>
                                                        )}
                                                    </Stack>
                                                </CardContent>
                                            </Card>
                                        </Grid>
                                    ))}
                                </Grid>
                            </CardContent>
                        </Card>
                    )}
                    {tab === 4 && (
                        <Card>
                            <CardContent>
                                <Typography variant="h6" fontWeight={700}>Báo cáo ticket hỗ trợ</Typography>
                                <Stack direction="row" spacing={1} my={2}>
                                    <Chip label={`Ticket: ${supportReport?.ticketCount || 0}`} />
                                    <Chip label={`Đánh giá: ${supportReport?.ratingCount || 0}`} />
                                    <Chip label={`Điểm TB: ${Number(supportReport?.averageRating || 0).toFixed(2)} / 5`} />
                                </Stack>
                                <Grid container spacing={2} mb={2}>
                                    {[
                                        ['Đang xử lý', ticketIssueAnalysis?.processingTickets || 0, '#2563eb'],
                                        ['Đã giải quyết', ticketIssueAnalysis?.resolvedTickets || 0, '#059669'],
                                        ['Quá hạn', ticketIssueAnalysis?.overdueTickets || 0, '#dc2626'],
                                        ['Issue đang mở', ticketIssueAnalysis?.openIssues || 0, '#d97706'],
                                        ['Issue đã đóng', ticketIssueAnalysis?.closedIssues || 0, '#64748b'],
                                        ['Bài học đã ghi', ticketIssueAnalysis?.lessonCount || 0, '#7c3aed'],
                                    ].map(([label, value, color]) => (
                                        <Grid item xs={6} md={2} key={label}>
                                            <Card variant="outlined">
                                                <CardContent sx={{ py: '12px !important' }}>
                                                    <Typography variant="caption" color="textSecondary">{label}</Typography>
                                                    <Typography variant="h6" fontWeight={750} color={color}>{value}</Typography>
                                                </CardContent>
                                            </Card>
                                        </Grid>
                                    ))}
                                </Grid>
                                <Typography variant="subtitle2" fontWeight={700} mb={1}>Nguyên nhân Issue thường gặp</Typography>
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={2}>
                                    {Object.entries(ticketIssueAnalysis?.issueCauses || {}).map(([cause, count]) => (
                                        <Chip key={cause} variant="outlined" label={`${cause}: ${count}`} />
                                    ))}
                                    {Object.keys(ticketIssueAnalysis?.issueCauses || {}).length === 0 && (
                                        <Typography variant="body2" color="textSecondary">Chưa ghi nhận nguyên nhân Issue.</Typography>
                                    )}
                                </Stack>
                                <Grid container spacing={2}>
                                    {(supportReport?.byCategory || []).map((item) => (
                                        <Grid item xs={12} sm={6} md={4} key={item.category}>
                                            <Card variant="outlined">
                                                <CardContent>
                                                    <Typography fontWeight={700}>{item.category}</Typography>
                                                    <Typography variant="body2">Ticket: {item.ticketCount}</Typography>
                                                    <Typography variant="body2">
                                                        Điểm: {Number(item.averageRating || 0).toFixed(2)} / 5 ({item.ratingCount} đánh giá)
                                                    </Typography>
                                                </CardContent>
                                            </Card>
                                        </Grid>
                                    ))}
                                </Grid>
                            </CardContent>
                        </Card>
                    )}
                    {tab === 5 && (
                        <Card>
                            <CardContent>
                                <Typography variant="h6" fontWeight={700} mb={2}>
                                    Khối lượng công việc đang được giao
                                </Typography>
                                <ReportTable
                                    rows={workloadReport || []}
                                    columns={[
                                        { key: 'fullName', label: 'Nhân sự' },
                                        {
                                            key: 'role',
                                            label: 'Vai trò',
                                            render: (item) => ({
                                                MANAGER: 'Trưởng bộ phận',
                                                STAFF: 'Nhân viên',
                                                REVIEWER: 'Kiểm tra viên',
                                            }[item.role] || item.role),
                                        },
                                        { key: 'department', label: 'Bộ phận' },
                                        { key: 'activeTaskCount', label: 'Đang làm', align: 'right' },
                                        { key: 'completedTaskCount', label: 'Hoàn thành', align: 'right' },
                                        { key: 'pendingAcceptanceCount', label: 'Chờ xác nhận', align: 'right' },
                                        { key: 'waitingReviewCount', label: 'Chờ kiểm duyệt', align: 'right' },
                                        { key: 'returnedTaskCount', label: 'Bị trả lại', align: 'right' },
                                        { key: 'overdueTaskCount', label: 'Quá hạn', align: 'right' },
                                        {
                                            key: 'onTimeCompletionRate',
                                            label: 'Hoàn thành đúng hạn',
                                            align: 'right',
                                            render: (item) => item.onTimeCompletionRateStatus === 'SUFFICIENT'
                                                ? `${Number(item.onTimeCompletionRate).toFixed(1)}%`
                                                : 'Chưa đủ dữ liệu',
                                        },
                                        {
                                            key: 'averageProcessingHours',
                                            label: 'Xử lý TB',
                                            align: 'right',
                                            render: (item) => `${Number(item.averageProcessingHours || 0).toFixed(1)} giờ`,
                                        },
                                    ]}
                                    emptyMessage="Chưa có công việc đang được giao"
                                    onRowClick={(item) => navigate(`/tasks?assigneeId=${item.userId}`)}
                                />
                            </CardContent>
                        </Card>
                    )}
                    {tab === 6 && (
                        <Card>
                            <CardContent>
                                <Typography variant="h6" fontWeight={700} mb={2}>
                                    Hiệu quả theo bộ phận
                                </Typography>
                                <ReportTable
                                    rows={departmentReport || []}
                                    columns={[
                                        { key: 'department', label: 'Bộ phận' },
                                        { key: 'totalTasks', label: 'Khối lượng', align: 'right' },
                                        { key: 'completionRate', label: 'Tỷ lệ hoàn thành', align: 'right',
                                            render: (item) => `${item.completionRate}%` },
                                        { key: 'overdueRate', label: 'Tỷ lệ quá hạn', align: 'right',
                                            render: (item) => `${item.overdueRate}%` },
                                        { key: 'activeTasks', label: 'Công việc tồn đọng', align: 'right' },
                                        { key: 'waitingReviewTasks', label: 'Chờ kiểm duyệt', align: 'right' },
                                        { key: 'returnedTasks', label: 'Bị trả lại', align: 'right' },
                                        {
                                            key: 'onTimeCompletionRate',
                                            label: 'Đúng hạn',
                                            align: 'right',
                                            render: (item) => item.onTimeCompletionRateStatus === 'SUFFICIENT'
                                                ? `${Number(item.onTimeCompletionRate).toFixed(1)}%`
                                                : 'Chưa đủ dữ liệu',
                                        },
                                        { key: 'supportTasks', label: 'Hỗ trợ', align: 'right' },
                                        { key: 'maintenanceTasks', label: 'Bảo trì', align: 'right' },
                                        { key: 'topArea', label: 'Lĩnh vực phát sinh' },
                                    ]}
                                    emptyMessage="Chưa có dữ liệu theo bộ phận"
                                />
                            </CardContent>
                        </Card>
                    )}
                    {tab === 7 && (
                        <Card>
                            <CardContent>
                                <Typography variant="h6" fontWeight={700} mb={2}>
                                    Phân tích khối lượng và tiến độ theo thời gian
                                </Typography>
                                <ReportTable
                                    rows={timeSeriesReport || []}
                                    columns={[
                                        { key: 'period', label: 'Giai đoạn' },
                                        { key: 'totalTasks', label: 'Khối lượng', align: 'right' },
                                        { key: 'completedTasks', label: 'Hoàn thành', align: 'right' },
                                        { key: 'completionRate', label: 'Tỷ lệ hoàn thành', align: 'right',
                                            render: (item) => `${item.completionRate}%` },
                                        { key: 'overdueTasks', label: 'Quá hạn', align: 'right' },
                                        { key: 'overdueRate', label: 'Tỷ lệ quá hạn', align: 'right',
                                            render: (item) => `${item.overdueRate}%` },
                                        { key: 'activeTasks', label: 'Đang thực hiện', align: 'right' },
                                    ]}
                                    emptyMessage="Chưa có dữ liệu trong giai đoạn đã lọc"
                                />
                            </CardContent>
                        </Card>
                    )}
                    {tab === 8 && (
                        <Card>
                            <CardContent>
                                <Typography variant="h6" fontWeight={700} mb={2}>
                                    Tiến độ, tồn đọng và nguyên nhân chậm trễ
                                </Typography>
                                <Grid container spacing={2} mb={2}>
                                    {[
                                        ['Công việc tồn đọng', progressAnalysis?.backlogCount || 0, '#64748b'],
                                        ['Quá hạn', progressAnalysis?.overdueCount || 0, '#dc2626'],
                                        ['Chờ kiểm duyệt', progressAnalysis?.waitingReviewCount || 0, '#d97706'],
                                        ['Đang tạm dừng', progressAnalysis?.onHoldCount || 0, '#7c3aed'],
                                    ].map(([label, value, color]) => (
                                        <Grid item xs={6} md={3} key={label}>
                                            <Card variant="outlined">
                                                <CardContent>
                                                    <Typography variant="caption" color="textSecondary">{label}</Typography>
                                                    <Typography variant="h5" fontWeight={750} color={color}>{value}</Typography>
                                                </CardContent>
                                            </Card>
                                        </Grid>
                                    ))}
                                </Grid>
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={2}>
                                    <Chip label={`Tổng thời gian tạm dừng: ${Number(progressAnalysis?.pausedHoursTotal || 0).toFixed(1)} giờ`} />
                                    <Chip label={`TB tạm dừng: ${progressAnalysis?.averagePausedHours == null ? 'Chưa đủ dữ liệu' : `${Number(progressAnalysis.averagePausedHours).toFixed(1)} giờ`}`} />
                                    <Chip label={`Xin gia hạn: ${progressAnalysis?.extensionRequestCount || 0}`} />
                                    <Chip label={`Gia hạn được duyệt: ${progressAnalysis?.approvedExtensionCount || 0}`} />
                                </Stack>
                                <Typography variant="subtitle2" fontWeight={700} mb={1}>Nguyên nhân chậm trễ</Typography>
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={2}>
                                    {Object.entries(progressAnalysis?.delayReasons || {}).map(([reason, count]) => (
                                        <Chip key={reason} variant="outlined" label={`${reason}: ${count}`} />
                                    ))}
                                    {Object.keys(progressAnalysis?.delayReasons || {}).length === 0 && (
                                        <Typography variant="body2" color="textSecondary">Chưa ghi nhận nguyên nhân.</Typography>
                                    )}
                                </Stack>
                                <Typography variant="subtitle2" fontWeight={700} mb={1}>Task cần điều phối</Typography>
                                <ReportTable
                                    rows={progressAnalysis?.backlogTasks || []}
                                    columns={[
                                        { key: 'taskCode', label: 'Mã' },
                                        { key: 'title', label: 'Công việc' },
                                        { key: 'assigneeName', label: 'Người phụ trách' },
                                        { key: 'department', label: 'Bộ phận' },
                                        { key: 'dueDate', label: 'Hạn', render: (item) => item.dueDate ? dayjs(item.dueDate).format('DD/MM/YYYY') : '—' },
                                    ]}
                                    emptyMessage="Không có công việc tồn đọng trong phạm vi lọc"
                                    onRowClick={(item) => navigate(`/tasks/${item.taskId}`)}
                                />
                            </CardContent>
                        </Card>
                    )}
                </>
            )}
        </Box>
    );
};

export default ReportDashboard;
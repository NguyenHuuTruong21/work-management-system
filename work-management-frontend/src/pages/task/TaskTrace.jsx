import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Button, Card, CardContent, CircularProgress, Grid, MenuItem,
    Pagination, Paper, Stack, TextField, Typography,
} from '@mui/material';
import { History, Search } from '@mui/icons-material';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { taskApi } from '../../api/taskApi';
import { STATUS_CONFIG } from '../../components/ui/StatusChip';
import TaskTypeChip from '../../components/ui/TaskTypeChip';

const PAGE_SIZE = 20;

const ACTION_LABELS = {
    CREATED: 'Tạo công việc',
    ASSIGNED: 'Phân công người phụ trách',
    REVIEWER_ASSIGNED: 'Phân công kiểm duyệt',
    COLLABORATORS_CHANGED: 'Thay đổi người phối hợp',
    STATUS_CHANGED: 'Chuyển trạng thái',
    REVIEW_STARTED: 'Bắt đầu kiểm duyệt',
    REVIEW_APPROVED: 'Xác nhận đạt',
    APPROVED: 'Phê duyệt cuối',
    REVISION_REQUESTED: 'Yêu cầu chỉnh sửa',
    REJECTED: 'Từ chối',
    EXECUTION_DETAILS_UPDATED: 'Cập nhật tiến độ và kết quả',
    COMMENT_ADDED: 'Thêm bình luận',
    DEADLINE_EXTENSION_REQUESTED: 'Đề xuất gia hạn',
};

const getDateRange = (period, referenceDate, customFrom, customTo) => {
    if (period === 'ALL') return { from: undefined, to: undefined };

    if (period === 'CUSTOM') {
        if (!customFrom || !customTo || dayjs(customFrom).isAfter(dayjs(customTo))) {
            return null;
        }
        return {
            from: dayjs(customFrom).startOf('day').format('YYYY-MM-DDTHH:mm:ss.SSS'),
            to: dayjs(customTo).endOf('day').format('YYYY-MM-DDTHH:mm:ss.SSS'),
        };
    }

    const date = dayjs(referenceDate);
    if (!date.isValid()) return null;
    if (period === 'DAY') {
        return {
            from: date.startOf('day').format('YYYY-MM-DDTHH:mm:ss.SSS'),
            to: date.endOf('day').format('YYYY-MM-DDTHH:mm:ss.SSS'),
        };
    }
    if (period === 'MONTH') {
        return {
            from: date.startOf('month').format('YYYY-MM-DDTHH:mm:ss.SSS'),
            to: date.endOf('month').format('YYYY-MM-DDTHH:mm:ss.SSS'),
        };
    }
    if (period === 'QUARTER') {
        const quarterStartMonth = Math.floor(date.month() / 3) * 3;
        const start = date.month(quarterStartMonth).startOf('month');
        return {
            from: start.format('YYYY-MM-DDTHH:mm:ss.SSS'),
            to: start.add(2, 'month').endOf('month').format('YYYY-MM-DDTHH:mm:ss.SSS'),
        };
    }
    return {
        from: date.startOf('year').format('YYYY-MM-DDTHH:mm:ss.SSS'),
        to: date.endOf('year').format('YYYY-MM-DDTHH:mm:ss.SSS'),
    };
};

const TaskTrace = () => {
    const navigate = useNavigate();
    const [keyword, setKeyword] = useState('');
    const [period, setPeriod] = useState('ALL');
    const [referenceDate, setReferenceDate] = useState(dayjs().format('YYYY-MM-DD'));
    const [customFrom, setCustomFrom] = useState('');
    const [customTo, setCustomTo] = useState('');
    const [filters, setFilters] = useState({ keyword: '' });
    const [page, setPage] = useState(0);
    const [history, setHistory] = useState([]);
    const [totalPages, setTotalPages] = useState(0);
    const [totalElements, setTotalElements] = useState(0);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let active = true;
        setLoading(true);
        taskApi.traceHistory({ ...filters, page, size: PAGE_SIZE })
            .then((response) => {
                if (!active) return;
                const result = response.data.data;
                setHistory(result?.content || []);
                setTotalPages(result?.totalPages || 0);
                setTotalElements(result?.totalElements || 0);
            })
            .catch(() => {
                if (!active) return;
                setHistory([]);
                setTotalPages(0);
                setTotalElements(0);
                toast.error('Không thể tải dữ liệu truy vết công việc');
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [filters, page]);

    const handleSearch = (event) => {
        event.preventDefault();
        const range = getDateRange(period, referenceDate, customFrom, customTo);
        if (!range) {
            toast.error(period === 'CUSTOM'
                ? 'Vui lòng chọn khoảng ngày hợp lệ'
                : 'Ngày tra cứu không hợp lệ');
            return;
        }
        setPage(0);
        setFilters({ keyword: keyword.trim(), ...range });
    };

    return (
        <Box sx={{ p: { xs: 2, md: 3 } }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                <History color="primary" />
                <Box>
                    <Typography variant="h5" fontWeight={700}>Truy vết công việc</Typography>
                </Box>
            </Stack>

            <Card sx={{ mb: 2 }}>
                <CardContent>
                    <Box component="form" onSubmit={handleSearch}>
                        <Grid container spacing={2} alignItems="center">
                            <Grid item xs={12} md={5}>
                                <TextField
                                    fullWidth
                                    label="Mã việc, bộ phận, sản phẩm hoặc người thực hiện"
                                    placeholder="Nhập tên hoặc mã để tìm lại"
                                    value={keyword}
                                    onChange={(event) => setKeyword(event.target.value)}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <TextField
                                    select
                                    fullWidth
                                    label="Khoảng thời gian"
                                    value={period}
                                    onChange={(event) => setPeriod(event.target.value)}
                                >
                                    <MenuItem value="ALL">Tất cả thời gian</MenuItem>
                                    <MenuItem value="DAY">Theo ngày</MenuItem>
                                    <MenuItem value="MONTH">Theo tháng</MenuItem>
                                    <MenuItem value="QUARTER">Theo quý</MenuItem>
                                    <MenuItem value="YEAR">Theo năm</MenuItem>
                                    <MenuItem value="CUSTOM">Tùy chọn khoảng ngày</MenuItem>
                                </TextField>
                            </Grid>
                            {period !== 'ALL' && period !== 'CUSTOM' && (
                                <Grid item xs={12} sm={6} md={2}>
                                    <TextField
                                        fullWidth
                                        type="date"
                                        label={period === 'YEAR' ? 'Chọn ngày trong năm' : 'Ngày tra cứu'}
                                        value={referenceDate}
                                        onChange={(event) => setReferenceDate(event.target.value)}
                                        InputLabelProps={{ shrink: true }}
                                    />
                                </Grid>
                            )}
                            {period === 'CUSTOM' && (
                                <>
                                    <Grid item xs={12} sm={6} md={2}>
                                        <TextField
                                            fullWidth
                                            type="date"
                                            label="Từ ngày"
                                            value={customFrom}
                                            onChange={(event) => setCustomFrom(event.target.value)}
                                            InputLabelProps={{ shrink: true }}
                                        />
                                    </Grid>
                                    <Grid item xs={12} sm={6} md={2}>
                                        <TextField
                                            fullWidth
                                            type="date"
                                            label="Đến ngày"
                                            value={customTo}
                                            onChange={(event) => setCustomTo(event.target.value)}
                                            InputLabelProps={{ shrink: true }}
                                        />
                                    </Grid>
                                </>
                            )}
                            <Grid item xs={12} md="auto">
                                <Button
                                    type="submit"
                                    variant="contained"
                                    startIcon={<Search />}
                                    disabled={loading}
                                >
                                    Truy vết
                                </Button>
                            </Grid>
                        </Grid>
                    </Box>
                </CardContent>
            </Card>

            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="subtitle1" fontWeight={700}>
                    {loading ? 'Đang tìm...' : `${totalElements} hoạt động`}
                </Typography>
                {totalPages > 1 && (
                    <Pagination
                        count={totalPages}
                        page={page + 1}
                        onChange={(event, value) => setPage(value - 1)}
                        color="primary"
                        size="small"
                    />
                )}
            </Stack>

            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                    <CircularProgress />
                </Box>
            ) : history.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
                    <Typography color="text.secondary">
                        Không tìm thấy hoạt động phù hợp với từ khóa hoặc khoảng thời gian đã chọn.
                    </Typography>
                </Paper>
            ) : (
                <Stack spacing={1.5}>
                    {history.map((item) => (
                        <Paper key={item.historyId} variant="outlined" sx={{ p: 2 }}>
                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                justifyContent="space-between"
                                alignItems={{ xs: 'stretch', sm: 'center' }}
                                spacing={1.5}
                            >
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography variant="caption" color="text.secondary">
                                        {dayjs(item.createdAt).format('DD/MM/YYYY HH:mm')}
                                        {' · '}{item.actorName || 'Hệ thống'}
                                    </Typography>
                                    <Typography variant="subtitle2" fontWeight={700}>
                                        {ACTION_LABELS[item.action] || item.action}
                                    </Typography>
                                    <Typography variant="body2">
                                        {item.taskCode ? `${item.taskCode} · ` : ''}{item.taskTitle}
                                    </Typography>
                                    <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" mt={0.5}>
                                        {item.taskType && <TaskTypeChip taskType={item.taskType} />}
                                        {item.parentTaskId && (
                                            <Typography variant="caption" color="primary">
                                                Công việc cha: {item.parentTaskCode || `#${item.parentTaskId}`}
                                                {item.parentTaskTitle ? ` · ${item.parentTaskTitle}` : ''}
                                            </Typography>
                                        )}
                                    </Stack>
                                    <Typography variant="caption" color="text.secondary">
                                        Bộ phận: {item.department || 'Chưa phân loại'}
                                    </Typography>
                                    {item.details && (
                                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                            {item.details}
                                        </Typography>
                                    )}
                                    {(item.previousStatus || item.nextStatus) && (
                                        <Typography variant="caption" display="block" color="text.secondary">
                                            Trạng thái: {STATUS_CONFIG[item.previousStatus]?.label || item.previousStatus || 'Mới tạo'}
                                            {' → '}{STATUS_CONFIG[item.nextStatus]?.label || item.nextStatus || '—'}
                                        </Typography>
                                    )}
                                    {(item.previousStep || item.nextStep) && (
                                        <Typography variant="caption" display="block" color="text.secondary">
                                            Bước: {item.previousStep || 'Bắt đầu'}{' → '}{item.nextStep || '—'}
                                        </Typography>
                                    )}
                                </Box>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    onClick={() => navigate(`/tasks/${item.taskId}`)}
                                    sx={{ flexShrink: 0 }}
                                >
                                    Mở công việc
                                </Button>
                            </Stack>
                        </Paper>
                    ))}
                </Stack>
            )}

            {totalPages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                    <Pagination
                        count={totalPages}
                        page={page + 1}
                        onChange={(event, value) => setPage(value - 1)}
                        color="primary"
                    />
                </Box>
            )}
        </Box>
    );
};

export default TaskTrace;

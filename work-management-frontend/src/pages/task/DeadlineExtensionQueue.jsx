import { useCallback, useEffect, useState } from 'react';
import {
    Autocomplete, Box, Button, Card, CardContent, Chip, CircularProgress,
    Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { Check, Close, OpenInNew, Refresh } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { taskApi } from '../../api/taskApi';
import { departmentApi } from '../../api/departmentApi';
import { userApi } from '../../api/userApi';

const STATUS_OPTIONS = [
    { value: 'PENDING', label: 'Chờ phê duyệt' },
    { value: 'APPROVED', label: 'Đã chấp thuận' },
    { value: 'REJECTED', label: 'Đã từ chối' },
];

const DeadlineExtensionQueue = () => {
    const navigate = useNavigate();
    const [requests, setRequests] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        status: 'PENDING', department: '', assigneeId: '', from: '', to: '',
    });
    const [decisionDialog, setDecisionDialog] = useState({
        open: false, request: null, approved: true, note: '', loading: false,
    });

    const fetchQueue = useCallback(async () => {
        setLoading(true);
        try {
            const params = {
                ...filters,
                assigneeId: filters.assigneeId || undefined,
                from: filters.from ? `${filters.from}T00:00:00` : undefined,
                to: filters.to ? `${filters.to}T23:59:59` : undefined,
            };
            const response = await taskApi.getDeadlineExtensionQueue(params);
            setRequests(response.data.data || []);
        } catch (error) {
            setRequests([]);
            toast.error(error.response?.data?.message || 'Không thể tải hàng đợi gia hạn');
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        fetchQueue();
    }, [fetchQueue]);

    useEffect(() => {
        departmentApi.getAll({ active: true })
            .then((res) => setDepartments(res.data.data || []))
            .catch(() => setDepartments([]));
        userApi.lookup()
            .then((res) => setUsers(res.data.data || []))
            .catch(() => setUsers([]));
    }, []);

    const updateFilter = (name) => (event) => {
        setFilters((current) => ({ ...current, [name]: event.target.value }));
    };

    const handleDecide = async () => {
        const { request, approved, note } = decisionDialog;
        if (!request) return;
        setDecisionDialog((current) => ({ ...current, loading: true }));
        try {
            await taskApi.decideDeadlineExtension(request.id, {
                approved,
                note: note.trim() || null,
            });
            toast.success(approved ? 'Đã chấp thuận gia hạn' : 'Đã từ chối đề xuất gia hạn');
            setDecisionDialog({ open: false, request: null, approved: true, note: '', loading: false });
            fetchQueue();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể xử lý yêu cầu gia hạn');
            setDecisionDialog((current) => ({ ...current, loading: false }));
        }
    };

    const selectedAssignee = users.find((u) => String(u.id) === String(filters.assigneeId)) || null;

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
                    <Typography variant="h4" fontWeight={700}>Yêu cầu gia hạn</Typography>
                    <Typography color="text.secondary">
                        Theo dõi và phê duyệt các đề xuất thay đổi hạn hoàn thành công việc.
                    </Typography>
                </Box>
                <Button variant="outlined" startIcon={<Refresh />} onClick={fetchQueue} disabled={loading}>
                    Làm mới
                </Button>
            </Stack>

            <Card sx={{ mb: 2 }}>
                <CardContent>
                    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} flexWrap="wrap" useFlexGap>
                        <TextField
                            select
                            label="Trạng thái"
                            value={filters.status}
                            onChange={updateFilter('status')}
                            size="small"
                            sx={{ minWidth: 170 }}
                        >
                            {STATUS_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            select
                            label="Bộ phận"
                            value={filters.department}
                            onChange={updateFilter('department')}
                            size="small"
                            sx={{ minWidth: 210 }}
                        >
                            <MenuItem value="">Tất cả bộ phận</MenuItem>
                            {departments.map((dept) => (
                                <MenuItem key={dept.id} value={dept.name}>{dept.name}</MenuItem>
                            ))}
                        </TextField>
                        <Autocomplete
                            size="small"
                            options={users}
                            value={selectedAssignee}
                            onChange={(_, person) => setFilters((current) => ({
                                ...current,
                                assigneeId: person ? String(person.id) : '',
                            }))}
                            getOptionLabel={(option) => `${option.fullName}${option.department ? ` (${option.department})` : ''}`}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            renderInput={(params) => <TextField {...params} label="Người phụ trách" />}
                            sx={{ minWidth: 240 }}
                        />
                        <TextField
                            label="Gửi từ ngày"
                            type="date"
                            value={filters.from}
                            onChange={updateFilter('from')}
                            size="small"
                            slotProps={{ inputLabel: { shrink: true } }}
                        />
                        <TextField
                            label="Đến ngày"
                            type="date"
                            value={filters.to}
                            onChange={updateFilter('to')}
                            size="small"
                            slotProps={{ inputLabel: { shrink: true } }}
                        />
                    </Stack>
                </CardContent>
            </Card>

            <Card>
                <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
                    {loading ? (
                        <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
                    ) : requests.length === 0 ? (
                        <Box py={6} px={3} textAlign="center">
                            <Typography fontWeight={600}>Không có yêu cầu gia hạn</Typography>
                        </Box>
                    ) : (
                        <TableContainer>
                            <Table sx={{ minWidth: 980 }}>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Công việc</TableCell>
                                        <TableCell>Bộ phận</TableCell>
                                        <TableCell>Người yêu cầu</TableCell>
                                        <TableCell>Người phụ trách</TableCell>
                                        <TableCell>Hạn hiện tại / đề xuất</TableCell>
                                        <TableCell>Số ngày</TableCell>
                                        <TableCell>Thời điểm gửi</TableCell>
                                        <TableCell>Trạng thái</TableCell>
                                        <TableCell align="right">Thao tác</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {requests.map((request) => (
                                        <TableRow key={request.id} hover>
                                            <TableCell>
                                                <Typography fontWeight={600}>{request.taskTitle}</Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {request.taskCode || `#${request.taskId}`}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>{request.department || '—'}</TableCell>
                                            <TableCell>{request.requestedByName}</TableCell>
                                            <TableCell>{request.assigneeName || 'Chưa phân công'}</TableCell>
                                            <TableCell>
                                                {request.currentDueDate ? dayjs(request.currentDueDate).format('DD/MM/YYYY') : '—'}
                                                {' → '}
                                                <strong>{dayjs(request.proposedDueDate).format('DD/MM/YYYY')}</strong>
                                            </TableCell>
                                            <TableCell>
                                                <Chip size="small" color="info" variant="outlined" label={`+${request.requestedDays} ngày`} />
                                            </TableCell>
                                            <TableCell>{dayjs(request.createdAt).format('DD/MM/YYYY HH:mm')}</TableCell>
                                            <TableCell>
                                                <Chip
                                                    size="small"
                                                    color={request.status === 'PENDING' ? 'warning' : request.status === 'APPROVED' ? 'success' : 'error'}
                                                    label={request.status === 'PENDING'
                                                        ? 'Chờ phê duyệt'
                                                        : request.status === 'APPROVED' ? 'Đã chấp thuận' : 'Đã từ chối'}
                                                />
                                                {request.submittedAfterDeadline && (
                                                    <Typography variant="caption" display="block" color="warning.main" mt={0.5}>
                                                        Gửi sau hạn
                                                    </Typography>
                                                )}
                                            </TableCell>
                                            <TableCell align="right">
                                                <Stack direction="row" spacing={0.5} justifyContent="flex-end" flexWrap="wrap">
                                                    {request.status === 'PENDING' && (
                                                        <>
                                                            <Button
                                                                size="small"
                                                                color="success"
                                                                variant="contained"
                                                                startIcon={<Check />}
                                                                onClick={() => setDecisionDialog({
                                                                    open: true, request, approved: true, note: '', loading: false,
                                                                })}
                                                            >
                                                                Duyệt
                                                            </Button>
                                                            <Button
                                                                size="small"
                                                                color="error"
                                                                variant="outlined"
                                                                startIcon={<Close />}
                                                                onClick={() => setDecisionDialog({
                                                                    open: true, request, approved: false, note: '', loading: false,
                                                                })}
                                                            >
                                                                Từ chối
                                                            </Button>
                                                        </>
                                                    )}
                                                    <Button
                                                        size="small"
                                                        endIcon={<OpenInNew />}
                                                        onClick={() => navigate(
                                                            `/tasks/${request.taskId}?deadlineExtensionId=${request.id}`,
                                                        )}
                                                    >
                                                        Mở việc
                                                    </Button>
                                                </Stack>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </CardContent>
            </Card>

            <Dialog
                open={decisionDialog.open}
                onClose={() => !decisionDialog.loading && setDecisionDialog({
                    open: false, request: null, approved: true, note: '', loading: false,
                })}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle fontWeight={700}>
                    {decisionDialog.approved ? 'Chấp thuận gia hạn hạn hoàn thành' : 'Từ chối đề xuất gia hạn'}
                </DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary" mb={1.5}>
                        {decisionDialog.request?.taskCode || `#${decisionDialog.request?.taskId}`} · {decisionDialog.request?.taskTitle}
                    </Typography>
                    {decisionDialog.request?.reason && (
                        <Typography variant="body2" sx={{ p: 1.25, mb: 2, bgcolor: '#f8fafc', borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
                            <strong>Lý do đề xuất:</strong> {decisionDialog.request.reason}
                        </Typography>
                    )}
                    <TextField
                        autoFocus
                        fullWidth
                        multiline
                        minRows={3}
                        label={decisionDialog.approved ? 'Ghi chú (không bắt buộc)' : 'Lý do từ chối *'}
                        value={decisionDialog.note}
                        onChange={(event) => setDecisionDialog((current) => ({ ...current, note: event.target.value }))}
                        required={!decisionDialog.approved}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button
                        disabled={decisionDialog.loading}
                        onClick={() => setDecisionDialog({
                            open: false, request: null, approved: true, note: '', loading: false,
                        })}
                    >
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        color={decisionDialog.approved ? 'success' : 'error'}
                        disabled={decisionDialog.loading || (!decisionDialog.approved && !decisionDialog.note.trim())}
                        onClick={handleDecide}
                    >
                        {decisionDialog.loading ? 'Đang xử lý...' : 'Xác nhận'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default DeadlineExtensionQueue;

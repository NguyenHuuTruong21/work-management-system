import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Alert, Autocomplete, Box, Button, Card, CardContent, Checkbox, Chip, CircularProgress,
    Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, Grid, MenuItem,
    Stack, TextField, Typography,
} from '@mui/material';
import { Add, AssignmentLate, CheckCircle, OpenInNew, Schedule, TrendingUp } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { issueApi } from '../../api/issueApi';
import { taskApi } from '../../api/taskApi';
import { userApi } from '../../api/userApi';
import useAuthStore from '../../store/authStore';

const IMPACT_LABELS = {
    LOW: 'Thấp',
    MEDIUM: 'Trung bình',
    HIGH: 'Cao',
    CRITICAL: 'Nghiêm trọng',
};

const STATUS_LABELS = {
    OPEN: 'Mới ghi nhận',
    IN_PROGRESS: 'Đang xử lý',
    RESOLVED: 'Đã khắc phục',
    CLOSED: 'Đã đóng',
    REOPENED: 'Mở lại',
};

const emptyForm = {
    taskId: '',
    title: '',
    description: '',
    assignedToId: '',
    discoveredAt: dayjs().format('YYYY-MM-DDTHH:mm'),
    impactLevel: 'MEDIUM',
    status: 'OPEN',
    rootCause: '',
    relatedProcess: '',
    relatedInformation: '',
    progressImpact: '',
    resultImpact: '',
    correctiveAction: '',
    resolvedAt: '',
    resolutionResult: '',
    evidenceUrl: '',
    lesson: '',
    preventionMeasure: '',
    processImprovement: '',
    applicableScope: '',
};

const IssueManagement = ({ taskId, task, embedded = false }) => {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const canEdit = user?.role !== 'ADMIN';
    const [issues, setIssues] = useState([]);
    const [statistics, setStatistics] = useState(null);
    const [tasks, setTasks] = useState([]);
    const [users, setUsers] = useState([]);
    const [taskSearch, setTaskSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingIssue, setEditingIssue] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [impactFilter, setImpactFilter] = useState('');
    const [lessonsOnly, setLessonsOnly] = useState(false);

    const loadIssues = useCallback(async () => {
        setLoading(true);
        try {
            const issueResponse = taskId
                ? await issueApi.getByTask(taskId)
                : await issueApi.getAll();
            setIssues(issueResponse.data.data || []);
            if (!taskId) {
                const statsResponse = await issueApi.getStatistics();
                setStatistics(statsResponse.data.data);
            } else {
                setStatistics(null);
            }
        } catch {
            toast.error('Không thể tải danh sách vấn đề');
        } finally {
            setLoading(false);
        }
    }, [taskId]);

    useEffect(() => {
        loadIssues();
        userApi.lookup()
            .then((response) => setUsers(response.data.data || []))
            .catch(() => toast.error('Không thể tải danh sách nhân sự'));
    }, [loadIssues]);

    useEffect(() => {
        if (!dialogOpen || taskId) return;
        const timer = setTimeout(() => {
            taskApi.getAll({ page: 0, size: 100, keyword: taskSearch || undefined })
                .then((response) => setTasks(response.data.data?.content || []))
                .catch(() => toast.error('Không thể tải danh sách công việc'));
        }, 250);
        return () => clearTimeout(timer);
    }, [dialogOpen, taskId, taskSearch]);

    const visibleIssues = useMemo(() => issues.filter((issue) => {
        const matchesStatus = !statusFilter || issue.status === statusFilter;
        const matchesImpact = !impactFilter || issue.impactLevel === impactFilter;
        const matchesLesson = !lessonsOnly || Boolean(issue.lesson?.trim() || issue.preventionMeasure?.trim());
        const term = search.trim().toLocaleLowerCase('vi');
        const matchesSearch = !term || [
            issue.title, issue.description, issue.taskTitle, issue.taskCode, issue.rootCause, issue.lesson,
        ].some((value) => value?.toLocaleLowerCase('vi').includes(term));
        return matchesStatus && matchesImpact && matchesLesson && matchesSearch;
    }), [issues, search, statusFilter, impactFilter, lessonsOnly]);

    const openCreate = () => {
        setEditingIssue(null);
        setForm({
            ...emptyForm,
            taskId: taskId ? String(taskId) : '',
            discoveredAt: dayjs().format('YYYY-MM-DDTHH:mm'),
        });
        setTaskSearch('');
        setDialogOpen(true);
    };

    const openEdit = (issue) => {
        setEditingIssue(issue);
        setForm({
            ...emptyForm,
            ...issue,
            taskId: String(issue.taskId),
            assignedToId: issue.assignedToId ? String(issue.assignedToId) : '',
            discoveredAt: issue.discoveredAt ? dayjs(issue.discoveredAt).format('YYYY-MM-DDTHH:mm') : '',
            resolvedAt: issue.resolvedAt ? dayjs(issue.resolvedAt).format('YYYY-MM-DDTHH:mm') : '',
        });
        setTaskSearch(issue.taskTitle || '');
        setDialogOpen(true);
    };

    const setField = (field) => (event) => {
        setForm((current) => ({ ...current, [field]: event.target.value }));
    };

    const saveIssue = async (event) => {
        event.preventDefault();
        setSaving(true);
        const payload = {
            ...form,
            taskId: Number(form.taskId),
            assignedToId: form.assignedToId ? Number(form.assignedToId) : null,
            discoveredAt: form.discoveredAt || null,
            resolvedAt: form.resolvedAt || null,
        };
        try {
            if (editingIssue) {
                await issueApi.update(editingIssue.id, payload);
                toast.success('Đã cập nhật vấn đề và bài học');
            } else {
                await issueApi.create(payload);
                toast.success('Đã ghi nhận vấn đề');
            }
            setDialogOpen(false);
            await loadIssues();
        } catch {
            // The API interceptor displays the server's validation or access message.
        } finally {
            setSaving(false);
        }
    };

    const statCards = [
        { label: 'Tổng vấn đề', value: statistics?.total ?? 0, icon: <AssignmentLate />, color: '#2563eb' },
        { label: 'Mới ghi nhận', value: statistics?.open ?? 0, icon: <Schedule />, color: '#d97706' },
        { label: 'Đang xử lý', value: statistics?.inProgress ?? 0, icon: <TrendingUp />, color: '#7c3aed' },
        { label: 'Đã khắc phục', value: statistics?.resolved ?? 0, icon: <CheckCircle />, color: '#059669' },
    ];

    return (
        <Box>
            {!embedded && <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'stretch', sm: 'center' }}
                spacing={2}
                mb={3}
            >
                <Box>
                    <Typography variant="h4" fontWeight={700}>Vấn đề &amp; bài học kinh nghiệm</Typography>
                    <Typography color="text.secondary" mt={0.5}>
                        Ghi nhận nguyên nhân, khắc phục và kinh nghiệm để cải thiện công việc.
                    </Typography>
                </Box>
                {canEdit && (
                    <Button variant="contained" startIcon={<Add />} onClick={openCreate}>
                        Ghi nhận vấn đề
                    </Button>
                )}
            </Stack>}

            {!embedded && <Grid container spacing={2} mb={3}>
                {statCards.map((card) => (
                    <Grid item xs={6} md={3} key={card.label}>
                        <Card variant="outlined" sx={{ height: '100%' }}>
                            <CardContent>
                                <Stack direction="row" justifyContent="space-between" alignItems="center">
                                    <Box>
                                        <Typography variant="body2" color="text.secondary">{card.label}</Typography>
                                        <Typography variant="h4" fontWeight={700} mt={1}>{card.value}</Typography>
                                    </Box>
                                    <Box sx={{ color: card.color, display: 'flex' }}>{card.icon}</Box>
                                </Stack>
                            </CardContent>
                        </Card>
                    </Grid>
                ))}
            </Grid>}

            {!embedded && <Grid container spacing={2} mb={3}>
                <Grid item xs={12} md={4}>
                    <Card variant="outlined" sx={{ height: '100%' }}>
                        <CardContent>
                            <Typography variant="subtitle1" fontWeight={700} mb={1}>
                                Thời gian xử lý trung bình
                            </Typography>
                            <Typography variant="h4" color="primary.main" fontWeight={700}>
                                {statistics?.averageResolutionHours ?? 0} giờ
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} md={4}>
                    <Card variant="outlined" sx={{ height: '100%' }}>
                        <CardContent>
                            <Typography variant="subtitle1" fontWeight={700} mb={1}>Nguyên nhân phổ biến</Typography>
                            {statistics?.frequentCauses?.length
                                ? statistics.frequentCauses.map((cause) => (
                                    <Chip key={cause} label={cause} size="small" sx={{ mr: 0.75, mb: 0.75 }} />
                                ))
                                : <Typography variant="body2" color="text.secondary">Chưa có dữ liệu</Typography>}
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} md={4}>
                    <Card variant="outlined" sx={{ height: '100%' }}>
                        <CardContent>
                            <Typography variant="subtitle1" fontWeight={700} mb={1}>Biện pháp đã áp dụng</Typography>
                            {statistics?.appliedCorrectiveActions?.length
                                ? statistics.appliedCorrectiveActions.map((action) => (
                                    <Chip key={action} label={action} size="small" sx={{ mr: 0.75, mb: 0.75 }} />
                                ))
                                : <Typography variant="body2" color="text.secondary">Chưa có dữ liệu</Typography>}
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>}

            {!embedded && <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} mb={2} alignItems={{ md: 'center' }}>
                <TextField
                    label="Tìm vấn đề, công việc, nguyên nhân hoặc bài học"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    fullWidth
                />
                <TextField
                    select
                    label="Trạng thái"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    sx={{ minWidth: { md: 185 } }}
                >
                    <MenuItem value="">Tất cả trạng thái</MenuItem>
                    {Object.entries(STATUS_LABELS).map(([value, label]) => (
                        <MenuItem key={value} value={value}>{label}</MenuItem>
                    ))}
                </TextField>
                <TextField
                    select
                    label="Mức độ ảnh hưởng"
                    value={impactFilter}
                    onChange={(event) => setImpactFilter(event.target.value)}
                    sx={{ minWidth: { md: 185 } }}
                >
                    <MenuItem value="">Tất cả mức độ</MenuItem>
                    {Object.entries(IMPACT_LABELS).map(([value, label]) => (
                        <MenuItem key={value} value={value}>{label}</MenuItem>
                    ))}
                </TextField>
                <FormControlLabel
                    control={(
                        <Checkbox
                            checked={lessonsOnly}
                            onChange={(event) => setLessonsOnly(event.target.checked)}
                        />
                    )}
                    label="Có bài học"
                    sx={{ flexShrink: 0 }}
                />
            </Stack>}

            {embedded && canEdit && (
                <Stack direction="row" justifyContent="flex-end" mb={2}>
                    <Button variant="contained" startIcon={<Add />} onClick={openCreate}>
                        Báo vấn đề
                    </Button>
                </Stack>
            )}

            {loading ? (
                <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
            ) : visibleIssues.length === 0 ? (
                <Alert severity="info">
                    {issues.length ? 'Không tìm thấy vấn đề phù hợp.' : 'Chưa có vấn đề nào được ghi nhận.'}
                </Alert>
            ) : (
                <Stack spacing={2}>
                    {visibleIssues.map((issue) => (
                        <Card key={issue.id} variant="outlined">
                            <CardContent>
                                <Stack
                                    direction={{ xs: 'column', sm: 'row' }}
                                    justifyContent="space-between"
                                    alignItems={{ xs: 'stretch', sm: 'flex-start' }}
                                    spacing={1}
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" mb={0.75}>
                                            <Typography variant="h6" fontWeight={700}>{issue.title}</Typography>
                                            <Chip label={STATUS_LABELS[issue.status] || issue.status} size="small" />
                                            <Chip
                                                label={`Ảnh hưởng: ${IMPACT_LABELS[issue.impactLevel] || issue.impactLevel}`}
                                                size="small"
                                                color={issue.impactLevel === 'CRITICAL' || issue.impactLevel === 'HIGH'
                                                    ? 'error' : 'default'}
                                                variant="outlined"
                                            />
                                        </Stack>
                                        <Typography variant="body2" color="text.secondary">
                                            {!embedded && issue.taskId ? (
                                                <Button
                                                    size="small"
                                                    endIcon={<OpenInNew sx={{ fontSize: 14 }} />}
                                                    onClick={() => navigate(`/tasks/${issue.taskId}`)}
                                                    sx={{ p: 0, minWidth: 0, textTransform: 'none', mr: 1, verticalAlign: 'baseline' }}
                                                >
                                                    {issue.taskCode ? `${issue.taskCode} · ` : ''}{issue.taskTitle}
                                                </Button>
                                            ) : (
                                                `${issue.taskCode ? `${issue.taskCode} · ` : ''}${issue.taskTitle}`
                                            )}
                                            {' · '}Phát hiện bởi {issue.reportedByName || '—'}
                                            {' · '}{issue.discoveredAt ? dayjs(issue.discoveredAt).format('DD/MM/YYYY HH:mm') : '—'}
                                        </Typography>
                                    </Box>
                                    {canEdit && (
                                        <Button size="small" onClick={() => openEdit(issue)}>Cập nhật</Button>
                                    )}
                                </Stack>

                                <Typography sx={{ mt: 2, whiteSpace: 'pre-wrap' }}>{issue.description}</Typography>
                                <Grid container spacing={2} mt={0.5}>
                                    {issue.rootCause && (
                                        <Grid item xs={12} md={6}>
                                            <Typography variant="subtitle2">Nguyên nhân</Typography>
                                            <Typography variant="body2" color="text.secondary">{issue.rootCause}</Typography>
                                        </Grid>
                                    )}
                                    {issue.correctiveAction && (
                                        <Grid item xs={12} md={6}>
                                            <Typography variant="subtitle2">Biện pháp khắc phục</Typography>
                                            <Typography variant="body2" color="text.secondary">{issue.correctiveAction}</Typography>
                                        </Grid>
                                    )}
                                    {issue.lesson && (
                                        <Grid item xs={12} md={6}>
                                            <Typography variant="subtitle2">Bài học kinh nghiệm</Typography>
                                            <Typography variant="body2" color="text.secondary">{issue.lesson}</Typography>
                                        </Grid>
                                    )}
                                    {issue.preventionMeasure && (
                                        <Grid item xs={12} md={6}>
                                            <Typography variant="subtitle2">Biện pháp phòng tránh</Typography>
                                            <Typography variant="body2" color="text.secondary">{issue.preventionMeasure}</Typography>
                                        </Grid>
                                    )}
                                </Grid>
                                {issue.assignedToName && (
                                    <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                                        Chịu trách nhiệm khắc phục: {issue.assignedToName}
                                    </Typography>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </Stack>
            )}

            <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} fullWidth maxWidth="md">
                <Box component="form" onSubmit={saveIssue}>
                    <DialogTitle>{editingIssue ? 'Cập nhật vấn đề & bài học' : 'Ghi nhận vấn đề phát sinh'}</DialogTitle>
                    <DialogContent dividers>
                        <Stack spacing={2.25} pt={0.5}>
                            {taskId ? (
                                <Alert severity="info">
                                    Công việc: {task?.code ? `${task.code} · ` : ''}{task?.title || `#${taskId}`}
                                </Alert>
                            ) : <Autocomplete
                                options={tasks}
                                value={tasks.find((task) => String(task.id) === String(form.taskId)) || null}
                                inputValue={taskSearch}
                                onInputChange={(_, value) => setTaskSearch(value)}
                                onChange={(_, task) => setForm((current) => ({ ...current, taskId: task ? String(task.id) : '' }))}
                                getOptionLabel={(task) => `${task.code ? `${task.code} · ` : ''}${task.title || ''}`}
                                isOptionEqualToValue={(option, value) => option.id === value.id}
                                renderInput={(params) => (
                                    <TextField {...params} label="Công việc liên quan" required />
                                )}
                                disabled={Boolean(editingIssue)}
                            />}
                            <Grid container spacing={2}>
                                <Grid item xs={12} md={8}>
                                    <TextField label="Tiêu đề vấn đề" value={form.title} onChange={setField('title')} required fullWidth />
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    <TextField
                                        label="Thời điểm phát sinh"
                                        type="datetime-local"
                                        value={form.discoveredAt}
                                        onChange={setField('discoveredAt')}
                                        InputLabelProps={{ shrink: true }}
                                        fullWidth
                                    />
                                </Grid>
                                <Grid item xs={12}>
                                    <TextField
                                        label="Nội dung vấn đề"
                                        value={form.description}
                                        onChange={setField('description')}
                                        multiline
                                        minRows={2}
                                        required
                                        fullWidth
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField select label="Mức độ ảnh hưởng" value={form.impactLevel} onChange={setField('impactLevel')} fullWidth>
                                        {Object.entries(IMPACT_LABELS).map(([value, label]) => (
                                            <MenuItem key={value} value={value}>{label}</MenuItem>
                                        ))}
                                    </TextField>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField select label="Trạng thái xử lý" value={form.status} onChange={setField('status')} fullWidth>
                                        {Object.entries(STATUS_LABELS).map(([value, label]) => (
                                            <MenuItem key={value} value={value}>{label}</MenuItem>
                                        ))}
                                    </TextField>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        select
                                        label="Người chịu trách nhiệm khắc phục"
                                        value={form.assignedToId}
                                        onChange={setField('assignedToId')}
                                        fullWidth
                                    >
                                        <MenuItem value="">Chưa phân công</MenuItem>
                                        {users.map((person) => (
                                            <MenuItem key={person.id} value={String(person.id)}>{person.fullName}</MenuItem>
                                        ))}
                                    </TextField>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField label="Bộ phận / bước xử lý liên quan" value={form.relatedProcess} onChange={setField('relatedProcess')} fullWidth />
                                </Grid>
                                <Grid item xs={12}>
                                    <TextField label="Tài liệu / thông tin liên quan" value={form.relatedInformation} onChange={setField('relatedInformation')} multiline minRows={2} fullWidth />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField label="Ảnh hưởng đến tiến độ" value={form.progressImpact} onChange={setField('progressImpact')} multiline minRows={2} fullWidth />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField label="Ảnh hưởng đến kết quả" value={form.resultImpact} onChange={setField('resultImpact')} multiline minRows={2} fullWidth />
                                </Grid>
                            </Grid>

                            <Divider><Chip label="Phân tích & khắc phục" size="small" /></Divider>
                            <Grid container spacing={2}>
                                <Grid item xs={12}>
                                    <TextField label="Nguyên nhân phát sinh" value={form.rootCause} onChange={setField('rootCause')} multiline minRows={2} fullWidth />
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <TextField label="Cách xử lý / biện pháp khắc phục" value={form.correctiveAction} onChange={setField('correctiveAction')} multiline minRows={2} fullWidth />
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <TextField
                                        label="Kết quả sau khắc phục"
                                        value={form.resolutionResult}
                                        onChange={setField('resolutionResult')}
                                        multiline
                                        minRows={2}
                                        required={form.status === 'CLOSED'}
                                        fullWidth
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        label="Thời gian xử lý xong"
                                        type="datetime-local"
                                        value={form.resolvedAt}
                                        onChange={setField('resolvedAt')}
                                        InputLabelProps={{ shrink: true }}
                                        fullWidth
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField label="Đường dẫn tài liệu minh chứng" value={form.evidenceUrl} onChange={setField('evidenceUrl')} fullWidth />
                                </Grid>
                            </Grid>

                            <Divider><Chip label="Bài học kinh nghiệm" size="small" /></Divider>
                            <Grid container spacing={2}>
                                <Grid item xs={12}>
                                    <TextField label="Bài học rút ra" value={form.lesson} onChange={setField('lesson')} multiline minRows={2} fullWidth />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField label="Biện pháp phòng tránh" value={form.preventionMeasure} onChange={setField('preventionMeasure')} multiline minRows={2} fullWidth />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField label="Đề xuất cải thiện quy trình" value={form.processImprovement} onChange={setField('processImprovement')} multiline minRows={2} fullWidth />
                                </Grid>
                                <Grid item xs={12}>
                                    <TextField label="Phạm vi công việc có thể áp dụng" value={form.applicableScope} onChange={setField('applicableScope')} multiline minRows={2} fullWidth />
                                </Grid>
                            </Grid>
                        </Stack>
                    </DialogContent>
                    <DialogActions sx={{ px: 3, py: 2 }}>
                        <Button onClick={() => setDialogOpen(false)} disabled={saving}>Hủy</Button>
                        <Button type="submit" variant="contained" disabled={saving || !form.taskId}>
                            {saving ? 'Đang lưu...' : 'Lưu thông tin'}
                        </Button>
                    </DialogActions>
                </Box>
            </Dialog>
        </Box>
    );
};

export default IssueManagement;

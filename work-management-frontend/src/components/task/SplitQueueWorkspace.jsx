import { useCallback, useEffect, useMemo, useState } from 'react';
import { Box, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { attachmentApi } from '../../api/attachmentApi';
import { taskApi } from '../../api/taskApi';
import TaskQcSplitPane from './TaskQcSplitPane';
import TaskReviewQueueDialogs from './TaskReviewQueueDialogs';
import TaskReviewQueueList from './TaskReviewQueueList';
import TaskReviewQueueToolbar from './TaskReviewQueueToolbar';
import {
    EMPTY_QUEUE_FILTERS,
    filterAndSortQueueTasks,
    getQueueFilterOptions,
} from '../../utils/reviewQueue';

const SplitQueueWorkspace = ({
    mode = 'reviewer',
    title,
    subtitle,
    listTitle,
    emptyTitle,
    emptySubtitle,
    actionButtonLabel = 'Xem xét',
    infoBanner = null,
    extraActions = null,
    showReviewNote = false,
}) => {
    const navigate = useNavigate();
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState('split');
    const [filters, setFilters] = useState(EMPTY_QUEUE_FILTERS);
    const [sort, setSort] = useState({ field: 'attention', direction: 'desc' });
    const [selectedTaskId, setSelectedTaskId] = useState('');
    const [detailState, setDetailState] = useState({
        task: null,
        attachments: [],
        history: [],
        loading: false,
    });
    const [isDirty, setIsDirty] = useState(false);
    const [discardTarget, setDiscardTarget] = useState(null);
    const [decision, setDecision] = useState({ action: null, type: mode, note: '' });
    const [actionLoading, setActionLoading] = useState(false);

    const fetchQueue = useCallback(async () => {
        setLoading(true);
        try {
            const response = await taskApi.getReviewQueue();
            setTasks(response.data.data || []);
        } catch (error) {
            setTasks([]);
            toast.error(error.response?.data?.message || 'Không thể tải danh sách hồ sơ');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchQueue();
    }, [fetchQueue]);

    const options = useMemo(() => getQueueFilterOptions(tasks), [tasks]);
    const visibleTasks = useMemo(
        () => filterAndSortQueueTasks(tasks, filters, sort),
        [tasks, filters, sort],
    );

    useEffect(() => {
        if (visibleTasks.length === 0) {
            setSelectedTaskId('');
            return;
        }
        const stillVisible = visibleTasks.some((item) => String(item.id) === String(selectedTaskId));
        if (!stillVisible) {
            setSelectedTaskId(String(visibleTasks[0].id));
        }
    }, [visibleTasks, selectedTaskId]);

    const loadSelectedDetail = useCallback(async (taskId) => {
        if (!taskId) {
            setDetailState({ task: null, attachments: [], history: [], loading: false });
            return;
        }
        setDetailState((current) => ({ ...current, loading: true }));
        try {
            const [taskRes, attachmentsRes, historyRes] = await Promise.all([
                taskApi.getById(taskId),
                attachmentApi.getByTask(taskId),
                taskApi.getHistory(taskId),
            ]);
            setDetailState({
                task: taskRes.data.data || null,
                attachments: attachmentsRes.data.data || [],
                history: historyRes.data.data || [],
                loading: false,
            });
        } catch (error) {
            setDetailState((current) => ({ ...current, loading: false }));
            toast.error(error.response?.data?.message || 'Không thể tải chi tiết hồ sơ');
        }
    }, []);

    useEffect(() => {
        if (view !== 'split' || !selectedTaskId) return;
        let active = true;
        setDetailState((current) => ({ ...current, loading: true }));
        Promise.all([
            taskApi.getById(selectedTaskId),
            attachmentApi.getByTask(selectedTaskId),
            taskApi.getHistory(selectedTaskId),
        ])
            .then(([taskRes, attachmentsRes, historyRes]) => {
                if (!active) return;
                setDetailState({
                    task: taskRes.data.data || null,
                    attachments: attachmentsRes.data.data || [],
                    history: historyRes.data.data || [],
                    loading: false,
                });
            })
            .catch((error) => {
                if (!active) return;
                setDetailState((current) => ({ ...current, loading: false }));
                toast.error(error.response?.data?.message || 'Không thể tải chi tiết hồ sơ');
            });
        return () => {
            active = false;
        };
    }, [view, selectedTaskId]);

    const handleFilterChange = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value }));
    };

    const handleSort = (field) => {
        setSort((current) => ({
            field,
            direction: current.field === field && current.direction === 'desc' ? 'asc' : 'desc',
        }));
    };

    const handleSelectTask = (taskId) => {
        const nextId = String(taskId);
        if (nextId === String(selectedTaskId) && view === 'split') return;
        if (isDirty) {
            setDiscardTarget({ taskId: nextId });
            return;
        }
        setSelectedTaskId(nextId);
        if (view !== 'split') setView('split');
    };

    const handleViewChange = (nextView) => {
        if (nextView === view) return;
        if (isDirty) {
            setDiscardTarget({ view: nextView });
            return;
        }
        setView(nextView);
    };

    const handleConfirmDiscard = () => {
        if (!discardTarget) return;
        setIsDirty(false);
        if (discardTarget.view) {
            setView(discardTarget.view);
        }
        if (discardTarget.taskId) {
            setSelectedTaskId(discardTarget.taskId);
            setView('split');
        }
        setDiscardTarget(null);
    };

    const refreshAfterAction = async (taskId) => {
        setIsDirty(false);
        await fetchQueue();
        if (taskId) {
            await loadSelectedDetail(taskId);
        }
    };

    const handleAcceptReviewer = async () => {
        if (!detailState.task) return;
        setActionLoading(true);
        try {
            await taskApi.respondToReviewerAssignment(detailState.task.id, { accepted: true });
            toast.success('Đã tiếp nhận nhiệm vụ kiểm duyệt');
            await refreshAfterAction(detailState.task.id);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể tiếp nhận nhiệm vụ kiểm duyệt');
        } finally {
            setActionLoading(false);
        }
    };

    const handleStartReview = async () => {
        if (!detailState.task) return;
        setActionLoading(true);
        try {
            await taskApi.startReview(detailState.task.id);
            toast.success('Đã bắt đầu kiểm duyệt công việc');
            await refreshAfterAction(detailState.task.id);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể bắt đầu kiểm duyệt');
        } finally {
            setActionLoading(false);
        }
    };

    const handleConfirmDecision = async () => {
        const currentTask = detailState.task;
        if (!currentTask || !decision.action) return;
        setActionLoading(true);
        try {
            if (mode === 'director') {
                if (decision.action === 'approve') {
                    await taskApi.approve(currentTask.id, { note: decision.note });
                    toast.success('Ban Giám đốc đã phê duyệt công việc');
                } else if (decision.action === 'return') {
                    await taskApi.returnTask(currentTask.id, { note: decision.note });
                    toast.success('Đã trả công việc để chỉnh sửa');
                } else {
                    await taskApi.reject(currentTask.id, { note: decision.note });
                    toast.success('Ban Giám đốc đã từ chối công việc');
                }
            } else if (decision.action === 'approve') {
                await taskApi.reviewApprove(currentTask.id, { note: decision.note });
                toast.success('Đã xác nhận đạt yêu cầu');
            } else if (decision.action === 'redo') {
                await taskApi.returnForExecution(currentTask.id, { note: decision.note });
                toast.success('Đã trả công việc về thực hiện lại');
            } else {
                await taskApi.reject(currentTask.id, { note: decision.note });
                toast.success('Đã gửi yêu cầu chỉnh sửa');
            }
            setDecision({ action: null, type: mode, note: '' });
            await refreshAfterAction(currentTask.id);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể xử lý quyết định');
        } finally {
            setActionLoading(false);
        }
    };

    const activeTask = detailState.task;
    const isSupport = activeTask?.taskType === 'SUPPORT';
    const reviewerAccepted = activeTask?.reviewerAssignmentResponseStatus === 'ACCEPTED';
    const canAcceptReviewer = mode === 'reviewer'
        && Boolean(activeTask)
        && activeTask.reviewerAssignmentResponseStatus === 'PENDING';
    const canStartReview = mode === 'reviewer'
        && Boolean(activeTask)
        && reviewerAccepted
        && !isSupport
        && activeTask.status === 'PENDING_REVIEW';
    const canReviewerDecision = mode === 'reviewer'
        && Boolean(activeTask)
        && reviewerAccepted
        && ['IN_REVIEW', 'REVIEW'].includes(activeTask.status);
    const canDirectorDecision = mode === 'director'
        && Boolean(activeTask)
        && Boolean(activeTask.requiresApproval)
        && activeTask.status === 'PENDING_APPROVAL';

    return (
        <Box className="fade-in">
            <TaskReviewQueueToolbar
                title={title}
                subtitle={subtitle}
                extraActions={extraActions}
                view={view}
                onViewChange={handleViewChange}
                filters={filters}
                onFilterChange={handleFilterChange}
                sort={sort}
                onSortChange={handleSort}
                onSortDirectionChange={() => setSort((current) => ({
                    ...current,
                    direction: current.direction === 'asc' ? 'desc' : 'asc',
                }))}
                options={options}
                loading={loading}
                onRefresh={fetchQueue}
            />

            {infoBanner}

            {view === 'table' ? (
                <TaskReviewQueueList
                    listTitle={listTitle}
                    emptyTitle={emptyTitle}
                    emptySubtitle={emptySubtitle}
                    actionButtonLabel={actionButtonLabel}
                    showReviewNote={showReviewNote}
                    view="table"
                    tasks={visibleTasks}
                    loading={loading}
                    hasAssignedTasks={tasks.length > 0}
                    selectedTaskId={selectedTaskId}
                    onSelect={handleSelectTask}
                    onOpenTask={handleSelectTask}
                    sort={sort}
                    onSort={handleSort}
                />
            ) : (
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', lg: '340px minmax(0, 1fr)' },
                        gap: 2,
                        alignItems: 'start',
                    }}
                >
                    <TaskReviewQueueList
                        listTitle={listTitle}
                        emptyTitle={emptyTitle}
                        emptySubtitle={emptySubtitle}
                        actionButtonLabel={actionButtonLabel}
                        showReviewNote={showReviewNote}
                        view="split"
                        tasks={visibleTasks}
                        loading={loading}
                        hasAssignedTasks={tasks.length > 0}
                        selectedTaskId={selectedTaskId}
                        onSelect={handleSelectTask}
                        onOpenTask={(taskId) => navigate(`/tasks/${taskId}`)}
                        sort={sort}
                        onSort={handleSort}
                    />

                    <Box sx={{ minWidth: 0 }}>
                        {visibleTasks.length === 0 ? (
                            <Card variant="outlined">
                                <CardContent sx={{ textAlign: 'center', py: 8 }}>
                                    <Typography fontWeight={700}>
                                        {tasks.length > 0 ? 'Không có hồ sơ phù hợp bộ lọc' : emptyTitle}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary" mt={0.5}>
                                        {emptySubtitle}
                                    </Typography>
                                </CardContent>
                            </Card>
                        ) : detailState.loading && !activeTask ? (
                            <Card variant="outlined">
                                <Box display="flex" justifyContent="center" py={8}>
                                    <CircularProgress />
                                </Box>
                            </Card>
                        ) : activeTask ? (
                            <TaskQcSplitPane
                                task={activeTask}
                                attachments={detailState.attachments}
                                history={detailState.history}
                                canAcceptReviewer={canAcceptReviewer}
                                canStartReview={canStartReview}
                                canReviewerDecision={canReviewerDecision}
                                canDirectorDecision={canDirectorDecision}
                                onAcceptReviewer={handleAcceptReviewer}
                                onStartReview={handleStartReview}
                                onOpenDecision={(action, type, note) => setDecision({ action, type, note })}
                                onOpenDetail={(taskId) => navigate(`/tasks/${taskId}`)}
                                onDirtyChange={setIsDirty}
                                actionLoading={actionLoading}
                            />
                        ) : null}
                    </Box>
                </Box>
            )}

            <TaskReviewQueueDialogs
                decision={decision}
                task={activeTask}
                loading={actionLoading}
                onNoteChange={(note) => setDecision((current) => ({ ...current, note }))}
                onCancelDecision={() => setDecision({ action: null, type: mode, note: '' })}
                onConfirmDecision={handleConfirmDecision}
                discardTarget={discardTarget}
                onCancelDiscard={() => setDiscardTarget(null)}
                onConfirmDiscard={handleConfirmDiscard}
            />
        </Box>
    );
};

export default SplitQueueWorkspace;

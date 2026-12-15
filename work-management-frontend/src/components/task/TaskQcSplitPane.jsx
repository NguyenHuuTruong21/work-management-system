import { useEffect, useMemo, useState } from 'react';
import {
    Alert, Box, Button, ButtonGroup, Card, CardContent, Chip, Divider,
    FormControl, InputLabel, LinearProgress, MenuItem, Select, Stack,
    Tab, Tabs, TextField, Typography,
} from '@mui/material';
import {
    CheckCircle, Description, Download,
    FactCheck, History as HistoryIcon, OpenInNew, Visibility,
} from '@mui/icons-material';
import dayjs from 'dayjs';
import PriorityChip from '../ui/PriorityChip';
import StatusChip, { isTerminalTaskStatus } from '../ui/StatusChip';
import TaskTypeChip from '../ui/TaskTypeChip';
import FilePreviewBox, { getPreviewKind, renderPreviewFileIcon } from './FilePreviewBox';
import { getAssetUrl } from '../../utils/url';

const QC_CRITERIA = {
    SUPPORT: [
        'Yêu cầu hỗ trợ đã được xử lý',
        'Người yêu cầu có thể sử dụng lại dịch vụ',
        'Kết quả xử lý đã được ghi nhận',
    ],
    DOCUMENT: [
        'Đúng nội dung yêu cầu',
        'Đầy đủ thành phần và thông tin tham chiếu',
        'Đúng định dạng',
        'Chất lượng tệp đáp ứng yêu cầu',
    ],
    MAINTENANCE: [
        'Thiết bị hoạt động ổn định',
        'Lỗi đã được khắc phục',
        'Có kết quả kiểm tra',
    ],
    DEFAULT: [
        'Nội dung đáp ứng yêu cầu',
        'Đầy đủ tài liệu bàn giao',
        'Định dạng và chất lượng đầu ra đạt yêu cầu',
    ],
};

const getCriteria = (taskType) => {
    if (taskType === 'SUPPORT') return QC_CRITERIA.SUPPORT;
    if (taskType === 'DOCUMENT_PROCESSING') return QC_CRITERIA.DOCUMENT;
    if (taskType === 'MAINTENANCE') return QC_CRITERIA.MAINTENANCE;
    return QC_CRITERIA.DEFAULT;
};

const ATTACHMENT_TYPE_LABELS = {
    OUTPUT: 'Kết quả đầu ra',
    INPUT: 'Tài liệu đầu vào',
    OTHER: 'Tài liệu bổ sung',
};

const formatFileSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const TaskQcSplitPane = ({
    task,
    attachments = [],
    history = [],
    canAcceptReviewer = false,
    canStartReview = false,
    canReviewerDecision = false,
    canDirectorDecision = false,
    onAcceptReviewer,
    onStartReview,
    onOpenDecision,
    onOpenDetail,
    onDirtyChange,
    actionLoading = false,
}) => {
    const criteria = useMemo(() => getCriteria(task.taskType), [task.taskType]);
    const [checks, setChecks] = useState({});
    const [comment, setComment] = useState('');
    const [returnCategory, setReturnCategory] = useState('Cần chỉnh sửa các tiêu chí');
    const [relatedFilter, setRelatedFilter] = useState('CURRENT');

    const outputFiles = useMemo(
        () => attachments
            .filter((item) => (item.attachmentType || 'OTHER') === 'OUTPUT')
            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)),
        [attachments],
    );
    const inputFiles = useMemo(
        () => attachments.filter((item) => (item.attachmentType || 'OTHER') === 'INPUT'),
        [attachments],
    );
    const otherFiles = useMemo(
        () => attachments.filter((item) => (item.attachmentType || 'OTHER') === 'OTHER'),
        [attachments],
    );
    const orderedFiles = useMemo(
        () => [...outputFiles, ...inputFiles, ...otherFiles],
        [outputFiles, inputFiles, otherFiles],
    );

    const [selectedPreviewId, setSelectedPreviewId] = useState('SUMMARY');

    useEffect(() => {
        setChecks({});
        setComment('');
        setReturnCategory('Cần chỉnh sửa các tiêu chí');
        const defaultFile = outputFiles[0] || inputFiles[0] || otherFiles[0];
        setSelectedPreviewId(defaultFile ? String(defaultFile.id) : 'SUMMARY');
        onDirtyChange?.(false);
    }, [task.id, task.status]);

    useEffect(() => {
        if (selectedPreviewId === 'SUMMARY') return;
        const stillExists = orderedFiles.some((item) => String(item.id) === String(selectedPreviewId));
        if (!stillExists) {
            const nextFile = orderedFiles[0];
            setSelectedPreviewId(nextFile ? String(nextFile.id) : 'SUMMARY');
        }
    }, [orderedFiles, selectedPreviewId]);

    const updateChecks = (criterion, value) => {
        setChecks((current) => {
            const next = { ...current, [criterion]: value };
            onDirtyChange?.(Object.keys(next).length > 0 || Boolean(comment.trim()));
            return next;
        });
    };

    const updateComment = (value) => {
        setComment(value);
        onDirtyChange?.(Object.keys(checks).length > 0 || Boolean(value.trim()));
    };

    const isSupport = task.taskType === 'SUPPORT';
    const isReady = criteria.every((criterion) => ['PASS', 'NA'].includes(checks[criterion]));
    const selectedFile = orderedFiles.find((item) => String(item.id) === String(selectedPreviewId)) || null;
    const previewKind = getPreviewKind(selectedFile);
    const selectedFileUrl = selectedFile ? getAssetUrl(selectedFile.fileUrl) : '';
    const latestOutputVersion = outputFiles.find((item) => item.outputVersion)?.outputVersion;
    const progressValue = Math.min(100, Math.max(0, Number(task.progress ?? 0)));

    const relatedTasks = useMemo(() => {
        const items = [];
        if (task.parentTask) {
            items.push({ ...task.parentTask, relationLabel: 'Công việc cha' });
        }
        (task.dependencies || []).forEach((dep) => {
            items.push({
                ...dep,
                relationLabel: task.blockingDependencyCodes?.includes(dep.code) ? 'Đang chặn' : 'Phụ thuộc',
            });
        });
        if (relatedFilter === 'CURRENT') {
            return items.filter((item) => !isTerminalTaskStatus(item.status));
        }
        return items;
    }, [task.parentTask, task.dependencies, task.blockingDependencyCodes, relatedFilter]);

    const buildChecklistNote = () => {
        const checklist = criteria.map((criterion) => {
            const status = checks[criterion] === 'PASS'
                ? 'Đạt'
                : checks[criterion] === 'FAIL'
                    ? 'Không đạt'
                    : 'Không áp dụng';
            return `- ${criterion}: ${status}`;
        }).join('\n');
        return `${checklist}${comment.trim() ? `\nNhận xét: ${comment.trim()}` : ''}`;
    };

    const openAction = (action, type) => {
        const hasChecks = Object.keys(checks).length > 0;
        const note = action === 'approve'
            ? (type === 'reviewer' || hasChecks ? buildChecklistNote() : comment.trim())
            : `${returnCategory}${comment.trim() ? `\nChi tiết: ${comment.trim()}` : ''}`;
        onOpenDecision(action, type, note);
    };

    return (
        <Box>
            {/* Header thanh trạng thái & tiến độ */}
            <Card variant="outlined" sx={{ mb: 2 }}>
                <CardContent sx={{ py: 1.75, '&:last-child': { pb: 1.75 } }}>
                    <Stack
                        direction={{ xs: 'column', md: 'row' }}
                        justifyContent="space-between"
                        alignItems={{ xs: 'stretch', md: 'center' }}
                        spacing={1.5}
                    >
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap mb={0.5}>
                                <Typography variant="caption" fontWeight={700} color="text.secondary">
                                    {task.code || `#${task.id}`}
                                </Typography>
                                <TaskTypeChip taskType={task.taskType} />
                                <StatusChip status={task.status} />
                                <PriorityChip priority={task.priority} />
                                {latestOutputVersion && (
                                    <Chip size="small" color="info" variant="outlined" label={`Bản nộp: ${latestOutputVersion}`} />
                                )}
                            </Stack>
                            <Typography variant="h6" fontWeight={700} noWrap>
                                {task.title}
                            </Typography>
                        </Box>

                        <Stack direction="row" spacing={2} alignItems="center" flexShrink={0}>
                            <Box sx={{ minWidth: 130 }}>
                                <Stack direction="row" justifyContent="space-between" mb={0.5}>
                                    <Typography variant="caption" color="text.secondary">Tiến độ</Typography>
                                    <Typography variant="caption" fontWeight={700}>{progressValue}%</Typography>
                                </Stack>
                                <LinearProgress variant="determinate" value={progressValue} sx={{ height: 6, borderRadius: 3 }} />
                            </Box>
                            {onOpenDetail && (
                                <Button
                                    size="small"
                                    variant="outlined"
                                    endIcon={<OpenInNew />}
                                    onClick={() => onOpenDetail(task.id)}
                                >
                                    Chi tiết đầy đủ
                                </Button>
                            )}
                        </Stack>
                    </Stack>
                </CardContent>
            </Card>

            {canAcceptReviewer && (
                <Alert
                    severity="warning"
                    sx={{ mb: 2 }}
                    action={(
                        <Button
                            color="inherit"
                            size="small"
                            variant="outlined"
                            disabled={actionLoading}
                            onClick={onAcceptReviewer}
                        >
                            Tiếp nhận kiểm duyệt
                        </Button>
                    )}
                >
                    Bạn được phân công kiểm tra công việc này. Vui lòng xác nhận tiếp nhận trước khi bắt đầu kiểm tra hoặc quyết định QC.
                </Alert>
            )}

            {task.reviewNote && (task.reviewedByName || canDirectorDecision) && (
                <Alert severity="info" sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                        Kết luận kiểm tra chất lượng{task.reviewedByName ? ` · ${task.reviewedByName}` : ''}
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mt: 0.25 }}>
                        {task.reviewNote}
                    </Typography>
                </Alert>
            )}

            {!task.reviewNote && (
                <Alert severity={task.requiresApproval ? 'warning' : 'info'} sx={{ mb: 2 }}>
                    {task.requiresApproval
                        ? 'Công việc này yêu cầu phê duyệt cuối cùng của Ban Giám đốc sau bước kiểm tra chất lượng.'
                        : 'Công việc không yêu cầu Ban Giám đốc phê duyệt; Kiểm tra viên xác nhận đạt sẽ chuyển thẳng sang hoàn thành.'}
                </Alert>
            )}

            {/* Split-Pane 2 cột: Trái xem tài liệu & duyệt, Phải Thuộc tính & Công việc liên quan */}
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.45fr) minmax(330px, 0.85fr)' },
                    gap: 2,
                    alignItems: 'start',
                }}
            >
                {/* CỘT TRÁI: TRÌNH XEM TÀI LIỆU / BÀN GIAO + THANH HÀNH ĐỘNG */}
                <Card variant="outlined" sx={{ minWidth: 0 }}>
                    <Box sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 2, pt: 1 }}>
                        <Tabs
                            value={selectedPreviewId}
                            onChange={(_, value) => setSelectedPreviewId(value)}
                            variant="scrollable"
                            scrollButtons="auto"
                            sx={{
                                minHeight: 42,
                                '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 42 },
                            }}
                        >
                            {orderedFiles.map((file) => (
                                <Tab
                                    key={file.id}
                                    value={String(file.id)}
                                    icon={renderPreviewFileIcon(getPreviewKind(file))}
                                    iconPosition="start"
                                    label={`${file.attachmentType === 'OUTPUT' ? '[Đầu ra] ' : file.attachmentType === 'INPUT' ? '[Đầu vào] ' : ''}${file.fileName}`}
                                />
                            ))}
                            <Tab
                                value="SUMMARY"
                                icon={<Description fontSize="small" />}
                                iconPosition="start"
                                label="Nội dung & Bàn giao"
                            />
                        </Tabs>
                    </Box>

                    <CardContent>
                        {selectedFile && selectedPreviewId !== 'SUMMARY' ? (
                            <Box>
                                {/* Thanh công cụ tài liệu */}
                                <Stack
                                    direction={{ xs: 'column', sm: 'row' }}
                                    justifyContent="space-between"
                                    alignItems={{ xs: 'stretch', sm: 'center' }}
                                    spacing={1}
                                    sx={{ p: 1.25, mb: 1.5, bgcolor: '#f8fafc', borderRadius: 1.5, border: '1px solid #e2e8f0' }}
                                >
                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" minWidth={0}>
                                        {renderPreviewFileIcon(previewKind)}
                                        <Typography variant="body2" fontWeight={700} noWrap sx={{ maxWidth: 320 }}>
                                            {selectedFile.fileName}
                                        </Typography>
                                        <Chip
                                            size="small"
                                            color={selectedFile.attachmentType === 'OUTPUT' ? 'success' : 'default'}
                                            label={ATTACHMENT_TYPE_LABELS[selectedFile.attachmentType || 'OTHER']}
                                        />
                                        {selectedFile.outputVersion && (
                                            <Chip size="small" color="info" variant="outlined" label={`Phiên bản ${selectedFile.outputVersion}`} />
                                        )}
                                        {selectedFile.fileSize ? (
                                            <Typography variant="caption" color="text.secondary">
                                                {formatFileSize(selectedFile.fileSize)}
                                            </Typography>
                                        ) : null}
                                    </Stack>

                                    <Stack direction="row" spacing={1} flexShrink={0}>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<OpenInNew />}
                                            href={selectedFileUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            Mở tab mới
                                        </Button>
                                        <Button
                                            size="small"
                                            variant="contained"
                                            startIcon={<Download />}
                                            href={selectedFileUrl}
                                            download={selectedFile.fileName}
                                        >
                                            Tải xuống
                                        </Button>
                                    </Stack>
                                </Stack>

                                {selectedFile.note && (
                                    <Alert severity="info" sx={{ mb: 1.5 }}>
                                        <strong>Ghi chú tệp:</strong> {selectedFile.note}
                                    </Alert>
                                )}

                                {/* Khung xem trước nhúng trực tiếp */}
                                <FilePreviewBox file={selectedFile} height={500} />

                                {/* Tóm tắt bàn giao gọn bên dưới trình xem */}
                                <Box sx={{ mt: 2, p: 1.5, bgcolor: '#f8fafc', borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
                                    <Typography variant="subtitle2" fontWeight={700} mb={0.5}>
                                        Kết quả & Nội dung bàn giao
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                                        {task.deliverable || task.handoverNote || 'Chưa ghi nhận nội dung bàn giao.'}
                                    </Typography>
                                </Box>
                            </Box>
                        ) : (
                            <Stack spacing={2}>
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={700} mb={0.5}>Mô tả yêu cầu công việc</Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                                        {task.description || 'Chưa có mô tả chi tiết.'}
                                    </Typography>
                                </Box>
                                <Divider />
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={700} mb={0.5}>Sản phẩm cần bàn giao / Kết quả</Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                                        {task.deliverable || 'Chưa ghi nhận kết quả bàn giao.'}
                                    </Typography>
                                </Box>
                                {task.handoverNote && (
                                    <>
                                        <Divider />
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight={700} mb={0.5}>Ghi chú bàn giao</Typography>
                                            <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                                                {task.handoverNote}
                                            </Typography>
                                        </Box>
                                    </>
                                )}
                                {orderedFiles.length === 0 && (
                                    <Alert severity="info">Công việc này hiện chưa có tệp đính kèm đầu vào hoặc đầu ra.</Alert>
                                )}
                            </Stack>
                        )}

                        {/* Thanh nút hành động cố định ở chân pane trái */}
                        {(canStartReview || canReviewerDecision || canDirectorDecision) && (
                            <>
                                <Divider sx={{ my: 2 }} />
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                    {canStartReview && (
                                        <Button
                                            variant="contained"
                                            color="info"
                                            disabled={actionLoading}
                                            startIcon={<FactCheck />}
                                            onClick={onStartReview}
                                        >
                                            Bắt đầu kiểm tra
                                        </Button>
                                    )}
                                    {canReviewerDecision && (
                                        <>
                                            <Button
                                                variant="contained"
                                                color="success"
                                                disabled={actionLoading || !isReady}
                                                startIcon={<CheckCircle />}
                                                onClick={() => openAction('approve', 'reviewer')}
                                            >
                                                Xác nhận đạt
                                            </Button>
                                            <Button
                                                variant="outlined"
                                                color="error"
                                                disabled={actionLoading}
                                                onClick={() => openAction('reject', 'reviewer')}
                                            >
                                                Yêu cầu sửa
                                            </Button>
                                            {!isSupport && (
                                                <Button
                                                    variant="outlined"
                                                    color="warning"
                                                    disabled={actionLoading}
                                                    onClick={() => openAction('redo', 'reviewer')}
                                                >
                                                    Trả thực hiện lại
                                                </Button>
                                            )}
                                            {!isReady && (
                                                <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center', ml: 1 }}>
                                                    Đánh giá đủ các tiêu chí QC (Đạt / Không áp dụng) bên phải để xác nhận đạt.
                                                </Typography>
                                            )}
                                        </>
                                    )}
                                    {canDirectorDecision && (
                                        <>
                                            <Button
                                                variant="contained"
                                                color="success"
                                                disabled={actionLoading}
                                                startIcon={<CheckCircle />}
                                                onClick={() => openAction('approve', 'director')}
                                            >
                                                Phê duyệt hoàn thành
                                            </Button>
                                            <Button
                                                variant="outlined"
                                                color="warning"
                                                disabled={actionLoading}
                                                onClick={() => openAction('return', 'director')}
                                            >
                                                Trả lại chỉnh sửa
                                            </Button>
                                            <Button
                                                variant="outlined"
                                                color="error"
                                                disabled={actionLoading}
                                                onClick={() => openAction('reject', 'director')}
                                            >
                                                Từ chối
                                            </Button>
                                        </>
                                    )}
                                </Stack>
                            </>
                        )}
                    </CardContent>
                </Card>

                {/* CỘT PHẢI: THUỘC TÍNH + CÔNG VIỆC LIÊN QUAN + PHIÊN BẢN TÀI LIỆU + TIÊU CHÍ QC */}
                <Stack spacing={2}>
                    <Card variant="outlined">
                        <CardContent>
                            <Typography variant="subtitle1" fontWeight={800} mb={1}>Thuộc tính công việc</Typography>
                            <Stack spacing={0.75}>
                                <Typography variant="body2"><strong>Nguồn phát sinh:</strong> {task.sourceType || '—'}</Typography>
                                <Typography variant="body2"><strong>Số hiệu / mã tham chiếu:</strong> {task.referenceCode || '—'}</Typography>
                                <Typography variant="body2"><strong>Đơn vị liên quan:</strong> {task.relatedUnit || '—'}</Typography>
                                <Typography variant="body2"><strong>Bộ phận:</strong> {task.department || '—'}</Typography>
                                <Divider sx={{ my: 0.5 }} />
                                <Typography variant="body2"><strong>Người thực hiện:</strong> {task.assigneeName || 'Chưa phân công'}</Typography>
                                <Typography variant="body2"><strong>Kiểm tra viên:</strong> {task.reviewerName || 'Chưa gán'}</Typography>
                                <Typography variant="body2">
                                    <strong>Ngày tạo:</strong> {task.createdAt ? dayjs(task.createdAt).format('DD/MM/YYYY HH:mm') : '—'}
                                </Typography>
                                <Typography variant="body2">
                                    <strong>Hạn hoàn thành:</strong> {task.dueDate ? dayjs(task.dueDate).format('DD/MM/YYYY HH:mm') : '—'}
                                </Typography>
                            </Stack>
                        </CardContent>
                    </Card>

                    <Card variant="outlined">
                        <CardContent>
                            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                                <Typography variant="subtitle1" fontWeight={800}>Công việc liên quan</Typography>
                                <ButtonGroup size="small">
                                    <Button
                                        variant={relatedFilter === 'CURRENT' ? 'contained' : 'outlined'}
                                        onClick={() => setRelatedFilter('CURRENT')}
                                    >
                                        Hiện tại
                                    </Button>
                                    <Button
                                        variant={relatedFilter === 'ALL' ? 'contained' : 'outlined'}
                                        onClick={() => setRelatedFilter('ALL')}
                                    >
                                        Tất cả
                                    </Button>
                                </ButtonGroup>
                            </Stack>
                            {relatedTasks.length === 0 ? (
                                <Typography variant="body2" color="text.secondary">
                                    Không có công việc liên quan trong chế độ lọc này.
                                </Typography>
                            ) : (
                                <Stack spacing={0.75}>
                                    {relatedTasks.map((item) => (
                                        <Box
                                            key={`${item.relationLabel}-${item.id}`}
                                            onClick={() => onOpenDetail?.(item.id)}
                                            sx={{
                                                p: 1,
                                                border: '1px solid #e2e8f0',
                                                borderRadius: 1.5,
                                                cursor: onOpenDetail ? 'pointer' : 'default',
                                                '&:hover': onOpenDetail ? { bgcolor: '#f8fafc', borderColor: 'primary.main' } : undefined,
                                            }}
                                        >
                                            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                                                <Typography variant="caption" color="primary.main" fontWeight={700}>
                                                    {item.relationLabel} · {item.code || `#${item.id}`}
                                                </Typography>
                                                <StatusChip status={item.status} />
                                            </Stack>
                                            <Typography variant="body2" fontWeight={600} noWrap>
                                                {item.title}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>

                    <Card variant="outlined">
                        <CardContent>
                            <Typography variant="subtitle1" fontWeight={800} mb={1}>
                                Phiên bản & Tài liệu ({orderedFiles.length})
                            </Typography>
                            {orderedFiles.length === 0 ? (
                                <Typography variant="body2" color="text.secondary">Chưa có tệp đính kèm.</Typography>
                            ) : (
                                <Stack spacing={1}>
                                    {orderedFiles.map((file, index) => {
                                        const isSelected = String(file.id) === String(selectedPreviewId);
                                        const isLatestOutput = file.attachmentType === 'OUTPUT' && index === 0;
                                        return (
                                            <Box
                                                key={file.id}
                                                onClick={() => setSelectedPreviewId(String(file.id))}
                                                sx={{
                                                    p: 1,
                                                    borderRadius: 1.5,
                                                    border: '1px solid',
                                                    borderColor: isSelected ? 'primary.main' : '#e2e8f0',
                                                    bgcolor: isSelected ? 'action.selected' : 'background.paper',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                                                    <Box sx={{ minWidth: 0 }}>
                                                        <Typography variant="body2" fontWeight={700} noWrap>
                                                            {file.fileName}
                                                        </Typography>
                                                        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap mt={0.5}>
                                                            <Chip
                                                                size="small"
                                                                label={ATTACHMENT_TYPE_LABELS[file.attachmentType || 'OTHER']}
                                                            />
                                                            {file.outputVersion && (
                                                                <Chip
                                                                    size="small"
                                                                    color="info"
                                                                    variant="outlined"
                                                                    label={`v${file.outputVersion.replace(/^v/i, '')}${isLatestOutput ? ' (Hiện tại)' : ''}`}
                                                                />
                                                            )}
                                                        </Stack>
                                                    </Box>
                                                    <Stack direction="row" spacing={0.5} flexShrink={0}>
                                                        <Button
                                                            size="small"
                                                            startIcon={<Visibility />}
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                setSelectedPreviewId(String(file.id));
                                                            }}
                                                        >
                                                            Xem
                                                        </Button>
                                                        <Button
                                                            size="small"
                                                            startIcon={<Download />}
                                                            href={getAssetUrl(file.fileUrl)}
                                                            download={file.fileName}
                                                            onClick={(event) => event.stopPropagation()}
                                                        >
                                                            Tải
                                                        </Button>
                                                    </Stack>
                                                </Stack>
                                            </Box>
                                        );
                                    })}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>

                    {(canStartReview || canReviewerDecision || canDirectorDecision) && (
                        <Card variant="outlined">
                            <CardContent>
                                <Typography variant="subtitle1" fontWeight={800} mb={1}>
                                    <FactCheck sx={{ verticalAlign: 'middle', mr: 0.5 }} /> Tiêu chí & Ghi chú
                                </Typography>
                                <Stack spacing={1.25}>
                                    {criteria.map((criterion) => (
                                        <Stack
                                            key={criterion}
                                            direction={{ xs: 'column', sm: 'row' }}
                                            justifyContent="space-between"
                                            alignItems={{ sm: 'center' }}
                                            spacing={1}
                                        >
                                            <Typography variant="body2">{criterion}</Typography>
                                            <FormControl size="small" sx={{ minWidth: 150 }}>
                                                <InputLabel>Đánh giá</InputLabel>
                                                <Select
                                                    label="Đánh giá"
                                                    value={checks[criterion] || ''}
                                                    onChange={(event) => updateChecks(criterion, event.target.value)}
                                                >
                                                    <MenuItem value="PASS">Đạt yêu cầu</MenuItem>
                                                    <MenuItem value="FAIL">Không đạt</MenuItem>
                                                    <MenuItem value="NA">Không áp dụng</MenuItem>
                                                </Select>
                                            </FormControl>
                                        </Stack>
                                    ))}
                                </Stack>

                                <FormControl size="small" fullWidth sx={{ mt: 2 }}>
                                    <InputLabel>Nhóm nguyên nhân (khi trả lại/từ chối)</InputLabel>
                                    <Select
                                        label="Nhóm nguyên nhân (khi trả lại/từ chối)"
                                        value={returnCategory}
                                        onChange={(event) => setReturnCategory(event.target.value)}
                                    >
                                        <MenuItem value="Thiếu nội dung hoặc tài liệu">Thiếu nội dung hoặc tài liệu</MenuItem>
                                        <MenuItem value="Sai định dạng hoặc thông tin">Sai định dạng hoặc thông tin</MenuItem>
                                        <MenuItem value="Chất lượng tệp chưa đạt">Chất lượng tệp chưa đạt</MenuItem>
                                        <MenuItem value="Chưa đáp ứng yêu cầu kỹ thuật">Chưa đáp ứng yêu cầu kỹ thuật</MenuItem>
                                        <MenuItem value="Chưa hoàn thành các tiêu chí QC">Chưa hoàn thành các tiêu chí QC</MenuItem>
                                        <MenuItem value="Cần chỉnh sửa các tiêu chí">Cần chỉnh sửa các tiêu chí</MenuItem>
                                        <MenuItem value="Lý do khác">Lý do khác</MenuItem>
                                    </Select>
                                </FormControl>

                                <TextField
                                    fullWidth
                                    multiline
                                    minRows={3}
                                    size="small"
                                    sx={{ mt: 1.5 }}
                                    label="Nhận xét / Hướng dẫn chỉnh sửa"
                                    value={comment}
                                    onChange={(event) => updateComment(event.target.value)}
                                />
                            </CardContent>
                        </Card>
                    )}

                    <Card variant="outlined">
                        <CardContent>
                            <Typography variant="subtitle1" fontWeight={800}>
                                <HistoryIcon sx={{ verticalAlign: 'middle', mr: 0.5 }} /> Nhật ký gần đây
                            </Typography>
                            <Stack spacing={1} mt={1}>
                                {history.length === 0 ? (
                                    <Typography variant="body2" color="text.secondary">Chưa có lịch sử xử lý.</Typography>
                                ) : [...history].reverse().slice(0, 5).map((item) => (
                                    <Box key={item.id}>
                                        <Typography variant="body2" fontWeight={700}>{item.actorName || 'Hệ thống'}</Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {dayjs(item.createdAt).format('DD/MM/YYYY HH:mm')} · {item.details}
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                        </CardContent>
                    </Card>
                </Stack>
            </Box>
        </Box>
    );
};

export default TaskQcSplitPane;

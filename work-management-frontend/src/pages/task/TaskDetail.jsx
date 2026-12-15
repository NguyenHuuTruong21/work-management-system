import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
    Box, Typography, Card, CardContent, Grid, Avatar, Chip, LinearProgress,
    Button, Divider, IconButton, Stack, CircularProgress, Autocomplete,
    Paper, Tabs, Tab, Tooltip, TextField, Popover,
    InputAdornment, Menu, MenuItem, ListItemIcon, Rating,
    Dialog, DialogTitle, DialogContent, DialogActions,
    FormControl, InputLabel, Select, Checkbox, FormControlLabel,
    Stepper, Step, StepLabel, StepContent, Alert,
} from '@mui/material';
import {
    ArrowBack, Edit, Delete, Person, Category, Add,
    CalendarToday, AccessTime, TrendingUp, CheckCircle,
    Comment, AttachFile, Send, MoreVert, Flag, PlayArrow,
    Done, Cancel, CloudUpload, Download, Close, FactCheck,
    AssignmentInd, ContentCopy, History as HistoryIcon, EventRepeat,
    Visibility, VisibilityOff, Reply, Search,
    PushPin, PushPinOutlined, Image, Print,
} from '@mui/icons-material';
import { taskApi } from '../../api/taskApi';
import { userApi } from '../../api/userApi';
import { reportApi } from '../../api/reportApi';
import { commentApi } from '../../api/commentApi';
import { attachmentApi } from '../../api/attachmentApi';
import StatusChip, {
    STATUS_CONFIG,
    getAllowedNextStatusesForRole,
    isTerminalTaskStatus,
} from '../../components/ui/StatusChip';
import PriorityChip from '../../components/ui/PriorityChip';
import TaskTypeChip from '../../components/ui/TaskTypeChip';
import SlaChip from '../../components/ui/SlaChip';
import TaskFormDialog from '../../components/task/TaskFormDialog';
import WorkloadSummary from '../../components/task/WorkloadSummary';
import DeleteTaskDialog from '../../components/task/DeleteTaskDialog';
import TaskQcSplitPane from '../../components/task/TaskQcSplitPane';
import FilePreviewDialog from '../../components/task/FilePreviewDialog';
import IssueManagement from '../issue/IssueManagement';
import useAuthStore from '../../store/authStore';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/vi';
import toast from 'react-hot-toast';
import { getAssetUrl } from '../../utils/url';

dayjs.extend(relativeTime);
dayjs.locale('vi');

const HISTORY_ACTION_LABELS = {
    CREATED: 'Tạo công việc',
    STATUS_CHANGED: 'Chuyển trạng thái',
    REVIEW_STARTED: 'Bắt đầu kiểm duyệt',
    APPROVED: 'Phê duyệt',
    REVIEW_APPROVED: 'Xác nhận đạt',
    REVISION_REQUESTED: 'Yêu cầu chỉnh sửa',
    REJECTED: 'Từ chối',
    RETURNED_FOR_EXECUTION: 'Trả về thực hiện',
    RETURNED_BY_DIRECTOR: 'Yêu cầu làm lại',
    WORKFLOW_STARTED: 'Bắt đầu quy trình',
    STEP_APPROVED: 'Hoàn tất bước',
    STEP_QUALITY_PASSED: 'Xác nhận đạt chất lượng',
    STEP_COMPLETED: 'Hoàn tất bước',
    STEP_RETURNED: 'Trả về bước trước',
    STEP_SKIPPED: 'Bỏ qua bước',
    SLA_ESCALATED: 'Tự động leo thang do quá SLA',
    ASSIGNED: 'Phân công người phụ trách',
    REVIEWER_ASSIGNED: 'Phân công kiểm duyệt',
    ASSIGNMENT_ACCEPTED: 'Tiếp nhận công việc',
    ASSIGNMENT_DECLINED: 'Từ chối tiếp nhận',
    REVIEWER_ASSIGNMENT_ACCEPTED: 'Reviewer tiếp nhận kiểm duyệt',
    REVIEWER_ASSIGNMENT_DECLINED: 'Reviewer từ chối kiểm duyệt',
    PRIORITY_CHANGED: 'Thay đổi ưu tiên',
    UPDATED: 'Cập nhật thông tin',
    EXECUTION_DETAILS_UPDATED: 'Cập nhật tiến độ và kết quả',
    DEADLINE_EXTENSION_REQUESTED: 'Đề xuất gia hạn deadline',
    DEADLINE_EXTENSION_APPROVED: 'Gia hạn deadline',
    DEADLINE_EXTENSION_REJECTED: 'Từ chối gia hạn deadline',
    COMMENT_ADDED: 'Thêm bình luận',
    COMMENT_UPDATED: 'Sửa bình luận',
    COMMENT_DELETED: 'Xóa bình luận',
    CANCELLED: 'Hủy công việc',
    ARCHIVED: 'Lưu trữ công việc',
};

const ASSIGNMENT_DECLINE_LABELS = {
    OVERLOADED: 'Quá tải công việc',
    SKILL_MISMATCH: 'Không phù hợp chuyên môn',
    MISSING_INPUT: 'Thiếu tài liệu đầu vào',
    OTHER: 'Lý do khác',
};

const TICKET_IMPACT_LABELS = {
    LOW: 'Thấp',
    MEDIUM: 'Trung bình',
    HIGH: 'Cao',
    CRITICAL: 'Nghiêm trọng',
};

const TICKET_SCOPE_LABELS = {
    INDIVIDUAL: 'Cá nhân',
    GROUP: 'Nhóm người dùng',
    UNIT: 'Một đơn vị',
    SYSTEM_WIDE: 'Toàn hệ thống',
};

const WATCH_DETAILS_ROLES = new Set(['DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER']);
const DEADLINE_EXTENSION_REASON_LABELS = {
    WAITING_FOR_OTHER_UNIT: 'Chờ đơn vị khác cung cấp thông tin',
    MISSING_INPUT_DOCUMENTS: 'Thiếu tài liệu đầu vào',
    SCOPE_INCREASE: 'Phát sinh khối lượng công việc',
    TECHNICAL_ISSUE: 'Sự cố kỹ thuật',
    STAFF_OVERLOAD: 'Quá tải nhân sự',
    OTHER: 'Lý do khác',
};

const groupCommentsByThread = (comments) => {
    const commentsById = new Map(comments.map((comment) => [comment.id, comment]));
    const repliesByRootId = new Map();
    const roots = [];
    const orphanReplies = [];

    comments.forEach((comment) => {
        if (!comment.parentCommentId) {
            roots.push(comment);
            return;
        }

        let root = commentsById.get(comment.parentCommentId);
        while (root?.parentCommentId) {
            root = commentsById.get(root.parentCommentId);
        }

        if (!root) {
            orphanReplies.push(comment);
            return;
        }

        const replies = repliesByRootId.get(root.id) || [];
        replies.push(comment);
        repliesByRootId.set(root.id, replies);
    });

    return [
        ...roots.flatMap((root) => [root, ...(repliesByRootId.get(root.id) || [])]),
        ...orphanReplies,
    ];
};

const TaskDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user, hasRole } = useAuthStore();
    const canContribute = user?.role !== 'ADMIN';
    const [loading, setLoading] = useState(true);
    const [task, setTask] = useState(null);
    const [watchSaving, setWatchSaving] = useState(false);
    const [watchDetailsAnchor, setWatchDetailsAnchor] = useState(null);
    const canViewWatchDetails = WATCH_DETAILS_ROLES.has(user?.role);
    const canModifyTask = canContribute;
    const canComment = Boolean(task && user)
        && canContribute
        && (user.role !== 'STAFF'
            || String(task.assigneeId) === String(user.id)
            || String(task.creatorId) === String(user.id)
            || task.collaboratorIds?.some((collaboratorId) => String(collaboratorId) === String(user.id)));
    const canPinComment = Boolean(task && user)
        && (user.role === 'MANAGER' || user.role === 'DIRECTOR'
            || String(task.creatorId) === String(user.id)
            || String(task.supervisorId) === String(user.id));
    const isInManagerScope = task && user?.role === 'MANAGER' && (
        String(task.creatorId) === String(user.id)
        || String(task.assigneeId) === String(user.id)
        || String(task.supervisorId) === String(user.id)
        || (task.department && user.department
            && task.department.trim().toLowerCase() === user.department.trim().toLowerCase())
        || ['SUPPORT', 'EMERGENCY'].includes(task.taskType)
    );
    const canAssignReviewer = (user?.role === 'DIRECTOR' || isInManagerScope)
        && !['DONE', 'RESOLVED', 'CLOSED', 'REJECTED', 'CANCELLED'].includes(task?.status)
        && (task?.reviewerAssignmentResponseStatus === 'DECLINED'
            || !['PENDING_REVIEW', 'IN_REVIEW', 'PENDING_APPROVAL'].includes(task?.status));
    const [comments, setComments] = useState([]);
    const [commentsLoading, setCommentsLoading] = useState(false);
    const [commentSearch, setCommentSearch] = useState('');
    const [attachments, setAttachments] = useState([]);
    const [previewAttachment, setPreviewAttachment] = useState(null);
    const [commentImages, setCommentImages] = useState([]);
    const [selectedCommentImages, setSelectedCommentImages] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [mentionSearch, setMentionSearch] = useState('');
    const [mentionOptions, setMentionOptions] = useState([]);
    const [selectedMentions, setSelectedMentions] = useState([]);
    const [mentionLoading, setMentionLoading] = useState(false);
    const [mentionedProfile, setMentionedProfile] = useState(null);
    const [replyTo, setReplyTo] = useState(null);
    const [editingComment, setEditingComment] = useState(null);
    const [commentDeleteDialog, setCommentDeleteDialog] = useState(null);
    const [tab, setTab] = useState(() => {
        if (searchParams.has('deadlineExtensionId')) return 3;
        const requestedTab = Number(searchParams.get('tab'));
        return [0, 1, 2, 3, 4, 5].includes(requestedTab) ? requestedTab : 0;
    });
    const selectedDeadlineExtensionId = searchParams.get('deadlineExtensionId');
    const [statusMenu, setStatusMenu] = useState(null);
    const [formDialog, setFormDialog] = useState({
        open: false, task: null, initialParentTask: null, mode: 'create',
    });
    const [deleteDialog, setDeleteDialog] = useState({
        open: false,
        task: null,
        loading: false,
    });
    const [uploading, setUploading] = useState(false);
    const [attachmentType, setAttachmentType] = useState('OTHER');
    const [outputVersion, setOutputVersion] = useState('');
    const [ticketRating, setTicketRating] = useState(null);
    const [ratingValue, setRatingValue] = useState(5);
    const [ratingFeedback, setRatingFeedback] = useState('');
    const [approvalDialog, setApprovalDialog] = useState({ open: false, action: null, note: '', type: 'director' });
    const [assignDialog, setAssignDialog] = useState({ open: false, assigneeId: '', loading: false });
    const [assignmentResponseDialog, setAssignmentResponseDialog] = useState({
        open: false, reason: '', declineCategory: '', loading: false,
    });
    const [reviewerResponseDialog, setReviewerResponseDialog] = useState({
        open: false, reason: '', declineCategory: '', loading: false,
    });
    const [staffList, setStaffList] = useState([]);
    const [reviewers, setReviewers] = useState([]);
    const [workloadByUser, setWorkloadByUser] = useState({});
    const [workloadAvailable, setWorkloadAvailable] = useState(null);
    const [selectedReviewerId, setSelectedReviewerId] = useState('');
    const [reviewerSaving, setReviewerSaving] = useState(false);
    const reviewerActionInFlight = useRef(false);
    const assignmentActionInFlight = useRef(false);
    const reviewerAssignmentActionInFlight = useRef(false);
    const assigneeActionInFlight = useRef(false);
    const [history, setHistory] = useState([]);
    const [deadlineExtensions, setDeadlineExtensions] = useState([]);
    const [deadlineDecisionNote, setDeadlineDecisionNote] = useState('');
    const [deadlineDialog, setDeadlineDialog] = useState({
        open: false, dueDate: '', reason: '', reasonCategory: 'OTHER',
        impactStartAt: '', impactEndAt: '', recoveryPlan: '', evidenceAttachmentIds: [], loading: false,
    });
    const [executionDialog, setExecutionDialog] = useState({
        open: false, updateNote: '', deliverable: '', actualHours: '', delayReason: '',
        delayReasonCategory: '', delayNature: 'UNDETERMINED', progress: 0, loading: false,
    });
    const [handoverDialog, setHandoverDialog] = useState({
        open: false, handoverNote: '', recipientId: '', attachmentIds: [], loading: false,
    });
    const [workflow, setWorkflow] = useState(null);
    const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false);
    const [duplicateLoading, setDuplicateLoading] = useState(false);
    const [duplicateOptions, setDuplicateOptions] = useState({
        copyGeneralInfo: true,
        copyClassification: true,
        copyReferences: true,
        copyDepartment: true,
        copyChecklists: true,
        copyInputAttachments: false,
    });

    useEffect(() => {
        fetchTask();
        fetchHistory();
        fetchDeadlineExtensions();
        fetchWorkflow();
        if (canContribute) {
            fetchAttachments();
        }
    }, [id, canContribute]);

    useEffect(() => {
        if (canContribute) {
            fetchComments(commentSearch);
        }
    }, [id, canContribute, commentSearch]);

    useEffect(() => {
        let active = true;
        const query = mentionSearch.trim();
        if (!canComment || !query) {
            setMentionOptions([]);
            setMentionLoading(false);
            return () => {
                active = false;
            };
        }

        const timeout = setTimeout(() => {
            setMentionLoading(true);
            commentApi.searchMentionableUsers(id, query)
                .then((res) => {
                    if (active) setMentionOptions(res.data.data || []);
                })
                .catch(() => {
                    if (active) toast.error('Không thể tìm thành viên của công việc');
                })
                .finally(() => {
                    if (active) setMentionLoading(false);
                });
        }, 250);
        return () => {
            active = false;
            clearTimeout(timeout);
        };
    }, [id, canComment, mentionSearch]);

    useEffect(() => {
        if (canAssignReviewer && task) {
            Promise.allSettled([
                userApi.lookup('REVIEWER'),
                reportApi.getWorkloadReport(),
            ]).then(([reviewersResult, workloadResult]) => {
                const workloadRows = workloadResult.status === 'fulfilled'
                    ? workloadResult.value.data.data || []
                    : [];
                setWorkloadByUser(Object.fromEntries(
                    workloadRows.map((item) => [String(item.userId), item])
                ));
                setWorkloadAvailable(workloadResult.status === 'fulfilled');
                if (reviewersResult.status === 'rejected') {
                    toast.error('Không thể tải danh sách kiểm tra viên');
                    return;
                }
                const reviewerOptions = reviewersResult.value.data.data || [];
                setReviewers(reviewerOptions);
                setSelectedReviewerId(task.reviewerId
                    ? String(task.reviewerId)
                    : reviewerOptions.length === 1 ? String(reviewerOptions[0].id) : '');
            });
        }
    }, [canAssignReviewer, task?.id, task?.reviewerId]);

    const fetchTask = async () => {
        try {
            const res = await taskApi.getById(id);
            const loadedTask = res.data.data;
            setTask(loadedTask);
            if (loadedTask.taskType === 'SUPPORT') {
                try {
                    const ratingRes = await taskApi.getTicketRatings(id);
                    setTicketRating(ratingRes.data.data?.[0] || null);
                } catch {
                    setTicketRating(null);
                }
            } else {
                setTicketRating(null);
            }
        } catch (error) {
            setTask(null);
            // 403 đã được xử lý bởi axios interceptor (id: 'forbidden-toast') — không toast thêm
            if (error.response?.status !== 403) {
                toast.error('Không thể tải công việc', { id: 'load-task-error' });
            }
        } finally {
            setLoading(false);
        }
    };

    const handleStartReview = async () => {
        try {
            await taskApi.startReview(task.id);
            toast.success('Đã bắt đầu kiểm duyệt công việc');
            await Promise.all([fetchTask(), fetchHistory()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể bắt đầu kiểm duyệt');
        }
    };

    const fetchComments = async (search = '') => {
        setCommentsLoading(true);
        try {
            const res = await commentApi.getByTask(id, search.trim());
            setComments(res.data.data || []);
            const imagesRes = await attachmentApi.getCommentImages(id);
            setCommentImages(imagesRes.data.data || []);
        } catch {
            toast.error('Không thể tải bình luận');
        } finally {
            setCommentsLoading(false);
        }
    };

    const fetchAttachments = async () => {
        try {
            const res = await attachmentApi.getByTask(id);
            setAttachments(res.data.data || []);
        } catch (error) {
            setAttachments([]);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await taskApi.getHistory(id);
            setHistory(res.data.data || []);
        } catch {
            setHistory([]);
            toast.error('Không thể tải lịch sử công việc');
        }
    };

    const fetchDeadlineExtensions = async () => {
        try {
            const res = await taskApi.getDeadlineExtensions(id);
            setDeadlineExtensions(res.data.data || []);
        } catch {
            setDeadlineExtensions([]);
            toast.error('Không thể tải đề xuất gia hạn');
        }
    };

    const fetchWorkflow = async () => {
        try {
            const res = await taskApi.getWorkflow(id);
            setWorkflow(res.data.data || null);
        } catch {
            setWorkflow(null);
        }
    };

    const handleDuplicate = async () => {
        setDuplicateDialogOpen(true);
    };

    const confirmDuplicate = async () => {
        setDuplicateLoading(true);
        try {
            const res = await taskApi.duplicate(task.id, duplicateOptions);
            toast.success('Đã sao chép công việc');
            setDuplicateDialogOpen(false);
            navigate(`/tasks/${res.data.data.id}`);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể sao chép công việc');
        } finally {
            setDuplicateLoading(false);
        }
    };

    const handleWatchToggle = async () => {
        setWatchSaving(true);
        try {
            const response = task.isWatching
                ? await taskApi.unwatch(task.id)
                : await taskApi.watch(task.id);
            setTask((current) => ({ ...current, isWatching: response.data.data }));
            toast.success(response.data.data ? 'Đã thêm vào danh sách theo dõi' : 'Đã bỏ theo dõi');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể cập nhật danh sách theo dõi');
        } finally {
            setWatchSaving(false);
        }
    };

    const handleDeadlineExtension = async () => {
        try {
            setDeadlineDialog((current) => ({ ...current, loading: true }));
            await taskApi.requestDeadlineExtension(task.id, {
                proposedDueDate: deadlineDialog.dueDate,
                reason: deadlineDialog.reason,
                reasonCategory: deadlineDialog.reasonCategory,
                impactStartAt: deadlineDialog.impactStartAt || null,
                impactEndAt: deadlineDialog.impactEndAt || null,
                recoveryPlan: deadlineDialog.recoveryPlan,
                evidenceAttachmentIds: deadlineDialog.evidenceAttachmentIds,
            });
            toast.success('Đã gửi đề xuất gia hạn');
            setDeadlineDialog({
                open: false, dueDate: '', reason: '', reasonCategory: 'OTHER',
                impactStartAt: '', impactEndAt: '', recoveryPlan: '', evidenceAttachmentIds: [], loading: false,
            });
            await Promise.all([fetchDeadlineExtensions(), fetchHistory()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể gửi đề xuất gia hạn');
            setDeadlineDialog((current) => ({ ...current, loading: false }));
        }
    };

    const handleDeadlineDecision = async (request, approved) => {
        try {
            await taskApi.decideDeadlineExtension(request.id, {
                approved,
                note: deadlineDecisionNote.trim() || null,
            });
            toast.success(approved ? 'Đã chấp thuận gia hạn' : 'Đã từ chối gia hạn');
            setDeadlineDecisionNote('');
            await Promise.all([fetchTask(), fetchDeadlineExtensions(), fetchHistory()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể xử lý đề xuất gia hạn');
        }
    };

    const handleExecutionDetails = async () => {
        if (Number(executionDialog.progress) !== (task.progress ?? 0)
                && !executionDialog.updateNote.trim()) {
            toast.error('Vui lòng nhập nội dung cập nhật khi thay đổi tiến độ');
            return;
        }
        try {
            setExecutionDialog((current) => ({ ...current, loading: true }));
            await taskApi.updateExecutionDetails(task.id, {
                updateNote: executionDialog.updateNote,
                deliverable: executionDialog.deliverable,
                actualHours: executionDialog.actualHours === '' ? null : Number(executionDialog.actualHours),
                delayReason: executionDialog.delayReason,
                delayReasonCategory: executionDialog.delayReasonCategory || null,
                delayNature: executionDialog.delayNature || 'UNDETERMINED',
                progress: executionDialog.progress === '' ? null : Number(executionDialog.progress),
            });
            toast.success('Đã lưu kết quả thực hiện');
            setExecutionDialog({ open: false, updateNote: '', deliverable: '', actualHours: '', delayReason: '',
                delayReasonCategory: '', delayNature: 'UNDETERMINED', progress: 0, loading: false });
            await Promise.all([fetchTask(), fetchHistory()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể cập nhật kết quả thực hiện');
            setExecutionDialog((current) => ({ ...current, loading: false }));
        }
    };

    const handleOpenHandover = async () => {
        try {
            const res = await userApi.lookup();
            setStaffList(res.data.data || []);
            setHandoverDialog({
                open: true,
                handoverNote: '',
                recipientId: task?.handoverRecipientId || '',
                attachmentIds: attachments
                    .filter((attachment) => attachment.attachmentType === 'OUTPUT')
                    .map((attachment) => attachment.id),
                loading: false,
            });
        } catch {
            setHandoverDialog((current) => ({ ...current, open: true, loading: false }));
        }
    };

    const handleHandover = async () => {
        if (!handoverDialog.handoverNote.trim()) {
            toast.error('Vui lòng ghi nội dung bàn giao');
            return;
        }
        try {
            setHandoverDialog((current) => ({ ...current, loading: true }));
            await taskApi.handover(task.id, {
                handoverNote: handoverDialog.handoverNote,
                recipientId: handoverDialog.recipientId ? Number(handoverDialog.recipientId) : null,
                attachmentIds: handoverDialog.attachmentIds,
            });
            toast.success('Đã ghi nhận bàn giao công việc');
            setHandoverDialog({ open: false, handoverNote: '', recipientId: '', attachmentIds: [], loading: false });
            await Promise.all([fetchTask(), fetchHistory()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể ghi nhận bàn giao');
            setHandoverDialog((current) => ({ ...current, loading: false }));
        }
    };

    const handleSendComment = async () => {
        if (!newComment.trim()) return;
        if (selectedCommentImages.some((file) => file.size > 5 * 1024 * 1024)) {
            toast.error('Dung lượng ảnh tối đa là 5MB');
            return;
        }
        if (selectedCommentImages.some((file) =>
            !['image/png', 'image/jpeg', 'image/jpg'].includes(file.type))) {
            toast.error('Chỉ hỗ trợ ảnh PNG, JPG hoặc JPEG');
            return;
        }
        try {
            const mentionText = selectedMentions.map((mentionedUser) => `@${mentionedUser.fullName}`).join(' ');
            const response = await commentApi.create(id, {
                content: [mentionText, newComment.trim()].filter(Boolean).join('\n'),
                mentionedUserIds: selectedMentions.map((mentionedUser) => mentionedUser.id),
                ...(replyTo ? { parentCommentId: replyTo.id } : {}),
            });
            const createdCommentId = response.data.data?.id;
            for (const image of selectedCommentImages) {
                await attachmentApi.upload(id, image, 'COMMENT', null, null, createdCommentId);
            }
            setNewComment('');
            setSelectedCommentImages([]);
            setSelectedMentions([]);
            setMentionSearch('');
            setReplyTo(null);
            await fetchComments(commentSearch);
            await fetchHistory();
            toast.success(replyTo ? 'Đã gửi trả lời' : 'Đã thêm bình luận');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể thêm bình luận');
        }
    };

    const handleTogglePinComment = async (comment) => {
        try {
            if (comment.pinned) {
                await commentApi.unpin(comment.id);
                toast.success('Đã bỏ ghim bình luận');
            } else {
                await commentApi.pin(comment.id);
                toast.success('Đã ghim bình luận');
            }
            await fetchComments(commentSearch);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể cập nhật ghim bình luận');
        }
    };

    const handleUpdateComment = async () => {
        if (!editingComment?.content.trim()) return;
        try {
            await commentApi.update(editingComment.id, { content: editingComment.content });
            setEditingComment(null);
            await fetchComments(commentSearch);
            await fetchHistory();
            toast.success('Đã cập nhật bình luận');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể cập nhật bình luận');
        }
    };

    const handleDeleteComment = async () => {
        try {
            await commentApi.delete(commentDeleteDialog.id);
            setCommentDeleteDialog(null);
            await fetchComments(commentSearch);
            await fetchHistory();
            toast.success('Đã xóa bình luận');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể xóa bình luận');
        }
    };

    const handleStatusChange = async (newStatus) => {
        let reason;
        if (newStatus === 'ON_HOLD') {
            reason = window.prompt('Vui lòng nhập lý do tạm dừng công việc');
            if (reason === null) return;
            if (!reason.trim()) {
                toast.error('Vui lòng nhập lý do tạm dừng');
                return;
            }
        } else if (newStatus === 'CANCELLED') {
            reason = window.prompt('Vui lòng nhập lý do hủy công việc');
            if (reason === null) return;
            if (!reason.trim()) {
                toast.error('Vui lòng nhập lý do hủy công việc');
                return;
            }
        }
        try {
            await taskApi.updateStatus(task.id, newStatus, reason);
            toast.success('Cập nhật trạng thái thành công');
            setStatusMenu(null);
            await Promise.all([fetchTask(), fetchHistory()]);
        } catch (error) {
            if (error.response?.status !== 403) {
                const errorMsg = error.response?.data?.message || 'Không thể cập nhật trạng thái';
                toast.error(errorMsg, { id: 'status-error' });
            }
        }
    };

    const handleOpenAssignDialog = async () => {
        try {
            setWorkloadAvailable(null);
            const [staffResult, workloadResult] = await Promise.allSettled([
                userApi.lookup('STAFF'),
                reportApi.getWorkloadReport(),
            ]);
            if (staffResult.status === 'rejected') throw staffResult.reason;
            setStaffList(staffResult.value.data.data || []);
            const workloadRows = workloadResult.status === 'fulfilled'
                ? workloadResult.value.data.data || []
                : [];
            setWorkloadByUser(Object.fromEntries(
                workloadRows.map((item) => [String(item.userId), item])
            ));
            setWorkloadAvailable(workloadResult.status === 'fulfilled');
            setAssignDialog({ open: true, assigneeId: task?.assigneeId || '', loading: false });
        } catch (err) {
            toast.error('Không thể tải danh sách nhân viên kỹ thuật');
        }
    };

    const handleConfirmAssign = async () => {
        if (assigneeActionInFlight.current) return;
        if (!assignDialog.assigneeId) {
            toast.error('Vui lòng chọn kỹ sư xử lý');
            return;
        }
        assigneeActionInFlight.current = true;
        try {
            setAssignDialog((prev) => ({ ...prev, loading: true }));
            await taskApi.assign(task.id, assignDialog.assigneeId);
            toast.success('Phân công kỹ sư xử lý ticket thành công');
            setAssignDialog({ open: false, assigneeId: '', loading: false });
            await Promise.all([fetchTask(), fetchHistory()]);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Không thể phân công ticket');
            setAssignDialog((prev) => ({ ...prev, loading: false }));
        } finally {
            assigneeActionInFlight.current = false;
        }
    };

    const handleAssignReviewer = async () => {
        if (reviewerActionInFlight.current) return;
        if (!selectedReviewerId) {
            toast.error('Vui lòng chọn kiểm tra viên');
            return;
        }
        reviewerActionInFlight.current = true;
        try {
            setReviewerSaving(true);
            await taskApi.assignReviewer(task.id, selectedReviewerId);
            toast.success('Đã gán kiểm tra viên');
            await Promise.all([fetchTask(), fetchHistory()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể gán kiểm tra viên');
        } finally {
            setReviewerSaving(false);
            reviewerActionInFlight.current = false;
        }
    };

    const handleAssignmentResponse = async (accepted, reason = '', declineCategory = null) => {
        if (assignmentActionInFlight.current) return;
        assignmentActionInFlight.current = true;
        try {
            setAssignmentResponseDialog((current) => ({ ...current, loading: true }));
            await taskApi.respondToAssignment(task.id, {
                accepted,
                reason: reason.trim() || null,
                declineCategory,
            });
            toast.success(accepted ? 'Đã xác nhận tiếp nhận công việc' : 'Đã gửi lý do từ chối tiếp nhận');
            setAssignmentResponseDialog({ open: false, reason: '', declineCategory: '', loading: false });
            await Promise.all([fetchTask(), fetchHistory()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể cập nhật xác nhận tiếp nhận');
            setAssignmentResponseDialog((current) => ({ ...current, loading: false }));
        } finally {
            assignmentActionInFlight.current = false;
        }
    };

    const handleReviewerAssignmentResponse = async (accepted, reason = '', declineCategory = null) => {
        if (reviewerAssignmentActionInFlight.current) return;
        reviewerAssignmentActionInFlight.current = true;
        try {
            setReviewerResponseDialog((current) => ({ ...current, loading: true }));
            await taskApi.respondToReviewerAssignment(task.id, {
                accepted,
                reason: reason.trim() || null,
                declineCategory,
            });
            toast.success(accepted
                ? 'Đã tiếp nhận nhiệm vụ kiểm duyệt'
                : 'Đã gửi lý do từ chối kiểm duyệt');
            setReviewerResponseDialog({ open: false, reason: '', declineCategory: '', loading: false });
            await Promise.all([fetchTask(), fetchHistory()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể cập nhật phản hồi kiểm duyệt');
            setReviewerResponseDialog((current) => ({ ...current, loading: false }));
        } finally {
            reviewerAssignmentActionInFlight.current = false;
        }
    };

    const handleRatingSubmit = async () => {
        try {
            const res = await taskApi.createTicketRating(task.id, {
                rating: ratingValue,
                feedback: ratingFeedback,
            });
            setTicketRating(res.data.data);
            toast.success('Cảm ơn bạn đã đánh giá ticket');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể gửi đánh giá');
        }
    };

    const handleApproval = async () => {
        try {
            const action = approvalDialog.action;
            const type = approvalDialog.type || 'director';
            if (action === 'approve') {
                if (type === 'reviewer') {
                    // Kiểm tra viên phê duyệt kết quả kiểm thử (QC Step)
                    await taskApi.reviewApprove(task.id, { note: approvalDialog.note });
                    toast.success(task.taskType === 'SUPPORT'
                        ? 'Kiểm tra viên đã chấp nhận (PASS) – Ticket chuyển sang ĐÃ GIẢI QUYẾT'
                        : task.requiresApproval
                            ? 'Kiểm tra viên đã chấp nhận (PASS) – công việc chờ Ban Giám Đốc phê duyệt'
                            : 'Kiểm tra viên đã chấp nhận (PASS) – công việc chuyển sang HOÀN THÀNH');
                } else {
                    // Ban Giám Đốc phê duyệt hoàn thành
                    await taskApi.approve(task.id, { note: approvalDialog.note });
                    toast.success('Ban Giám Đốc đã phê duyệt hoàn thành công việc');
                }
            } else if (action === 'return') {
                await taskApi.returnTask(task.id, { note: approvalDialog.note });
                toast.success('Ban Giám Đốc đã trả công việc về tiếp tục thực hiện');
            } else if (action === 'redo') {
                await taskApi.returnForExecution(task.id, { note: approvalDialog.note });
                toast.success('Đã trả công việc về tiếp tục thực hiện');
            } else {
                await taskApi.reject(task.id, { note: approvalDialog.note });
                toast.success(approvalDialog.type === 'reviewer'
                    ? (task.taskType === 'SUPPORT'
                        ? 'Kiểm tra viên yêu cầu chỉnh sửa – Ticket chuyển sang CẦN CHỈNH SỬA'
                        : 'Kiểm tra viên yêu cầu chỉnh sửa công việc')
                    : 'Ban Giám Đốc đã từ chối công việc – kết thúc làm việc');
            }
            setApprovalDialog({ open: false, action: null, note: '', type: 'director' });
            await Promise.all([fetchTask(), fetchHistory()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể xử lý phê duyệt');
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        try {
            await attachmentApi.upload(id, file, attachmentType, null, outputVersion);
            fetchAttachments();
            toast.success('Upload file thành công');
        } catch (error) {
            toast.error('Không thể tải tệp lên');
        } finally {
            setUploading(false);
        }
    };

    const handleDeleteFile = async (fileId) => {
        if (!window.confirm('Bạn có chắc chắn muốn xóa file này?')) return;
        try {
            await attachmentApi.delete(fileId);
            fetchAttachments();
            toast.success('Xóa file thành công');
        } catch (error) {
            toast.error('Không thể xóa tệp đính kèm');
        }
    };

    const confirmArchive = async () => {
        try {
            setDeleteDialog({ ...deleteDialog, loading: true });
            await taskApi.archive(task.id);
            toast.success('Đã lưu trữ công việc');
            navigate('/tasks');
        } catch (error) {
            setDeleteDialog({ ...deleteDialog, loading: false });
        }
    };

    const confirmDelete = async () => {
        try {
            setDeleteDialog({ ...deleteDialog, loading: true });
            await taskApi.delete(task.id);
            toast.success('Đã xóa công việc');
            navigate('/tasks');
        } catch (error) {
            setDeleteDialog({ ...deleteDialog, loading: false });
        }
    };

    const formatFileSize = (bytes) => {
        if (!bytes) return '—';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    if (loading) {
        return (
            <Box
                display="flex"
                justifyContent="center"
                alignItems="center"
                minHeight="60vh"
            >
                <CircularProgress />
            </Box>
        );
    }

    if (!task) {
        return (
            <Box className="fade-in">
                <Typography color="textSecondary" mb={2}>
                    Không tìm thấy công việc hoặc bạn không có quyền truy cập.
                </Typography>
                <Button startIcon={<ArrowBack />} onClick={() => navigate('/tasks')}>
                    Quay lại danh sách
                </Button>
            </Box>
        );
    }

    const isOverdue =
        task?.dueDate &&
        dayjs(task.dueDate).isBefore(dayjs()) &&
        !isTerminalTaskStatus(task?.status, task?.taskType);

    const isSupport = task.taskType === 'SUPPORT';
    const isAssignedToUser = task.assigneeId != null
        && user?.id != null
        && String(task.assigneeId) === String(user.id);
    const canRespondToAssignment = ['MANAGER', 'STAFF'].includes(user?.role)
        && isAssignedToUser
        && task.assignmentResponseStatus === 'PENDING';
    const isAssignedReviewer = user?.role === 'REVIEWER'
        && task.reviewerId != null
        && String(task.reviewerId) === String(user.id);
    const reviewerAssignmentAccepted =
        task.reviewerAssignmentResponseStatus === 'ACCEPTED';
    const canRespondToReviewerAssignment = isAssignedReviewer
        && task.reviewerAssignmentResponseStatus === 'PENDING'
        && !isTerminalTaskStatus(task.status, task.taskType);
    const isTerminal = isTerminalTaskStatus(task?.status);
    const isReviewOrApprovalStep = [
        'REVIEW', 'PENDING_REVIEW', 'IN_REVIEW', 'PENDING_APPROVAL',
    ].includes(task?.status);
    const allowedNextStatuses = getAllowedNextStatusesForRole(task, user?.role);

    const canEdit = !isTerminal && (
        user?.role === 'DIRECTOR' || isInManagerScope
    );
    const canDelete = !isTerminal && user?.role === 'DIRECTOR';

    // 1. Phân quyền REVIEWER cho SUPPORT Ticket
    const canReviewerSubmitReview = user?.role === 'REVIEWER'
        && canModifyTask
        && isAssignedReviewer
        && reviewerAssignmentAccepted
        && isSupport
        && task.status === 'IN_PROGRESS';

    const canReviewerQcDecision = user?.role === 'REVIEWER'
        && canModifyTask
        && isAssignedReviewer
        && reviewerAssignmentAccepted
        && isSupport
        && isReviewStep;

    // 2. Phân quyền STAFF cho SUPPORT Ticket
    const canStaffAcceptAssignedTicket = user?.role === 'STAFF'
        && isSupport
        && task.status === 'OPEN'
        && isAssignedToUser;

    // Bất kỳ kỹ sư STAFF nào cũng có thể nhận xử lý sự cố đang mở
    const canStaffClaimTicket = user?.role === 'STAFF'
        && isSupport
        && task.status === 'OPEN'
        && !isAssignedToUser;

    const canCreatorCancelTicket = isSupport
        && task.creatorId === user?.id
        && task.status === 'OPEN';

    const canStaffResolveTicket = user?.role === 'STAFF'
        && isSupport
        && isAssignedToUser
        && task.status === 'IN_PROGRESS';

    const canStaffSubmitReview = user?.role === 'STAFF'
        && isSupport
        && isAssignedToUser
        && (task.status === 'IN_PROGRESS' || task.status === 'RETURNED');

    const canStaffRework = user?.role === 'STAFF'
        && isSupport
        && isAssignedToUser
        && ['RETURNED', 'REVISION_REQUIRED'].includes(task.status);

    // 3. Phân quyền MANAGER cho SUPPORT Ticket (Trưởng nhóm kỹ thuật phụ trách)
    const canManagerAssign = user?.role === 'MANAGER'
        && isSupport
        && task.status === 'OPEN';

    const canManagerReassign = user?.role === 'MANAGER'
        && isSupport
        && task.status === 'IN_PROGRESS';

    const canManagerCloseTicket = user?.role === 'MANAGER'
        && isSupport
        && task.status === 'RESOLVED';

    const isReviewStep = task.status === 'IN_REVIEW' || task.status === 'REVIEW';
    const canReviewerStartReview = user?.role === 'REVIEWER'
        && canModifyTask
        && isAssignedReviewer
        && reviewerAssignmentAccepted
        && !isSupport
        && task.status === 'PENDING_REVIEW';
    const canReviewerApprove = user?.role === 'REVIEWER'
        && canModifyTask
        && isAssignedReviewer
        && reviewerAssignmentAccepted
        && !isSupport
        && isReviewStep;

    const approvalPending = Boolean(task.requiresApproval) && task.status === 'PENDING_APPROVAL';
    const canDirectorApprove = user?.role === 'DIRECTOR' && approvalPending;
    const canDirectorReturn = user?.role === 'DIRECTOR' && approvalPending;
    const canDirectorReject = user?.role === 'DIRECTOR' && approvalPending;

    const canApprove = canDirectorApprove;
    const canReturn = canDirectorReturn;
    const canReject = canDirectorReject;
    const canControlHold = user?.role === 'DIRECTOR'
        || user?.role === 'MANAGER'
        || (user?.role === 'STAFF' && isAssignedToUser);
    const canToggleHold = canControlHold
        && (task.status === 'ON_HOLD'
            ? Boolean(task.statusBeforeHold)
            : ['TODO', 'CONFIRMED', 'DOING', 'IN_PROGRESS', 'REVISION_REQUIRED',
                'RETURNED', 'SCHEDULED', 'POSTPONED', 'URGENT', 'ESCALATED'].includes(task.status));

    // Menu cập nhật trạng thái chung cho các loại task khác (không dùng dropdown chung cho SUPPORT)
    const canUpdateStatus = !isTerminal && !isSupport && (
        user?.role === 'MANAGER' && !isReviewOrApprovalStep && allowedNextStatuses.length > 0
        || user?.role === 'STAFF' && isAssignedToUser && !isReviewOrApprovalStep
        || user?.role === 'REVIEWER' && isAssignedReviewer && reviewerAssignmentAccepted
            && ['PENDING_REVIEW', 'IN_REVIEW'].includes(task.status)
            && allowedNextStatuses.length > 0
    ) || (!isTerminal && isSupport && user?.role === 'REVIEWER'
        && isAssignedReviewer
        && reviewerAssignmentAccepted
        && task.status === 'IN_PROGRESS');

    const canRate = isSupport
        && canModifyTask
        && task.creatorId === user?.id
        && ['RESOLVED', 'CLOSED'].includes(task.status)
        && !ticketRating;
    const canRequestDeadlineExtension = user?.role === 'MANAGER'
        ? canEdit
        : user?.role !== 'ADMIN' && isAssignedToUser;
    const canUpdateExecutionDetails = user?.role === 'STAFF' && isAssignedToUser
        && !isTerminal && task.status !== 'ON_HOLD' && !isReviewOrApprovalStep;
    const canHandover = task && !isTerminal && user?.role !== 'ADMIN'
        && (isAssignedToUser || task.creatorId === user?.id
            || user?.role === 'MANAGER' || user?.role === 'DIRECTOR');

    const displayedComments = groupCommentsByThread(comments);
    const renderCommentContent = (comment) => {
        if (comment.deleted || !comment.mentionedUsers?.length) return comment.content;
        const mentionUsers = [...comment.mentionedUsers]
            .filter((mentionedUser) => mentionedUser.fullName)
            .sort((first, second) => second.fullName.length - first.fullName.length);
        const content = comment.content;
        const nodes = [];
        let cursor = 0;
        while (cursor < content.length) {
            let match = null;
            mentionUsers.forEach((mentionedUser) => {
                const index = content.indexOf(`@${mentionedUser.fullName}`, cursor);
                if (index >= 0 && (!match || index < match.index)) {
                    match = { index, mentionedUser };
                }
            });
            if (!match) break;
            if (match.index > cursor) nodes.push(content.slice(cursor, match.index));
            const token = `@${match.mentionedUser.fullName}`;
            nodes.push(
                <Typography
                    key={`${match.mentionedUser.id}-${match.index}`}
                    component="button"
                    type="button"
                    variant="body2"
                    onClick={() => setMentionedProfile(match.mentionedUser)}
                    sx={{
                        p: 0,
                        border: 0,
                        bgcolor: 'transparent',
                        color: '#2563eb',
                        font: 'inherit',
                        fontWeight: 600,
                        cursor: 'pointer',
                        '&:hover': { textDecoration: 'underline' },
                    }}
                >
                    {token}
                </Typography>,
            );
            cursor = match.index + token.length;
        }
        if (cursor < content.length) nodes.push(content.slice(cursor));
        return nodes;
    };

    return (
        <Box className="fade-in">
            <style>{`
                @media print {
                    header, nav, aside, .MuiDrawer-root, .no-print { display: none !important; }
                    body { background: #fff !important; }
                    .MuiCard-root { box-shadow: none !important; border: 1px solid #ddd !important; break-inside: avoid; }
                }
            `}</style>
            {/* Header */}
            <Box display="flex" alignItems="center" gap={2} mb={3} flexWrap="wrap">
                <IconButton
                    className="no-print"
                    onClick={() => navigate('/tasks')}
                    sx={{ bgcolor: 'white', border: '1px solid #e2e8f0' }}
                >
                    <ArrowBack />
                </IconButton>
                <Box sx={{ flex: 1, minWidth: 250 }}>
                    <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                        <Typography
                            variant="caption"
                            color="primary"
                            fontWeight={600}
                            sx={{ fontFamily: 'monospace' }}
                        >
                            {task?.code}
                        </Typography>
                        <TaskTypeChip taskType={task?.taskType} />
                        <StatusChip status={task?.status} />
                        <PriorityChip priority={task?.priority} />
                        <SlaChip status={task?.slaStatus} deadline={task?.slaDeadline} />
                        {isOverdue && (
                            <Chip
                                label="Quá hạn"
                                size="small"
                                sx={{
                                    bgcolor: '#fef2f2',
                                    color: '#ef4444',
                                    fontWeight: 600,
                                    height: 22,
                                    fontSize: '0.7rem',
                                }}
                            />
                        )}
                    </Stack>
                    <Typography variant="h5" fontWeight={700}>
                        {task?.title}
                    </Typography>
                </Box>

                <Tooltip title="In phiếu công việc / biên bản bàn giao">
                    <Button
                        className="no-print"
                        variant="outlined"
                        startIcon={<Print />}
                        onClick={() => window.print()}
                        sx={{ borderColor: '#e2e8f0', color: '#475569' }}
                    >
                        In phiếu
                    </Button>
                </Tooltip>

                {canViewWatchDetails && (
                    <Button
                        className="no-print"
                        variant={task.isWatching ? 'contained' : 'outlined'}
                        startIcon={<Visibility />}
                        aria-haspopup="true"
                        aria-expanded={Boolean(watchDetailsAnchor)}
                        onClick={(event) => setWatchDetailsAnchor(event.currentTarget)}
                    >
                        Theo dõi
                    </Button>
                )}
                <Popover
                    open={Boolean(watchDetailsAnchor)}
                    anchorEl={watchDetailsAnchor}
                    onClose={() => setWatchDetailsAnchor(null)}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                    transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                >
                    <Box sx={{ p: 2.5, width: { xs: 'calc(100vw - 32px)', sm: 360 }, maxWidth: 'calc(100vw - 32px)' }}>
                        <Typography variant="subtitle1" fontWeight={700} mb={1.5}>
                            Thông tin theo dõi
                        </Typography>
                        <Stack spacing={1.25}>
                            {[
                                ['Người tạo', task.creatorName || 'Chưa có thông tin'],
                                ['Bộ phận', task.department || 'Chưa phân loại'],
                                ['Nguồn phát sinh', task.sourceType || 'Chưa khai báo'],
                                ['Số hiệu / mã tham chiếu', task.referenceCode || 'Chưa khai báo'],
                                ['Đơn vị liên quan', task.relatedUnit || 'Chưa khai báo'],
                                ['Trưởng bộ phận', task.supervisorName || 'Chưa được phân công'],
                                ['Người được giao', task.assigneeName || 'Chưa phân công'],
                                ['Người kiểm duyệt', task.reviewerName || 'Chưa gán'],
                            ].map(([label, value]) => (
                                <Box key={label}>
                                    <Typography variant="caption" color="text.secondary">{label}</Typography>
                                    <Typography variant="body2" fontWeight={500}>{value}</Typography>
                                </Box>
                            ))}
                            <Divider />
                            <Box>
                                <Typography variant="caption" color="text.secondary">Tiếp nhận công việc</Typography>
                                <Typography variant="body2" fontWeight={500}>
                                    {task.assignmentResponseStatus === 'ACCEPTED'
                                        ? `Đã tiếp nhận${task.assigneeName ? ` bởi ${task.assigneeName}` : ''}`
                                        : task.assignmentResponseStatus === 'DECLINED'
                                            ? `Đã từ chối${task.assigneeName ? ` bởi ${task.assigneeName}` : ''}`
                                            : task.assignmentResponseStatus === 'PENDING'
                                                ? 'Đang chờ xác nhận'
                                                : 'Chưa có thông tin'}
                                    {task.assignmentResponseAt
                                        && ` · ${dayjs(task.assignmentResponseAt).format('DD/MM/YYYY HH:mm')}`}
                                </Typography>
                            </Box>
                            <Box>
                                <Typography variant="caption" color="text.secondary">Phản hồi</Typography>
                                <Typography variant="body2">
                                    {task.assignmentDeclineReason
                                        || (task.assignmentResponseStatus === 'ACCEPTED'
                                            ? 'Đã xác nhận tiếp nhận công việc'
                                            : task.assignmentResponseStatus === 'DECLINED'
                                                ? 'Không có nội dung phản hồi'
                                                : 'Chưa có phản hồi')}
                                </Typography>
                            </Box>
                            <Box>
                                <Typography variant="caption" color="text.secondary">
                                    Người đang theo dõi ({task.watcherNames?.length || 0})
                                </Typography>
                                <Typography variant="body2" fontWeight={500}>
                                    {task.watcherNames?.length
                                        ? task.watcherNames.join(', ')
                                        : 'Chưa có người theo dõi'}
                                </Typography>
                            </Box>
                        </Stack>
                        <Divider sx={{ my: 1.5 }} />
                        <Button
                            fullWidth
                            variant={task.isWatching ? 'outlined' : 'contained'}
                            startIcon={task.isWatching ? <VisibilityOff /> : <Visibility />}
                            onClick={handleWatchToggle}
                            disabled={watchSaving}
                        >
                            {task.isWatching ? 'Bỏ theo dõi công việc' : 'Theo dõi công việc'}
                        </Button>
                    </Box>
                </Popover>

                {!isTerminal && <Stack className="no-print" direction="row" spacing={1} flexWrap="wrap">
                    {canToggleHold && (
                        <Tooltip title={task.status === 'ON_HOLD'
                            ? 'Tiếp tục công việc ở trạng thái trước khi tạm dừng'
                            : 'Tạm dừng công việc'}>
                            <Button
                                variant="outlined"
                                color="inherit"
                                startIcon={task.status === 'ON_HOLD' ? <PlayArrow /> : <AccessTime />}
                                onClick={() => handleStatusChange(
                                    task.status === 'ON_HOLD' ? task.statusBeforeHold : 'ON_HOLD'
                                )}
                            >
                                {task.status === 'ON_HOLD' ? 'Tiếp tục' : 'Tạm dừng'}
                            </Button>
                        </Tooltip>
                    )}
                    {/* ====== CÁC NÚT DÀNH CHO TICKET SỰ CỐ (SUPPORT) ====== */}
                    {isSupport && (
                        <>
                            {/* REVIEWER: Submit for review khi đang xử lý */}
                            {canReviewerSubmitReview && (
                                <Tooltip title="Chuyển Ticket sang Chờ duyệt (REVIEW) để QC tiến hành kiểm thử">
                                    <Button
                                        variant="contained"
                                        color="info"
                                        startIcon={<FactCheck />}
                                        sx={{ fontWeight: 600 }}
                                        onClick={() => handleStatusChange('REVIEW')}
                                    >
                                        Chuyển sang Chờ duyệt
                                    </Button>
                                </Tooltip>
                            )}

                            {/* REVIEWER: Quyết định QC (PASS / FAIL) khi đang chờ duyệt (REVIEW) */}
                            {canReviewerQcDecision && (
                                <>
                                    <Tooltip title="Chấp nhận kết quả xử lý (PASS) -> Chuyển sang ĐÃ GIẢI QUYẾT (RESOLVED)">
                                        <Button
                                            variant="contained"
                                            color="success"
                                            startIcon={<CheckCircle />}
                                            sx={{ fontWeight: 600 }}
                                            onClick={() => setApprovalDialog({ open: true, action: 'approve', note: '', type: 'reviewer' })}
                                        >
                                            ✓ Chấp nhận (PASS)
                                        </Button>
                                    </Tooltip>
                                    <Tooltip title="Kết quả cần chỉnh sửa; nhập lý do để kỹ sư biết nội dung cần khắc phục">
                                        <Button
                                            variant="outlined"
                                            color="warning"
                                            startIcon={<Cancel />}
                                            sx={{ fontWeight: 600 }}
                                            onClick={() => setApprovalDialog({ open: true, action: 'reject', note: '', type: 'reviewer' })}
                                        >
                                            Yêu cầu chỉnh sửa
                                        </Button>
                                    </Tooltip>
                                    <Tooltip title="Yêu cầu nhân viên tiếp tục xử lý mục tiêu công việc">
                                        <Button
                                            variant="outlined"
                                            color="error"
                                            startIcon={<PlayArrow />}
                                            sx={{ fontWeight: 600 }}
                                            onClick={() => setApprovalDialog({ open: true, action: 'redo', note: '', type: 'reviewer' })}
                                        >
                                            Trả thực hiện lại
                                        </Button>
                                    </Tooltip>
                                </>
                            )}

                            {/* STAFF được gán: Tiếp nhận xử lý khi OPEN */}
                            {canStaffAcceptAssignedTicket && (
                                <Tooltip title="Tiếp nhận ticket và chuyển trạng thái sang ĐANG XỬ LÝ">
                                    <Button
                                        variant="contained"
                                        color="primary"
                                        startIcon={<PlayArrow />}
                                        sx={{ fontWeight: 600 }}
                                        onClick={() => handleStatusChange('IN_PROGRESS')}
                                    >
                                        Tiếp nhận xử lý
                                    </Button>
                                </Tooltip>
                            )}

                            {/* Bất kỳ STAFF kỹ sư nào: Nhận xử lý sự cố này */}
                            {canStaffClaimTicket && (
                                <Tooltip title="Tiếp nhận giải quyết sự cố này ngay lập tức (gán cho bạn và chuyển sang Đang xử lý)">
                                    <Button
                                        variant="contained"
                                        color="primary"
                                        startIcon={<PlayArrow />}
                                        sx={{
                                            fontWeight: 600,
                                            background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                                        }}
                                        onClick={() => handleStatusChange('IN_PROGRESS')}
                                    >
                                        Nhận xử lý sự cố này
                                    </Button>
                                </Tooltip>
                            )}

                            {/* Người tạo ticket: Hủy ticket nếu tạo nhầm hoặc sự cố đã tự giải quyết */}
                            {canCreatorCancelTicket && (
                                <Tooltip title="Hủy bỏ ticket sự cố này">
                                    <Button
                                        variant="outlined"
                                        color="inherit"
                                        startIcon={<Close />}
                                        sx={{ fontWeight: 600, borderColor: '#cbd5e1', color: '#64748b' }}
                                        onClick={() => {
                                            if (window.confirm('Bạn có chắc chắn muốn hủy ticket sự cố này?')) {
                                                handleStatusChange('REJECTED');
                                            }
                                        }}
                                    >
                                        Hủy ticket
                                    </Button>
                                </Tooltip>
                            )}

                            {/* STAFF: Đã xử lý xong (RESOLVED) hoặc Gửi duyệt QC (REVIEW) */}
                            {canStaffResolveTicket && (
                                <Tooltip title="Đã khắc phục xong sự cố -> Chuyển sang ĐÃ GIẢI QUYẾT (RESOLVED)">
                                    <Button
                                        variant="contained"
                                        color="success"
                                        startIcon={<Done />}
                                        sx={{ fontWeight: 600 }}
                                        onClick={() => handleStatusChange('RESOLVED')}
                                    >
                                        Đã xử lý xong
                                    </Button>
                                </Tooltip>
                            )}
                            {canStaffSubmitReview && (
                                <Tooltip title="Gửi ticket sang bước kiểm thử chất lượng (Chờ duyệt QC)">
                                    <Button
                                        variant="outlined"
                                        color="warning"
                                        startIcon={<FactCheck />}
                                        sx={{ fontWeight: 600 }}
                                        onClick={() => handleStatusChange('REVIEW')}
                                    >
                                        Gửi duyệt QC
                                    </Button>
                                </Tooltip>
                            )}
                            {canStaffRework && (
                                <Tooltip title="Bắt đầu tiếp tục xử lý sự cố cần làm lại/chỉnh sửa">
                                    <Button
                                        variant="contained"
                                        color="warning"
                                        startIcon={<PlayArrow />}
                                        sx={{ fontWeight: 600, color: 'white' }}
                                        onClick={() => handleStatusChange('IN_PROGRESS')}
                                    >
                                        Tiếp tục xử lý
                                    </Button>
                                </Tooltip>
                            )}

                            {/* MANAGER: Phân công khi OPEN */}
                            {canManagerAssign && (
                                <Tooltip title="Phân công kỹ sư xử lý sự cố">
                                    <Button
                                        variant="contained"
                                        color="primary"
                                        startIcon={<AssignmentInd />}
                                        sx={{ fontWeight: 600 }}
                                        onClick={handleOpenAssignDialog}
                                    >
                                        Phân công
                                    </Button>
                                </Tooltip>
                            )}

                            {/* MANAGER: Đổi người xử lý khi IN_PROGRESS */}
                            {canManagerReassign && (
                                <Tooltip title="Đổi kỹ sư chịu trách nhiệm xử lý sự cố">
                                    <Button
                                        variant="outlined"
                                        color="inherit"
                                        startIcon={<AssignmentInd />}
                                        sx={{ fontWeight: 600, borderColor: '#cbd5e1' }}
                                        onClick={handleOpenAssignDialog}
                                    >
                                        Đổi người xử lý
                                    </Button>
                                </Tooltip>
                            )}

                            {/* MANAGER: Đóng Ticket khi RESOLVED */}
                            {canManagerCloseTicket && (
                                <Tooltip title="Đóng Ticket sau khi kiểm tra và nghiệm thu">
                                    <Button
                                        variant="contained"
                                        startIcon={<CheckCircle />}
                                        sx={{
                                            fontWeight: 600,
                                            bgcolor: '#334155',
                                            color: '#fff',
                                            '&:hover': { bgcolor: '#1e293b' },
                                        }}
                                        onClick={() => handleStatusChange('CLOSED')}
                                    >
                                        Đóng Ticket (Closed)
                                    </Button>
                                </Tooltip>
                            )}
                        </>
                    )}

                    {!isSupport && (
                        <>
                            {canReviewerStartReview && (
                                <Button
                                    variant="contained"
                                    color="info"
                                    startIcon={<FactCheck />}
                                    sx={{ fontWeight: 600 }}
                                    onClick={handleStartReview}
                                >
                                    Bắt đầu kiểm duyệt
                                </Button>
                            )}
                            {canReviewerApprove && (
                                <>
                                    <Tooltip title="Kiểm tra viên xác nhận kết quả kiểm thử thành công">
                                        <Button
                                            variant="contained"
                                            color="info"
                                            sx={{ fontWeight: 600 }}
                                            onClick={() => setApprovalDialog({ open: true, action: 'approve', note: '', type: 'reviewer' })}
                                        >
                                            ✓ Xác nhận kiểm thử
                                        </Button>
                                    </Tooltip>
                                    <Tooltip title="Kiểm tra viên từ chối – công việc cần chỉnh sửa">
                                        <Button
                                            variant="outlined"
                                            color="warning"
                                            sx={{ fontWeight: 600 }}
                                            onClick={() => setApprovalDialog({ open: true, action: 'reject', note: '', type: 'reviewer' })}
                                        >
                                            ✗ Yêu cầu chỉnh sửa
                                        </Button>
                                    </Tooltip>
                                    <Tooltip title="Yêu cầu nhân viên tiếp tục xử lý công việc">
                                        <Button
                                            variant="outlined"
                                            color="error"
                                            startIcon={<PlayArrow />}
                                            sx={{ fontWeight: 600 }}
                                            onClick={() => setApprovalDialog({ open: true, action: 'redo', note: '', type: 'reviewer' })}
                                        >
                                            Trả thực hiện lại
                                        </Button>
                                    </Tooltip>
                                </>
                            )}

                            {/* ——— Phê duyệt cho các công việc đang chờ BGD ——— */}
                            {canApprove && (
                                <Tooltip title="Phê duyệt công việc đang chờ Ban Giám Đốc">
                                    <Button
                                        variant="contained"
                                        color="success"
                                        sx={{ fontWeight: 600 }}
                                        onClick={() => setApprovalDialog({ open: true, action: 'approve', note: '', type: 'director' })}
                                    >
                                        Phê duyệt (BGD)
                                    </Button>
                                </Tooltip>
                            )}
                            {canReturn && (
                                <Tooltip title="Ban Giám Đốc yêu cầu nhân viên tiếp tục xử lý công việc">
                                    <Button
                                        variant="contained"
                                        color="warning"
                                        sx={{ fontWeight: 600, color: 'white' }}
                                        onClick={() => setApprovalDialog({ open: true, action: 'return', note: '', type: 'director' })}
                                    >
                                        Trả thực hiện lại (BGD)
                                    </Button>
                                </Tooltip>
                            )}
                            {canReject && (
                                <Tooltip title="Ban Giám Đốc từ chối công việc (kết thúc làm việc)">
                                    <Button
                                        variant="outlined"
                                        color="error"
                                        sx={{ fontWeight: 600 }}
                                        onClick={() => setApprovalDialog({ open: true, action: 'reject', note: '', type: 'director' })}
                                    >
                                        Từ chối (BGD)
                                    </Button>
                                </Tooltip>
                            )}
                        </>
                    )}
                    {canUpdateStatus && (
                        <>
                            <Button
                                variant="contained"
                                startIcon={<PlayArrow />}
                                onClick={(e) => setStatusMenu(e.currentTarget)}
                                sx={{
                                    background:
                                        'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                                }}
                            >
                                Cập nhật trạng thái
                            </Button>
                            <Menu
                                anchorEl={statusMenu}
                                open={Boolean(statusMenu)}
                                onClose={() => setStatusMenu(null)}
                                PaperProps={{ sx: { borderRadius: 2, minWidth: 220, mt: 1, p: 0.5 } }}
                            >
                                <Box sx={{ px: 2, py: 1, borderBottom: '1px solid #f1f5f9' }}>
                                    <Typography variant="caption" color="textSecondary" fontWeight={600}>
                                        {user?.role === 'MANAGER' && task.status === 'TODO'
                                            ? 'XÁC NHẬN TIẾP NHẬN CÔNG VIỆC'
                                            : 'CHUYỂN BƯỚC TIẾP THEO'}
                                    </Typography>
                                </Box>
                                {allowedNextStatuses.length > 0 ? (
                                    allowedNextStatuses.map((nextStatus) => {
                                        const config = STATUS_CONFIG[nextStatus] || {
                                            label: nextStatus,
                                            color: '#2563eb',
                                            bg: '#eff6ff',
                                        };
                                        return (
                                            <MenuItem
                                                key={nextStatus}
                                                onClick={() => handleStatusChange(nextStatus)}
                                                sx={{
                                                    borderRadius: 1.5,
                                                    my: 0.5,
                                                    mx: 0.5,
                                                    '&:hover': { bgcolor: config.bg || '#f8fafc' },
                                                }}
                                            >
                                                <ListItemIcon>
                                                    <Box
                                                        sx={{
                                                            width: 10,
                                                            height: 10,
                                                            borderRadius: '50%',
                                                            bgcolor: config.color,
                                                        }}
                                                    />
                                                </ListItemIcon>
                                                <Typography variant="body2" fontWeight={600} sx={{ color: config.color }}>
                                                    {config.label}
                                                </Typography>
                                            </MenuItem>
                                        );
                                    })
                                ) : (
                                    <MenuItem disabled>
                                        <Typography variant="caption" color="textSecondary">
                                            Đã kết thúc quy trình (Không còn trạng thái kế tiếp)
                                        </Typography>
                                    </MenuItem>
                                )}
                            </Menu>
                        </>
                    )}
                    {canEdit && (
                        <Button
                            variant="outlined"
                            startIcon={<AssignmentInd />}
                            onClick={() => setFormDialog({
                                open: true, task: null, initialParentTask: task, mode: 'create-child',
                            })}
                            sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                        >
                            Tạo công việc con
                        </Button>
                    )}
                    {canEdit && (
                        <Button
                            variant="outlined"
                            startIcon={<Edit />}
                            onClick={() => setFormDialog({
                                open: true, task, initialParentTask: null, mode: 'edit',
                            })}
                            sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                        >
                            Sửa
                        </Button>
                    )}
                    {['MANAGER', 'DIRECTOR'].includes(user?.role) && (
                        <Button
                            variant="outlined"
                            startIcon={<ContentCopy />}
                            onClick={handleDuplicate}
                            sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                        >
                            Sao chép
                        </Button>
                    )}
                    {canRequestDeadlineExtension && !isTerminal && (
                        <Button
                            variant="outlined"
                            startIcon={<EventRepeat />}
                            onClick={() => setDeadlineDialog({
                                open: true, dueDate: '', reason: '', reasonCategory: 'OTHER',
                                impactStartAt: '', impactEndAt: '', recoveryPlan: '',
                                evidenceAttachmentIds: [], loading: false,
                            })}
                            sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                        >
                            Đề xuất gia hạn
                        </Button>
                    )}
                    {canDelete && (
                        <Button
                            variant="outlined"
                            color="error"
                            startIcon={<Delete />}
                            onClick={() =>
                                setDeleteDialog({ open: true, task, loading: false })
                            }
                        >
                            Lưu trữ / Xóa
                        </Button>
                    )}
                </Stack>}
            </Box>

            {canRespondToAssignment && (
                <Paper
                    elevation={0}
                    sx={{ mb: 3, p: 2, border: '1px solid #bfdbfe', bgcolor: '#eff6ff' }}
                >
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
                        <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
                            Bạn được giao phụ trách công việc này. Vui lòng xác nhận tiếp nhận hoặc từ chối kèm lý do.
                        </Typography>
                        <Button
                            variant="contained"
                            startIcon={<CheckCircle />}
                            onClick={() => handleAssignmentResponse(true)}
                        >
                            Tiếp nhận
                        </Button>
                        <Button
                            variant="outlined"
                            color="error"
                            startIcon={<Cancel />}
                            onClick={() => setAssignmentResponseDialog({
                                open: true, reason: '', loading: false,
                                declineCategory: '',
                            })}
                        >
                            Từ chối có lý do
                        </Button>
                    </Stack>
                </Paper>
            )}

            {canRespondToReviewerAssignment && (
                <Paper
                    elevation={0}
                    sx={{ mb: 3, p: 2, border: '1px solid #c4b5fd', bgcolor: '#f5f3ff' }}
                >
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
                        <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
                            Bạn được giao kiểm duyệt công việc này. Hãy xem kết quả và tài liệu liên quan rồi xác nhận tiếp nhận.
                        </Typography>
                        <Button
                            variant="contained"
                            startIcon={<CheckCircle />}
                            onClick={() => handleReviewerAssignmentResponse(true)}
                        >
                            Tiếp nhận kiểm duyệt
                        </Button>
                        <Button
                            variant="outlined"
                            color="error"
                            startIcon={<Cancel />}
                            onClick={() => setReviewerResponseDialog({
                                open: true, reason: '', declineCategory: '', loading: false,
                            })}
                        >
                            Từ chối kiểm duyệt
                        </Button>
                    </Stack>
                </Paper>
            )}

            {canAssignReviewer && (
                <Paper
                    elevation={0}
                    sx={{
                        mb: 3,
                        p: 2,
                        border: '1px solid #fed7aa',
                        bgcolor: '#fff7ed',
                    }}
                >
                    {workloadAvailable === false && (
                        <Alert severity="info" sx={{ mb: 1.5 }}>
                            Dữ liệu tải việc hiện chưa khả dụng; bạn vẫn có thể chọn kiểm tra viên.
                        </Alert>
                    )}
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
                        <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
                            {task.reviewerAssignmentResponseStatus === 'DECLINED'
                                ? 'Reviewer đã từ chối; hãy điều phối người kiểm duyệt khác.'
                                : task.reviewerId
                                    ? 'Thay đổi người kiểm duyệt.'
                                    : 'Công việc này chưa có người kiểm duyệt.'}
                        </Typography>
                        <FormControl size="small" sx={{ minWidth: 220 }}>
                            <InputLabel id="reviewer-assign-label">Người kiểm duyệt</InputLabel>
                            <Select
                                labelId="reviewer-assign-label"
                                value={selectedReviewerId}
                                label="Người kiểm duyệt"
                                displayEmpty
                                onChange={(event) => setSelectedReviewerId(event.target.value)}
                            >
                                <MenuItem value="" disabled>
                                    {reviewers.length === 0
                                        ? 'Chưa có Kiểm tra viên đang hoạt động'
                                        : '-- Chọn người kiểm duyệt --'}
                                </MenuItem>
                                {reviewers.map((reviewer) => (
                                    <MenuItem key={reviewer.id} value={String(reviewer.id)}>
                                        <Box>
                                            <Typography variant="body2">
                                                {reviewer.fullName} ({reviewer.username})
                                            </Typography>
                                            <WorkloadSummary
                                                person={reviewer}
                                                workload={workloadByUser[String(reviewer.id)]}
                                            />
                                        </Box>
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <Button
                            variant="contained"
                            onClick={handleAssignReviewer}
                            disabled={reviewerSaving || reviewers.length === 0}
                        >
                            {reviewerSaving
                                ? 'Đang lưu...'
                                : task.reviewerId ? 'Cập nhật người kiểm duyệt' : 'Gán người kiểm duyệt'}
                        </Button>
                    </Stack>
                </Paper>
            )}

            {user?.role === 'REVIEWER'
                && ['REVIEW', 'PENDING_REVIEW', 'IN_REVIEW'].includes(task.status)
                && task.reviewerId !== user.id
                && (
                    <Paper
                        role="status"
                        elevation={0}
                        sx={{ mb: 3, px: 2, py: 1.5, bgcolor: '#f1f5f9', color: '#475569' }}
                    >
                        <Typography variant="body2" fontWeight={600}>
                            Không có quyền thao tác. Công việc được giao cho kiểm tra viên khác.
                        </Typography>
                    </Paper>
                )}

            <Grid container spacing={3}>
                {/* Main */}
                <Grid item xs={12} md={8}>
                    <Card sx={{ mb: 2.5, border: '1px solid #dbeafe', bgcolor: '#f8fbff' }}>
                        <CardContent>
                            <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
                                Trạng thái hiện tại và Việc cần thực hiện
                            </Typography>
                            {task.isBlocked && (
                                <Alert severity="warning" sx={{ mb: 1.5 }}>
                                    Công việc đang bị chặn bởi công việc phụ thuộc chưa hoàn thành:{' '}
                                    {task.blockingDependencyCodes?.join(', ') || 'Chưa xác định'}
                                </Alert>
                            )}
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" color="text.secondary">Trạng thái công việc</Typography>
                                    <Typography variant="body2" fontWeight={700}>
                                        {STATUS_CONFIG[task.status]?.label || task.status}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" color="text.secondary">Người chịu trách nhiệm</Typography>
                                    <Typography variant="body2" fontWeight={700}>
                                        {task.assigneeName || 'Chưa phân công'}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" color="text.secondary">Việc cần thực hiện tiếp theo</Typography>
                                    <Typography variant="body2">
                                        {task.allowedNextStatuses?.length
                                                ? task.allowedNextStatuses.map((status) => STATUS_CONFIG[status]?.label || status).join(', ')
                                            : 'Chờ xử lý hoặc công việc đã kết thúc'}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" color="text.secondary">Người/bộ phận tiếp nhận</Typography>
                                    <Typography variant="body2">
                                        {task.reviewerName
                                            || task.assigneeName
                                            || 'Chưa xác định'}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12}>
                                    <Typography variant="caption" color="text.secondary">Thời hạn / SLA</Typography>
                                    <Typography variant="body2">
                                        {task.dueDate ? dayjs(task.dueDate).format('DD/MM/YYYY HH:mm') : 'Chưa thiết lập'}
                                        {task.slaDeadline && (
                                            <> · SLA còn {task.slaRemainingMinutes == null
                                                ? '—'
                                                : task.slaRemainingMinutes >= 0
                                                    ? `${Math.floor(task.slaRemainingMinutes / 60)} giờ ${task.slaRemainingMinutes % 60} phút`
                                                    : `đã quá ${Math.abs(Math.floor(task.slaRemainingMinutes / 60))} giờ`}</>
                                        )}
                                    </Typography>
                                </Grid>
                            </Grid>
                        </CardContent>
                    </Card>

                    {!task.parentTask && workflow?.stepHistory?.length > 0 && (
                        <Card sx={{ mb: 2.5 }}>
                            <CardContent>
                                <Typography variant="subtitle1" fontWeight={800} mb={1}>
                                    Tiến trình xử lý
                                </Typography>
                                <Stepper orientation="vertical" activeStep={
                                    Math.max(0, workflow.stepHistory.findIndex((step) =>
                                        step.stepOrder === workflow.activeStepOrder && !step.completedAt))
                                }>
                                    {workflow.stepHistory.map((step) => {
                                        const isReturned = step.result === 'RETURNED';
                                        const isCompleted = Boolean(step.completedAt) || ['APPROVED', 'QUALITY_PASSED', 'COMPLETED', 'SKIPPED'].includes(step.result);
                                        return (
                                            <Step key={step.id || `${step.stepOrder}-${step.stepName}`} completed={isCompleted}>
                                                <StepLabel
                                                    sx={{ '& .MuiStepLabel-label': { fontWeight: isReturned ? 800 : 600 } }}
                                                    error={isReturned}
                                                >
                                                    {step.stepName}
                                                    {isReturned ? ' — Trả lại' : isCompleted ? ' — Hoàn thành' : step.startedAt ? ' — Đang xử lý' : ' — Chờ'}
                                                </StepLabel>
                                                <StepContent>
                                                    <Typography variant="body2" color="text.secondary">
                                                        Phụ trách: {step.responsibleUserName
                                                            || ({ STAFF: 'Nhân viên', MANAGER: 'Trưởng bộ phận', DIRECTOR: 'Ban Giám đốc', REVIEWER: 'Kiểm duyệt viên' }[step.responsibleRole])
                                                            || 'Chưa xác định'}
                                                        {step.handledByName ? ` · Xử lý bởi ${step.handledByName}` : ''}
                                                    </Typography>
                                                    {step.note && (
                                                        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                                                            Kết quả: {step.note}
                                                        </Typography>
                                                    )}
                                                </StepContent>
                                            </Step>
                                        );
                                    })}
                                </Stepper>
                            </CardContent>
                        </Card>
                    )}

                    {/* Hướng dẫn luồng xử lý và người phụ trách cho Ticket Sự cố */}
                    {isSupport && (
                        <Paper
                            elevation={0}
                            sx={{
                                p: 2,
                                mb: 2.5,
                                borderRadius: 2.5,
                                border: '1px solid',
                                borderColor:
                                    task.status === 'RESOLVED' || task.status === 'CLOSED'
                                        ? '#bbf7d0'
                                        : task.status === 'REVIEW'
                                            ? '#fde68a'
                                            : '#bfdbfe',
                                bgcolor:
                                    task.status === 'RESOLVED' || task.status === 'CLOSED'
                                        ? '#f0fdf4'
                                        : task.status === 'REVIEW'
                                            ? '#fffbeb'
                                            : '#eff6ff',
                            }}
                        >
                            <Stack direction="row" spacing={1.5} alignItems="flex-start">
                                <Box
                                    sx={{
                                        width: 34,
                                        height: 34,
                                        borderRadius: 2,
                                        bgcolor:
                                            task.status === 'RESOLVED' || task.status === 'CLOSED'
                                                ? '#22c55e'
                                                : task.status === 'REVIEW'
                                                    ? '#f59e0b'
                                                    : '#3b82f6',
                                        color: 'white',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flexShrink: 0,
                                        mt: 0.2,
                                    }}
                                >
                                    <TrendingUp sx={{ fontSize: 20 }} />
                                </Box>
                                <Box sx={{ flex: 1 }}>
                                    <Typography variant="subtitle2" fontWeight={700} sx={{ color: '#0f172a', fontSize: '0.875rem' }}>
                                        Tiến trình: {STATUS_CONFIG[task.status]?.label || task.status}
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: '#475569', mt: 0.25, fontSize: '0.825rem', lineHeight: 1.5 }}>
                                        {task.status === 'OPEN' && (
                                            canStaffAcceptAssignedTicket
                                                ? 'Sự cố đã được giao cho bạn. Vui lòng bấm "Tiếp nhận xử lý".'
                                                : user?.role === 'STAFF'
                                                    ? 'Sự cố mới mở. Bạn có thể bấm "Nhận xử lý sự cố này".'
                                                    : user?.role === 'MANAGER'
                                                        ? 'Sự cố mới mở. Vui lòng phân công kỹ sư xử lý.'
                                                        : 'Sự cố đang chờ kỹ sư tiếp nhận xử lý.'
                                        )}
                                        {task.status === 'IN_PROGRESS' && (
                                            isAssignedToUser
                                                ? 'Bạn đang xử lý sự cố. Hoàn tất sửa lỗi, bấm "Đã xử lý xong" hoặc "Gửi duyệt QC".'
                                                : user?.role === 'REVIEWER'
                                                    ? 'Kỹ sư đang xử lý. Bạn có thể bấm "Chuyển sang Chờ duyệt" khi cần kiểm thử.'
                                                    : `Kỹ sư ${task.assigneeName || 'kỹ thuật'} đang khắc phục sự cố.`
                                        )}
                                        {task.status === 'REVIEW' && (
                                            user?.role === 'REVIEWER'
                                                ? task.reviewerId === user.id
                                                    ? 'Vui lòng kiểm thử thực tế và chọn chấp nhận, yêu cầu chỉnh sửa hoặc trả thực hiện lại.'
                                                    : 'Không có quyền thao tác. Công việc được giao cho kiểm tra viên khác.'
                                                : 'Đang chờ Kiểm tra viên (Reviewer) kiểm thử kết quả.'
                                        )}
                                        {task.status === 'RESOLVED' && (
                                            task.creatorId === user?.id && !ticketRating
                                                ? 'Sự cố đã giải quyết. Vui lòng kiểm tra lại và gửi Đánh giá bên dưới.'
                                                : user?.role === 'MANAGER'
                                                    ? 'Sự cố đã xử lý xong. Vui lòng nghiệm thu và bấm "Đóng Ticket".'
                                                    : 'Sự cố đã giải quyết, đang chờ nghiệm thu và đóng ticket.'
                                        )}
                                        {task.status === 'CLOSED' && 'Ticket sự cố đã hoàn tất và đóng quy trình.'}
                                        {task.status === 'REJECTED' && 'Ticket sự cố đã kết thúc (đã hủy hoặc từ chối).'}
                                    </Typography>
                                </Box>
                            </Stack>
                        </Paper>
                    )}

                    {/* Tabs */}
                    <Card>
                        <Box sx={{ borderBottom: '1px solid #f1f5f9' }}>
                            <Tabs
                                value={tab}
                                onChange={(e, v) => setTab(v)}
                                sx={{
                                    px: 2,
                                    '& .MuiTab-root': {
                                        textTransform: 'none',
                                        fontWeight: 600,
                                    },
                                }}
                            >
                                <Tab label="Mô tả" />
                                <Tab disabled={!canContribute} label={`Bình luận (${comments.length})`} />
                                <Tab disabled={!canContribute} label={`File (${attachments.length})`} />
                                <Tab label={`Lịch sử (${history.length})`} />
                                <Tab
                                    disabled={!isReviewOrApprovalStep}
                                    label="QC / Phê duyệt"
                                />
                                <Tab label="Vấn đề phát sinh" />
                            </Tabs>
                        </Box>

                        <CardContent sx={{ p: 3 }}>
                            {/* Description Tab */}
                            {tab === 0 && (
                                <Box>
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            whiteSpace: 'pre-wrap',
                                            lineHeight: 1.8,
                                            color: '#334155',
                                        }}
                                    >
                                        {task?.description || 'Chưa có mô tả'}
                                    </Typography>
                                    <Divider sx={{ my: 2 }} />
                                    {isSupport && (
                                        <>
                                            <Typography variant="subtitle2" fontWeight={700} mb={1}>Phạm vi sự cố</Typography>
                                            <Grid container spacing={1}>
                                                <Grid item xs={12} sm={4}>
                                                    <Typography variant="caption" color="text.secondary">Loại sự cố</Typography>
                                                    <Typography variant="body2">{task.categoryName || 'Chưa phân loại'}</Typography>
                                                </Grid>
                                                <Grid item xs={12} sm={4}>
                                                    <Typography variant="caption" color="text.secondary">Mức độ ảnh hưởng</Typography>
                                                    <Typography variant="body2">
                                                        {TICKET_IMPACT_LABELS[task.supportImpactLevel] || 'Chưa khai báo'}
                                                    </Typography>
                                                </Grid>
                                                <Grid item xs={12} sm={4}>
                                                    <Typography variant="caption" color="text.secondary">Đối tượng bị ảnh hưởng</Typography>
                                                    <Typography variant="body2">
                                                        {TICKET_SCOPE_LABELS[task.affectedScope] || 'Chưa khai báo'}
                                                    </Typography>
                                                </Grid>
                                            </Grid>
                                            <Divider sx={{ my: 2 }} />
                                        </>
                                    )}
                                    <Typography variant="subtitle2" fontWeight={700} mb={1}>Thông tin tham chiếu</Typography>
                                    <Grid container spacing={1}>
                                        <Grid item xs={12} sm={4}>
                                            <Typography variant="caption" color="text.secondary">Nguồn phát sinh</Typography>
                                            <Typography variant="body2">{task.sourceType || 'Chưa xác định'}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={4}>
                                            <Typography variant="caption" color="text.secondary">Số/mã tham chiếu</Typography>
                                            <Typography variant="body2">{task.referenceCode || '—'}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={4}>
                                            <Typography variant="caption" color="text.secondary">Đơn vị liên quan</Typography>
                                            <Typography variant="body2">{task.relatedUnit || '—'}</Typography>
                                        </Grid>
                                    </Grid>
                                    <Divider sx={{ my: 2 }} />
                                    <Stack spacing={1}>
                                        <Typography variant="subtitle2" fontWeight={700}>Kết quả & thời gian thực tế</Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Tiến độ: {task.progress ?? 0}%
                                        </Typography>
                                        <LinearProgress
                                            variant="determinate"
                                            value={Math.min(100, Math.max(0, task.progress ?? 0))}
                                        />
                                        <Typography variant="body2" color="text.secondary">
                                            Bàn giao: {task.deliverable || 'Chưa ghi nhận'}
                                        </Typography>
                                        {task.handoverAt && (
                                            <Typography variant="body2" color="text.secondary">
                                                Đã bàn giao: {task.handoverNote}
                                                {' · '}Người bàn giao: {task.handedOverByName || '—'}
                                                {' · '}Người tiếp nhận: {task.handoverRecipientName || '—'}
                                                {' · '}Thời điểm: {dayjs(task.handoverAt).format('DD/MM/YYYY HH:mm')}
                                            </Typography>
                                        )}
                                        <Typography variant="body2" color="text.secondary">
                                            Bắt đầu thực tế: {task.actualStartedAt ? dayjs(task.actualStartedAt).format('DD/MM/YYYY HH:mm') : '—'}
                                            {' · '}Hoàn thành thực tế: {task.completedAt ? dayjs(task.completedAt).format('DD/MM/YYYY HH:mm') : '—'}
                                            {' · '}Thời lượng: {task.actualHours ?? '—'} giờ
                                            {task.pausedMinutes != null && task.pausedMinutes > 0
                                                ? ` · Thời gian tạm dừng: ${task.pausedMinutes} phút`
                                                : ''}
                                        </Typography>
                                        {task.delayReason && (
                                            <Typography variant="body2" color="warning.main">
                                                Lý do chậm/trễ: {task.delayReason}
                                            </Typography>
                                        )}
                                        {(task.delayReasonCategory || task.delayNature) && (
                                            <Typography variant="body2" color="text.secondary">
                                                Phân loại trễ: {task.delayReasonCategory || 'CHƯA GHI NHẬN'}
                                                {' · Tính chất: '}
                                                {task.delayNature === 'SUBJECTIVE'
                                                    ? 'Chủ quan'
                                                    : task.delayNature === 'OBJECTIVE'
                                                        ? 'Khách quan'
                                                        : 'Chưa xác định'}
                                            </Typography>
                                        )}
                                        {task.waitingFor && (
                                            <Alert severity={task.isBlocked ? 'warning' : 'info'} sx={{ mt: 1 }}>
                                                Đang chờ: {task.waitingForName ? `${task.waitingForName} - ` : ''}
                                                {task.waitingReason || task.waitingFor}
                                                {task.waitingSince
                                                    ? ` · Đã chờ ${dayjs(task.waitingSince).fromNow(true)}`
                                                    : ''}
                                            </Alert>
                                        )}
                                        <Typography variant="body2" color="text.secondary">
                                            Người phối hợp: {task.collaboratorNames?.join(', ') || 'Chưa có'}
                                        </Typography>
                                        <Box sx={{ mt: 1 }}>
                                            <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>
                                                Công việc liên quan
                                            </Typography>
                                            <Stack spacing={1.5}>
                                                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                                                    <Typography variant="subtitle2" fontWeight={700}>Công việc cha</Typography>
                                                    {task.parentTask ? (
                                                        <Stack spacing={0.75} sx={{ mt: 0.75 }}>
                                                            <Button
                                                                size="small"
                                                                variant="text"
                                                                sx={{ justifyContent: 'flex-start', px: 0, textTransform: 'none' }}
                                                                onClick={() => navigate(`/tasks/${task.parentTask.id}`)}
                                                            >
                                                                {task.parentTask.code || `#${task.parentTask.id}`} — {task.parentTask.title}
                                                            </Button>
                                                            <Typography variant="body2" color="text.secondary">
                                                                Người phụ trách: {task.parentTask.assigneeName || 'Chưa gán'}
                                                            </Typography>
                                                            <Stack direction="row" spacing={1} alignItems="center">
                                                                <StatusChip status={task.parentTask.status} />
                                                                <Typography variant="caption">
                                                                    Tiến độ: {task.parentTask.progress ?? 0}%
                                                                </Typography>
                                                            </Stack>
                                                        </Stack>
                                                    ) : (
                                                        <Chip size="small" sx={{ mt: 0.75 }} label="Đây là công việc cấp cao nhất" />
                                                    )}
                                                </Paper>

                                                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                                                    <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap>
                                                        <Typography variant="subtitle2" fontWeight={700}>
                                                            Công việc con ({String(task.subtaskCount ?? task.subtasks?.length ?? 0).padStart(2, '0')})
                                                        </Typography>
                                                        {canEdit && (
                                                            <Button
                                                                size="small"
                                                                startIcon={<Add />}
                                                                onClick={() => setFormDialog({
                                                                    open: true, task: null, initialParentTask: task, mode: 'create-child',
                                                                })}
                                                            >
                                                                Tạo công việc con
                                                            </Button>
                                                        )}
                                                    </Stack>
                                                    {(task.subtaskCount ?? 0) > 0 && (
                                                        <Box sx={{ mt: 1 }}>
                                                            <Typography variant="caption" fontWeight={700}>
                                                                Tiến độ tổng hợp: {task.overallSubtaskProgress ?? 0}%
                                                            </Typography>
                                                            <LinearProgress
                                                                variant="determinate"
                                                                value={Math.min(100, Math.max(0, task.overallSubtaskProgress ?? 0))}
                                                                sx={{ my: 0.75 }}
                                                            />
                                                            <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
                                                                <Chip size="small" label={`Tổng: ${task.subtaskCount ?? 0}`} />
                                                                <Chip size="small" color="success" label={`Hoàn thành: ${task.completedSubtaskCount ?? 0}`} />
                                                                <Chip size="small" color="primary" label={`Đang thực hiện: ${task.inProgressSubtaskCount ?? 0}`} />
                                                                <Chip size="small" label={`Chờ xử lý: ${task.waitingSubtaskCount ?? 0}`} />
                                                            </Stack>
                                                        </Box>
                                                    )}
                                                    {task.subtasks?.length ? (
                                                        <Stack spacing={0.75} sx={{ mt: 1 }}>
                                                            {task.subtasks.map((subtask) => (
                                                                <Paper
                                                                    key={subtask.id}
                                                                    variant="outlined"
                                                                    sx={{ p: 1, borderRadius: 1.5, cursor: 'pointer', '&:hover': { bgcolor: '#f8fafc' } }}
                                                                    onClick={() => navigate(`/tasks/${subtask.id}`)}
                                                                >
                                                                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between">
                                                                        <Box sx={{ minWidth: 0 }}>
                                                                            <Typography variant="body2" fontWeight={700}>
                                                                                {subtask.code || `#${subtask.id}`} — {subtask.title}
                                                                            </Typography>
                                                                            <Typography variant="caption" color="text.secondary">
                                                                                Người phụ trách: {subtask.assigneeName || 'Chưa gán'}
                                                                                {subtask.dueDate ? ` · Hạn: ${dayjs(subtask.dueDate).format('DD/MM/YYYY')}` : ''}
                                                                            </Typography>
                                                                        </Box>
                                                                        <Stack direction="row" spacing={0.75} alignItems="center">
                                                                            <StatusChip status={subtask.status} />
                                                                            <Typography variant="caption">{subtask.progress ?? 0}%</Typography>
                                                                        </Stack>
                                                                    </Stack>
                                                                </Paper>
                                                            ))}
                                                        </Stack>
                                                    ) : (
                                                        <Box sx={{ py: 1.5, textAlign: 'center' }}>
                                                            <Typography variant="body2" fontWeight={600}>Chưa có công việc con</Typography>
                                                            <Typography variant="caption" color="text.secondary">
                                                                Bạn có thể chia công việc hiện tại thành các nhiệm vụ nhỏ hơn.
                                                            </Typography>
                                                        </Box>
                                                    )}
                                                </Paper>

                                                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                                                    <Typography variant="subtitle2" fontWeight={700}>Công việc phụ thuộc</Typography>
                                                    {task.dependencies?.length ? (
                                                        <Stack spacing={0.75} sx={{ mt: 0.75 }}>
                                                            {task.dependencies.map((dependency) => (
                                                                <Stack
                                                                    key={dependency.id}
                                                                    direction={{ xs: 'column', sm: 'row' }}
                                                                    spacing={1}
                                                                    alignItems={{ sm: 'center' }}
                                                                    justifyContent="space-between"
                                                                >
                                                                    <Box>
                                                                        <Typography variant="body2" fontWeight={700}>
                                                                            {dependency.code || `#${dependency.id}`} — {dependency.title}
                                                                        </Typography>
                                                                        <Typography variant="caption" color="text.secondary">
                                                                            Điều kiện: hoàn thành trước khi bắt đầu công việc hiện tại
                                                                        </Typography>
                                                                    </Box>
                                                                    <Button
                                                                        size="small"
                                                                        variant="outlined"
                                                                        color={task.blockingDependencyCodes?.includes(dependency.code) ? 'warning' : 'primary'}
                                                                        onClick={() => navigate(`/tasks/${dependency.id}`)}
                                                                    >
                                                                        Xem chi tiết
                                                                    </Button>
                                                                </Stack>
                                                            ))}
                                                        </Stack>
                                                    ) : (
                                                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                                                            Không có công việc phụ thuộc
                                                        </Typography>
                                                    )}
                                                </Paper>
                                            </Stack>
                                        </Box>
                                        {canUpdateExecutionDetails && (
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                onClick={() => setExecutionDialog({
                                                    open: true,
                                                    updateNote: '',
                                                    deliverable: task.deliverable || '',
                                                    actualHours: task.actualHours ?? '',
                                                    delayReason: task.delayReason || '',
                                                    delayReasonCategory: task.delayReasonCategory || '',
                                                    delayNature: task.delayNature || 'UNDETERMINED',
                                                    progress: task.progress ?? 0,
                                                    loading: false,
                                                })}
                                            >
                                                Cập nhật kết quả thực hiện
                                            </Button>
                                        )}
                                        {canHandover && (
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                startIcon={<AssignmentInd />}
                                                onClick={handleOpenHandover}
                                            >
                                                {task.handoverAt ? 'Cập nhật bàn giao' : 'Ghi nhận bàn giao'}
                                            </Button>
                                        )}
                                    </Stack>
                                    {(task?.requiresApproval || task?.reviewedByName || task?.approvedByName) && (
                                        <Box sx={{ mt: 2 }}>
                                            <Typography variant="body2" fontWeight={600}>
                                                Kiểm thử của Kiểm tra viên
                                            </Typography>
                                            <Typography variant="body2" color="textSecondary">
                                                {task.reviewedByName
                                                    ? `${task.reviewedByName}${task.reviewedAt ? ` · ${dayjs(task.reviewedAt).format('DD/MM/YYYY HH:mm')}` : ''}${task.reviewNote ? ` · ${task.reviewNote}` : ''}`
                                                    : 'Chưa kiểm thử'}
                                            </Typography>
                                            <Typography variant="body2" fontWeight={600} sx={{ mt: 1 }}>
                                                Kết thúc công việc
                                            </Typography>
                                            <Typography variant="body2" color="textSecondary">
                                                {task.approvedByName
                                                    ? `${task.approvedByName}${task.approvedAt ? ` · ${dayjs(task.approvedAt).format('DD/MM/YYYY HH:mm')}` : ''}${task.approvalNote ? ` · ${task.approvalNote}` : ''}`
                                                    : `Trạng thái: ${STATUS_CONFIG[task.status]?.label || task.status}`}
                                            </Typography>
                                        </Box>
                                    )}
                                    {task?.taskType === 'SUPPORT' && (ticketRating || canRate) && (
                                        <Box sx={{ mt: 3, p: 2, bgcolor: '#f8fafc', borderRadius: 2 }}>
                                            <Typography variant="subtitle1" fontWeight={600} mb={1}>
                                                Đánh giá ticket hỗ trợ
                                            </Typography>
                                            {ticketRating ? (
                                                <Stack spacing={1}>
                                                    <Rating value={ticketRating.rating} readOnly />
                                                    <Typography variant="body2">
                                                        {ticketRating.feedback || 'Không có nhận xét'}
                                                    </Typography>
                                                </Stack>
                                            ) : (
                                                <Stack spacing={1.5} alignItems="flex-start">
                                                    <Rating
                                                        value={ratingValue}
                                                        onChange={(event, value) => value && setRatingValue(value)}
                                                    />
                                                    <TextField
                                                        fullWidth
                                                        multiline
                                                        minRows={2}
                                                        label="Nhận xét (không bắt buộc)"
                                                        value={ratingFeedback}
                                                        onChange={(event) => setRatingFeedback(event.target.value)}
                                                    />
                                                    <Button variant="contained" onClick={handleRatingSubmit}>
                                                        Gửi đánh giá
                                                    </Button>
                                                </Stack>
                                            )}
                                        </Box>
                                    )}
                                </Box>
                            )}

                            {tab === 5 && (
                                <IssueManagement
                                    embedded
                                    taskId={id}
                                    task={{ code: task?.code, title: task?.title }}
                                />
                            )}

                            {/* Comments Tab */}
                            {tab === 1 && (
                                <Box>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        placeholder="Tìm trong bình luận..."
                                        value={commentSearch}
                                        onChange={(event) => setCommentSearch(event.target.value)}
                                        InputProps={{
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <Search fontSize="small" />
                                                </InputAdornment>
                                            ),
                                        }}
                                        sx={{ mb: 2.5 }}
                                    />
                                    {commentsLoading && <LinearProgress sx={{ mb: 2 }} />}
                                    {!commentsLoading && comments.length === 0 && (
                                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                            {commentSearch ? 'Không tìm thấy bình luận phù hợp.' : 'Chưa có bình luận.'}
                                        </Typography>
                                    )}
                                    {comments.find((comment) => comment.pinned) && (
                                        <Alert
                                            severity="info"
                                            icon={<PushPin fontSize="small" />}
                                            sx={{ mb: 2, alignItems: 'center' }}
                                        >
                                            <Typography variant="body2" fontWeight={700}>
                                                Bình luận được ghim
                                            </Typography>
                                            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                                                {comments.find((comment) => comment.pinned)?.content}
                                            </Typography>
                                        </Alert>
                                    )}
                                    {displayedComments.map((c) => (
                                        <Box
                                            key={c.id}
                                            id={`comment-${c.id}`}
                                            sx={{
                                                display: 'flex',
                                                gap: 2,
                                                mb: 2.5,
                                                ml: c.parentCommentId ? { xs: 2, sm: 5 } : 0,
                                                pl: c.parentCommentId ? 2 : 0,
                                                borderLeft: c.parentCommentId ? '2px solid #cbd5e1' : 'none',
                                            }}
                                        >
                                            <Avatar
                                                sx={{
                                                    width: 40,
                                                    height: 40,
                                                    bgcolor: '#2563eb',
                                                    fontSize: '0.875rem',
                                                    fontWeight: 600,
                                                }}
                                            >
                                                {c.userName?.charAt(0)}
                                            </Avatar>
                                            <Box sx={{ flex: 1 }}>
                                                <Box
                                                    display="flex"
                                                    alignItems="center"
                                                    gap={1}
                                                    mb={0.5}
                                                >
                                                    <Typography
                                                        variant="body2"
                                                        fontWeight={600}
                                                    >
                                                        {c.userName}
                                                    </Typography>
                                                    <Typography
                                                        variant="caption"
                                                        color="textSecondary"
                                                    >
                                                        {dayjs(c.createdAt).format('HH:mm, DD/MM/YYYY')}
                                                        {c.edited && ' · Đã chỉnh sửa'}
                                                    </Typography>
                                                </Box>
                                                {c.parentCommentId && (
                                                    <Paper
                                                        elevation={0}
                                                        sx={{
                                                            p: 1,
                                                            mb: 0.75,
                                                            bgcolor: '#f1f5f9',
                                                            borderRadius: 1,
                                                        }}
                                                    >
                                                        <Typography
                                                            component="a"
                                                            href={`#comment-${c.parentCommentId}`}
                                                            variant="caption"
                                                            sx={{
                                                                display: 'block',
                                                                color: '#2563eb',
                                                                fontWeight: 600,
                                                                textDecoration: 'none',
                                                            }}
                                                        >
                                                            Bình luận gốc · {c.parentCommentUserName}
                                                        </Typography>
                                                        <Typography
                                                            variant="body2"
                                                            color="text.secondary"
                                                            sx={{ whiteSpace: 'pre-wrap' }}
                                                        >
                                                            {c.parentCommentContent}
                                                        </Typography>
                                                    </Paper>
                                                )}
                                                <Paper
                                                    elevation={0}
                                                    sx={{
                                                        p: 1.5,
                                                        bgcolor: '#f8fafc',
                                                        borderRadius: 2,
                                                        border: '1px solid #e2e8f0',
                                                    }}
                                                >
                                                    {editingComment?.id === c.id ? (
                                                        <Stack spacing={1}>
                                                            <TextField
                                                                fullWidth
                                                                multiline
                                                                minRows={2}
                                                                value={editingComment.content}
                                                                onChange={(event) => setEditingComment({
                                                                    ...editingComment,
                                                                    content: event.target.value,
                                                                })}
                                                            />
                                                            <Stack direction="row" justifyContent="flex-end">
                                                                <IconButton
                                                                    aria-label="Lưu chỉnh sửa"
                                                                    onClick={handleUpdateComment}
                                                                    disabled={!editingComment.content.trim()}
                                                                >
                                                                    <Done />
                                                                </IconButton>
                                                                <IconButton
                                                                    aria-label="Hủy chỉnh sửa"
                                                                    onClick={() => setEditingComment(null)}
                                                                >
                                                                    <Close />
                                                                </IconButton>
                                                            </Stack>
                                                        </Stack>
                                                    ) : (
                                                        <Typography
                                                            variant="body2"
                                                            sx={{
                                                                whiteSpace: 'pre-wrap',
                                                                lineHeight: 1.6,
                                                                color: c.deleted ? 'text.secondary' : 'text.primary',
                                                                fontStyle: c.deleted ? 'italic' : 'normal',
                                                            }}
                                                        >
                                                            {renderCommentContent(c)}
                                                        </Typography>
                                                    )}
                                                </Paper>
                                                {commentImages.filter((image) => String(image.commentId) === String(c.id)).length > 0 && (
                                                    <Grid container spacing={1} mt={0.25}>
                                                        {commentImages
                                                            .filter((image) => String(image.commentId) === String(c.id))
                                                            .map((image) => (
                                                                <Grid size={{ xs: 6, sm: 4, md: 3 }} key={image.id}>
                                                                    <Box
                                                                        component="a"
                                                                        href={getAssetUrl(image.fileUrl)}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        sx={{
                                                                            display: 'block',
                                                                            border: '1px solid #e2e8f0',
                                                                            borderRadius: 1.5,
                                                                            overflow: 'hidden',
                                                                        }}
                                                                    >
                                                                        <Box
                                                                            component="img"
                                                                            src={getAssetUrl(image.fileUrl)}
                                                                            alt={image.fileName}
                                                                            sx={{ width: '100%', height: 140, objectFit: 'cover', display: 'block' }}
                                                                        />
                                                                    </Box>
                                                                </Grid>
                                                            ))}
                                                    </Grid>
                                                )}
                                                {canComment && (
                                                    <Stack direction="row" spacing={0.5} mt={0.5}>
                                                        {canPinComment && !c.deleted && (
                                                            <IconButton
                                                                size="small"
                                                                aria-label={c.pinned ? 'Bỏ ghim bình luận' : 'Ghim bình luận'}
                                                                onClick={() => handleTogglePinComment(c)}
                                                                color={c.pinned ? 'primary' : 'default'}
                                                            >
                                                                {c.pinned ? <PushPin fontSize="small" /> : <PushPinOutlined fontSize="small" />}
                                                            </IconButton>
                                                        )}
                                                        {!c.parentCommentId && (
                                                            <Button
                                                                size="small"
                                                                startIcon={<Reply fontSize="small" />}
                                                                onClick={() => {
                                                                    setReplyTo(c);
                                                                    setNewComment('');
                                                                    setSelectedMentions([]);
                                                                    setMentionSearch('');
                                                                }}
                                                            >
                                                                Trả lời
                                                            </Button>
                                                        )}
                                                        {!c.deleted && String(c.userId) === String(user?.id) && (
                                                            <>
                                                                <IconButton
                                                                    size="small"
                                                                    aria-label="Sửa bình luận"
                                                                    onClick={() => {
                                                                        setEditingComment({ id: c.id, content: c.content });
                                                                        setReplyTo(null);
                                                                    }}
                                                                >
                                                                    <Edit fontSize="small" />
                                                                </IconButton>
                                                                <IconButton
                                                                    size="small"
                                                                    aria-label="Xóa bình luận"
                                                                    onClick={() => setCommentDeleteDialog(c)}
                                                                >
                                                                    <Delete fontSize="small" />
                                                                </IconButton>
                                                            </>
                                                        )}
                                                    </Stack>
                                                )}
                                            </Box>
                                        </Box>
                                    ))}

                                    {canComment && (
                                        <>
                                            <Divider sx={{ my: 3 }} />
                                            {replyTo && (
                                                <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                                                    <Typography variant="body2" color="text.secondary">
                                                        Đang trả lời {replyTo.userName}
                                                    </Typography>
                                                    <IconButton
                                                        size="small"
                                                        aria-label="Hủy trả lời"
                                                        onClick={() => setReplyTo(null)}
                                                    >
                                                        <Close fontSize="small" />
                                                    </IconButton>
                                                </Stack>
                                            )}
                                            <Box display="flex" gap={2}>
                                                <Avatar
                                                    sx={{
                                                        width: 40,
                                                        height: 40,
                                                        bgcolor: '#7c3aed',
                                                        fontSize: '0.875rem',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {user?.fullName?.charAt(0)}
                                                </Avatar>
                                                <TextField
                                                    fullWidth
                                                    multiline
                                                    rows={2}
                                                    placeholder="Viết bình luận của bạn..."
                                                    value={newComment}
                                                    onChange={(e) =>
                                                        setNewComment(e.target.value)
                                                    }
                                                    onKeyPress={(e) => {
                                                        if (
                                                            e.key === 'Enter' &&
                                                            !e.shiftKey
                                                        ) {
                                                            e.preventDefault();
                                                            handleSendComment();
                                                        }
                                                    }}
                                                />
                                                <IconButton
                                                    onClick={handleSendComment}
                                                    disabled={!newComment.trim()}
                                                    sx={{
                                                        bgcolor: '#2563eb',
                                                        color: 'white',
                                                        alignSelf: 'flex-end',
                                                        '&:hover': { bgcolor: '#1d4ed8' },
                                                        '&:disabled': {
                                                            bgcolor: '#e2e8f0',
                                                            color: '#94a3b8',
                                                        },
                                                    }}
                                                >
                                                    <Send sx={{ fontSize: 18 }} />
                                                </IconButton>
                                            </Box>
                                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1, ml: { sm: 7 } }}>
                                                <Button
                                                    component="label"
                                                    size="small"
                                                    startIcon={<Image fontSize="small" />}
                                                    sx={{ textTransform: 'none' }}
                                                >
                                                    Thêm ảnh
                                                    <input
                                                        type="file"
                                                        hidden
                                                        accept="image/png,image/jpeg"
                                                        multiple
                                                        onChange={(event) => {
                                                            setSelectedCommentImages(Array.from(event.target.files || []).slice(0, 5));
                                                            event.target.value = '';
                                                        }}
                                                    />
                                                </Button>
                                                {selectedCommentImages.map((file) => (
                                                    <Chip
                                                        key={`${file.name}-${file.size}`}
                                                        size="small"
                                                        label={file.name}
                                                        onDelete={() => setSelectedCommentImages((current) =>
                                                            current.filter((item) => item !== file))}
                                                    />
                                                ))}
                                            </Stack>
                                            <Autocomplete
                                                multiple
                                                options={mentionOptions}
                                                value={selectedMentions}
                                                inputValue={mentionSearch}
                                                loading={mentionLoading}
                                                filterSelectedOptions
                                                getOptionLabel={(option) => option.username
                                                    ? `${option.fullName} (@${option.username})`
                                                    : (option.fullName || '')}
                                                isOptionEqualToValue={(option, value) => option.id === value.id}
                                                onInputChange={(event, value, reason) => {
                                                    if (reason === 'input' || reason === 'clear') {
                                                        setMentionSearch(value);
                                                    }
                                                }}
                                                onChange={(event, value) => setSelectedMentions(value)}
                                                noOptionsText={mentionSearch.trim()
                                                    ? 'Không tìm thấy thành viên có quyền truy cập'
                                                    : 'Nhập tên để tìm thành viên'}
                                                loadingText="Đang tìm..."
                                                renderInput={(params) => (
                                                    <TextField
                                                        {...params}
                                                        size="small"
                                                        label="Nhắc đến thành viên"
                                                        placeholder="Tìm theo tên"
                                                        sx={{ mt: 1, ml: { sm: 7 } }}
                                                    />
                                                )}
                                                sx={{ mt: 1 }}
                                            />
                                        </>
                                    )}
                                </Box>
                            )}

                            {/* Attachments Tab */}
                            {tab === 3 && (
                                <Stack spacing={2}>
                                    <Typography variant="subtitle1" fontWeight={700}>Đề xuất gia hạn</Typography>
                                    {deadlineExtensions[0] && (
                                        <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f8fafc' }}>
                                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} flexWrap="wrap">
                                                <Typography variant="body2">
                                                    Hạn ban đầu: <strong>{deadlineExtensions[0].initialDueDate
                                                        ? dayjs(deadlineExtensions[0].initialDueDate).format('DD/MM/YYYY')
                                                        : '—'}</strong>
                                                </Typography>
                                                <Typography variant="body2">
                                                    Hạn hiện tại: <strong>{deadlineExtensions[0].currentDueDate
                                                        ? dayjs(deadlineExtensions[0].currentDueDate).format('DD/MM/YYYY')
                                                        : '—'}</strong>
                                                </Typography>
                                                <Typography variant="body2">Số yêu cầu: <strong>{deadlineExtensions[0].requestCount}</strong></Typography>
                                                <Typography variant="body2">Đã duyệt: <strong>{deadlineExtensions[0].approvedCount}</strong></Typography>
                                                <Typography variant="body2">
                                                    Tổng số ngày được gia hạn: <strong>{deadlineExtensions[0].totalApprovedExtensionDays}</strong>
                                                </Typography>
                                            </Stack>
                                        </Paper>
                                    )}
                                    {deadlineExtensions.length === 0 && (
                                        <Typography variant="body2" color="text.secondary">Chưa có đề xuất gia hạn.</Typography>
                                    )}
                                    {deadlineExtensions.map((request) => (
                                        <Paper
                                            key={request.id}
                                            variant="outlined"
                                            sx={{
                                                p: 2,
                                                borderColor: String(request.id) === selectedDeadlineExtensionId
                                                    ? 'primary.main' : undefined,
                                            }}
                                        >
                                            <Stack spacing={1}>
                                                <Typography variant="body2" fontWeight={600}>
                                                    {request.requestedByName} đề xuất đến {dayjs(request.proposedDueDate).format('DD/MM/YYYY HH:mm')}
                                                </Typography>
                                                <Typography variant="body2">{request.reason}</Typography>
                                                {request.reasonCategory && (
                                                    <Typography variant="caption" color="text.secondary">
                                                        Nhóm lý do: {DEADLINE_EXTENSION_REASON_LABELS[request.reasonCategory] || request.reasonCategory}
                                                    </Typography>
                                                )}
                                                {(request.impactStartAt || request.impactEndAt) && (
                                                    <Typography variant="caption" color="text.secondary">
                                                        Thời gian ảnh hưởng: {request.impactStartAt
                                                            ? dayjs(request.impactStartAt).format('DD/MM/YYYY HH:mm') : '—'}
                                                        {' – '}
                                                        {request.impactEndAt
                                                            ? dayjs(request.impactEndAt).format('DD/MM/YYYY HH:mm') : '—'}
                                                    </Typography>
                                                )}
                                                {request.recoveryPlan && (
                                                    <Typography variant="body2">Kế hoạch khắc phục: {request.recoveryPlan}</Typography>
                                                )}
                                                {request.submittedAfterDeadline && (
                                                    <Alert severity="warning">
                                                        Gửi sau hạn hiện tại; không hợp thức hóa thời gian trễ trước đó.
                                                    </Alert>
                                                )}
                                                {request.evidenceAttachments?.map((attachment) => (
                                                    <Typography key={attachment.id} variant="body2">
                                                        <a href={getAssetUrl(attachment.fileUrl)} target="_blank" rel="noreferrer">
                                                            {attachment.fileName}
                                                        </a>
                                                    </Typography>
                                                ))}
                                                <Typography variant="caption" color="text.secondary">
                                                    Trạng thái: {request.status === 'PENDING'
                                                        ? 'Chờ xử lý'
                                                        : request.status === 'APPROVED' ? 'Đã chấp thuận' : 'Đã từ chối'}
                                                    {request.decisionNote ? ` · ${request.decisionNote}` : ''}
                                                </Typography>
                                                {request.status === 'PENDING'
                                                    && ['MANAGER', 'DIRECTOR'].includes(user?.role)
                                                    && canEdit && (
                                                        <>
                                                            <TextField
                                                                label="Ghi chú quyết định (bắt buộc nếu từ chối)"
                                                                value={deadlineDecisionNote}
                                                                onChange={(event) => setDeadlineDecisionNote(event.target.value)}
                                                                size="small"
                                                                multiline
                                                                minRows={2}
                                                            />
                                                            <Stack direction="row" spacing={1}>
                                                                <Button size="small" variant="contained" onClick={() => handleDeadlineDecision(request, true)}>
                                                                    Chấp thuận
                                                                </Button>
                                                                <Button
                                                                    size="small"
                                                                    color="error"
                                                                    disabled={!deadlineDecisionNote.trim()}
                                                                    onClick={() => handleDeadlineDecision(request, false)}
                                                                >
                                                                    Từ chối
                                                                </Button>
                                                            </Stack>
                                                        </>
                                                    )}
                                            </Stack>
                                        </Paper>
                                    ))}
                                    <Divider />
                                    <Typography variant="subtitle1" fontWeight={700}>
                                        <HistoryIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                                        Lịch sử hoạt động
                                    </Typography>
                                    {history.length === 0 && (
                                        <Typography variant="body2" color="text.secondary">Chưa có lịch sử.</Typography>
                                    )}
                                    {[...history].reverse().map((item) => (
                                        <Box key={item.id} sx={{ borderLeft: '2px solid #cbd5e1', pl: 2, py: 0.5 }}>
                                            <Typography variant="body2" fontWeight={600}>
                                                {item.actorName || 'Hệ thống'} · {HISTORY_ACTION_LABELS[item.action] || item.action}
                                            </Typography>
                                            <Typography variant="body2" color="text.secondary">{item.details}</Typography>
                                            {(item.previousStatus || item.nextStatus) && (
                                                <Typography variant="caption" display="block" color="text.secondary">
                                                    Trạng thái: {item.previousStatus
                                                        ? STATUS_CONFIG[item.previousStatus]?.label || item.previousStatus
                                                        : 'Mới tạo'}
                                                    {' → '}
                                                    {STATUS_CONFIG[item.nextStatus]?.label || item.nextStatus}
                                                </Typography>
                                            )}
                                            {(item.previousStep || item.nextStep) && (
                                                <Typography variant="caption" display="block" color="text.secondary">
                                                    Bước: {item.previousStep || 'Bắt đầu'}
                                                    {' → '}
                                                    {item.nextStep || '—'}
                                                </Typography>
                                            )}
                                            {item.attachments?.map((attachment) => (
                                                <Typography
                                                    key={`${item.id}-${attachment.attachmentId}`}
                                                    variant="caption"
                                                    display="block"
                                                >
                                                    <a href={attachment.fileUrl} download={attachment.fileName}>
                                                        {attachment.fileName}
                                                    </a>
                                                    {attachment.uploadedByName ? ` · ${attachment.uploadedByName}` : ''}
                                                </Typography>
                                            ))}
                                            <Typography variant="caption" color="text.secondary">
                                                {dayjs(item.createdAt).format('DD/MM/YYYY HH:mm')}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Stack>
                            )}

                            {tab === 2 && (
                                <Box>
                                    {canModifyTask && (
                                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1.5 }}>
                                            <FormControl size="small" sx={{ width: 220 }}>
                                                <InputLabel>Loại tài liệu</InputLabel>
                                                <Select
                                                    value={attachmentType}
                                                    label="Loại tài liệu"
                                                    onChange={(event) => setAttachmentType(event.target.value)}
                                                >
                                                    <MenuItem value="INPUT">Tài liệu đầu vào</MenuItem>
                                                    <MenuItem value="OUTPUT">Kết quả đầu ra</MenuItem>
                                                    <MenuItem value="OTHER">Tài liệu bổ sung</MenuItem>
                                                </Select>
                                            </FormControl>
                                            {attachmentType === 'OUTPUT' && (
                                                <TextField
                                                    size="small"
                                                    label="Nhóm phiên bản"
                                                    placeholder="Ví dụ: Bản 1, Bản 2"
                                                    value={outputVersion}
                                                    onChange={(event) => setOutputVersion(event.target.value)}
                                                    sx={{ width: 220 }}
                                                />
                                            )}
                                        </Stack>
                                    )}
                                    {canModifyTask && <Box
                                        sx={{
                                            mb: 3,
                                            p: 3,
                                            border: '2px dashed #cbd5e1',
                                            borderRadius: 2,
                                            textAlign: 'center',
                                            bgcolor: '#f8fafc',
                                            transition: 'all 0.2s',
                                            '&:hover': {
                                                borderColor: '#2563eb',
                                                bgcolor: '#eff6ff',
                                            },
                                        }}
                                    >
                                        <input
                                            type="file"
                                            id="file-upload"
                                            style={{ display: 'none' }}
                                            onChange={handleFileUpload}
                                        />
                                        <label htmlFor="file-upload">
                                            <Box
                                                sx={{
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    alignItems: 'center',
                                                }}
                                            >
                                                <CloudUpload
                                                    sx={{
                                                        fontSize: 40,
                                                        color: '#94a3b8',
                                                        mb: 1,
                                                    }}
                                                />
                                                <Typography
                                                    variant="body2"
                                                    fontWeight={600}
                                                    mb={0.5}
                                                >
                                                    {uploading
                                                        ? 'Đang tải lên...'
                                                        : 'Nhấn để chọn file'}
                                                </Typography>
                                                <Typography
                                                    variant="caption"
                                                    color="textSecondary"
                                                >
                                                    Hỗ trợ tất cả định dạng,
                                                    tối đa 10MB
                                                </Typography>
                                            </Box>
                                        </label>
                                    </Box>
                                    }

                                    {attachments.length === 0 ? (
                                        <Box textAlign="center" py={4}>
                                            <AttachFile
                                                sx={{
                                                    fontSize: 40,
                                                    color: '#cbd5e1',
                                                    mb: 1,
                                                }}
                                            />
                                            <Typography color="textSecondary">
                                                Chưa có file đính kèm
                                            </Typography>
                                        </Box>
                                    ) : (
                                        ['INPUT', 'OUTPUT', 'OTHER'].map((type) => (
                                            <Box key={type} mb={2}>
                                                <Typography variant="subtitle2" fontWeight={800} mb={1}>
                                                    {type === 'INPUT'
                                                        ? 'Tài liệu đầu vào'
                                                        : type === 'OUTPUT'
                                                            ? 'Kết quả bàn giao'
                                                            : 'Tài liệu bổ sung'}
                                                </Typography>
                                                {attachments.filter((attachment) => (attachment.attachmentType || 'OTHER') === type).length === 0 ? (
                                                    <Typography variant="caption" color="text.secondary">
                                                        Chưa có tài liệu trong nhóm này
                                                    </Typography>
                                                ) : attachments.filter((attachment) => (attachment.attachmentType || 'OTHER') === type).map((a) => (
                                            <Box
                                                key={a.id}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 2,
                                                    p: 1.5,
                                                    mb: 1,
                                                    borderRadius: 2,
                                                    border: '1px solid #e2e8f0',
                                                    transition: 'all 0.15s',
                                                    '&:hover': {
                                                        bgcolor: '#f8fafc',
                                                        borderColor: '#2563eb',
                                                    },
                                                }}
                                            >
                                                <Box
                                                    sx={{
                                                        width: 40,
                                                        height: 40,
                                                        borderRadius: 2,
                                                        bgcolor: '#eff6ff',
                                                        color: '#2563eb',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    <AttachFile
                                                        sx={{ fontSize: 20 }}
                                                    />
                                                </Box>
                                                <Box
                                                    sx={{ flex: 1, minWidth: 0 }}
                                                >
                                                    <Typography
                                                        variant="body2"
                                                        fontWeight={600}
                                                        noWrap
                                                    >
                                                        {a.fileName}
                                                    </Typography>
                                                    <Chip
                                                        label={a.attachmentType === 'INPUT'
                                                            ? 'Tài liệu đầu vào'
                                                            : a.attachmentType === 'OUTPUT'
                                                                ? 'Kết quả đầu ra'
                                                                : 'Tài liệu bổ sung'}
                                                        size="small"
                                                        sx={{ mt: 0.5, mb: 0.25 }}
                                                    />
                                                    {a.outputVersion && (
                                                        <Chip
                                                            label={`Phiên bản: ${a.outputVersion}`}
                                                            size="small"
                                                            variant="outlined"
                                                            sx={{ ml: 0.5, mt: 0.5, mb: 0.25 }}
                                                        />
                                                    )}
                                                    <Typography
                                                        variant="caption"
                                                        color="textSecondary"
                                                    >
                                                        {formatFileSize(a.fileSize)}{' '}
                                                        • {a.uploadedByName} •{' '}
                                                        {dayjs(
                                                            a.createdAt
                                                        ).fromNow()}
                                                    </Typography>
                                                    {a.note && (
                                                        <Typography variant="caption" display="block" color="text.secondary">
                                                            {a.note}
                                                        </Typography>
                                                    )}
                                                </Box>
                                                <Stack
                                                    direction="row"
                                                    spacing={0.5}
                                                >
                                                    <Tooltip title="Xem trước">
                                                        <IconButton
                                                            size="small"
                                                            color="primary"
                                                            onClick={() => setPreviewAttachment(a)}
                                                        >
                                                            <Visibility sx={{ fontSize: 18 }} />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Tải xuống">
                                                        <IconButton
                                                            size="small"
                                                            component="a"
                                                            href={getAssetUrl(a.fileUrl)}
                                                            download={a.fileName}
                                                        >
                                                            <Download
                                                                sx={{
                                                                    fontSize: 18,
                                                                }}
                                                            />
                                                        </IconButton>
                                                    </Tooltip>
                                                    {canModifyTask && <Tooltip title="Xóa">
                                                        <IconButton
                                                            size="small"
                                                            color="error"
                                                            onClick={() =>
                                                                handleDeleteFile(a.id)
                                                            }
                                                        >
                                                            <Delete
                                                                sx={{
                                                                    fontSize: 18,
                                                                }}
                                                            />
                                                        </IconButton>
                                                    </Tooltip>}
                                                </Stack>
                                            </Box>
                                                ))}
                                            </Box>
                                        ))
                                    )}
                                </Box>
                            )}
                            {tab === 4 && (
                                <TaskQcSplitPane
                                    task={task}
                                    attachments={attachments}
                                    history={history}
                                    canStartReview={canReviewerStartReview}
                                    canReviewerDecision={canReviewerApprove}
                                    canDirectorDecision={canDirectorApprove || canDirectorReturn || canDirectorReject}
                                    onStartReview={handleStartReview}
                                    onOpenDecision={(action, type, note) =>
                                        setApprovalDialog({ open: true, action, note, type })}
                                    onOpenDetail={(taskId) => navigate(`/tasks/${taskId}`)}
                                />
                            )}
                        </CardContent>
                    </Card>
                </Grid>

                {/* Sidebar */}
                <Grid item xs={12} md={4}>
                    <Card sx={{ mb: 3 }}>
                        <CardContent sx={{ p: 3 }}>
                            <Typography variant="h6" fontWeight={600} mb={2.5}>
                                Thông tin chi tiết
                            </Typography>

                            <Stack spacing={2.5}>
                                <InfoRow
                                    icon={<Person />}
                                    label="Người phụ trách"
                                    value={
                                        task?.assigneeName ? (
                                            <Box
                                                display="flex"
                                                alignItems="center"
                                                gap={1}
                                            >
                                                <Avatar
                                                    sx={{
                                                        width: 24,
                                                        height: 24,
                                                        bgcolor: '#7c3aed',
                                                        fontSize: '0.7rem',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {task.assigneeName.charAt(0)}
                                                </Avatar>
                                                <Typography
                                                    variant="body2"
                                                    fontWeight={500}
                                                >
                                                    {task.assigneeName}
                                                </Typography>
                                            </Box>
                                        ) : (
                                            'Chưa gán'
                                        )
                                    }
                                />
                                <InfoRow
                                    icon={<Person />}
                                    label="Người giao việc"
                                    value={task?.creatorName}
                                />
                                <InfoRow
                                    icon={<Person />}
                                    label="Người kiểm duyệt"
                                    value={task?.reviewerName || 'Chưa gán'}
                                />
                                {task?.reviewerAssignmentResponseStatus && (
                                    <InfoRow
                                        icon={<CheckCircle />}
                                        label="Tiếp nhận kiểm duyệt"
                                        value={task.reviewerAssignmentResponseStatus === 'PENDING'
                                            ? 'Đang chờ Reviewer xác nhận'
                                            : task.reviewerAssignmentResponseStatus === 'ACCEPTED'
                                                ? `Đã tiếp nhận${task.reviewerAssignmentResponseAt
                                                    ? ` · ${dayjs(task.reviewerAssignmentResponseAt).format('DD/MM/YYYY HH:mm')}`
                                                    : ''}`
                                                : `Đã từ chối${task.reviewerAssignmentDeclineCategory
                                                    ? ` (${ASSIGNMENT_DECLINE_LABELS[task.reviewerAssignmentDeclineCategory] || task.reviewerAssignmentDeclineCategory})`
                                                    : ''}${task.reviewerAssignmentDeclineReason
                                                    ? `: ${task.reviewerAssignmentDeclineReason}`
                                                    : ''}`}
                                    />
                                )}
                                {task?.assignmentResponseStatus && (
                                    <InfoRow
                                        icon={<CheckCircle />}
                                        label="Tiếp nhận công việc"
                                        value={task.assignmentResponseStatus === 'PENDING'
                                            ? 'Đang chờ xác nhận'
                                            : task.assignmentResponseStatus === 'ACCEPTED'
                                                ? 'Đã tiếp nhận'
                                                : `Đã từ chối${task.assignmentDeclineCategory
                                                    ? ` (${ASSIGNMENT_DECLINE_LABELS[task.assignmentDeclineCategory] || task.assignmentDeclineCategory})`
                                                    : ''}${task.assignmentDeclineReason ? `: ${task.assignmentDeclineReason}` : ''}`}
                                    />
                                )}
                                <InfoRow
                                    icon={<Category />}
                                    label="Danh mục"
                                    value={
                                        task?.categoryName ? (
                                            <Chip
                                                label={task.categoryName}
                                                size="small"
                                                sx={{
                                                    height: 22,
                                                    fontSize: '0.7rem',
                                                    bgcolor:
                                                        (task.categoryColor ||
                                                            '#2563eb') + '15',
                                                    color:
                                                        task.categoryColor ||
                                                        '#2563eb',
                                                    fontWeight: 600,
                                                }}
                                            />
                                        ) : (
                                            '—'
                                        )
                                    }
                                />
                                <InfoRow
                                    icon={<Person />}
                                    label="Bộ phận"
                                    value={task?.department || 'Chưa phân loại'}
                                />
                                <InfoRow
                                    icon={<AttachFile />}
                                    label="Nguồn phát sinh"
                                    value={task?.sourceType || 'Chưa khai báo'}
                                />
                                <InfoRow
                                    icon={<AttachFile />}
                                    label="Số hiệu / mã tham chiếu"
                                    value={task?.referenceCode || 'Chưa khai báo'}
                                />
                                <InfoRow
                                    icon={<Person />}
                                    label="Đơn vị liên quan"
                                    value={task?.relatedUnit || 'Chưa khai báo'}
                                />
                                <InfoRow
                                    icon={<CalendarToday />}
                                    label="Bắt đầu dự kiến"
                                    value={
                                        task?.startDate
                                            ? dayjs(task.startDate).format(
                                                'DD/MM/YYYY HH:mm'
                                            )
                                            : '—'
                                    }
                                />
                                <InfoRow
                                    icon={<CalendarToday />}
                                    label="Hạn hoàn thành"
                                    value={
                                        task?.dueDate
                                            ? dayjs(task.dueDate).format(
                                                'DD/MM/YYYY HH:mm'
                                            )
                                            : '—'
                                    }
                                    warning={isOverdue}
                                />
                            </Stack>

                            <Divider sx={{ my: 2.5 }} />

                            <Typography variant="caption" color="textSecondary">
                                Tạo lúc: {dayjs(task?.createdAt).format('DD/MM/YYYY HH:mm')}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Dialogs */}
            <TaskFormDialog
                open={formDialog.open}
                task={formDialog.task}
                initialParentTask={formDialog.initialParentTask}
                mode={formDialog.mode}
                onClose={() => setFormDialog({
                    open: false, task: null, initialParentTask: null, mode: 'create',
                })}
                onSuccess={fetchTask}
            />

            <Dialog
                open={duplicateDialogOpen}
                onClose={() => !duplicateLoading && setDuplicateDialogOpen(false)}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle>Sao chép thành phần công việc</DialogTitle>
                <DialogContent>
                    <Stack spacing={0.5} sx={{ pt: 1 }}>
                        {[
                            ['copyGeneralInfo', 'Thông tin chung và mô tả'],
                            ['copyClassification', 'Loại công việc, danh mục và mức ưu tiên'],
                            ['copyReferences', 'Thông tin tham chiếu'],
                            ['copyDepartment', 'Bộ phận phụ trách'],
                            ['copyChecklists', 'Checklist thực hiện và nghiệm thu'],
                            ['copyInputAttachments', 'Tài liệu đầu vào (INPUT)'],
                        ].map(([key, label]) => (
                            <FormControlLabel
                                key={key}
                                control={
                                    <Checkbox
                                        checked={duplicateOptions[key]}
                                        onChange={(event) => setDuplicateOptions((current) => ({
                                            ...current,
                                            [key]: event.target.checked,
                                        }))}
                                    />
                                }
                                label={label}
                            />
                        ))}
                    </Stack>
                    <Alert severity="info" sx={{ mt: 1 }}>
                        Mã và trạng thái mới được tạo riêng. Lịch sử, bình luận, kết quả bàn giao và kiểm duyệt không được sao chép.
                    </Alert>
                </DialogContent>
                <DialogActions>
                    <Button disabled={duplicateLoading} onClick={() => setDuplicateDialogOpen(false)}>
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        disabled={duplicateLoading}
                        onClick={confirmDuplicate}
                    >
                        {duplicateLoading ? 'Đang sao chép...' : 'Tạo bản sao'}
                    </Button>
                </DialogActions>
            </Dialog>

            <DeleteTaskDialog
                open={deleteDialog.open}
                task={deleteDialog.task}
                loading={deleteDialog.loading}
                onClose={() =>
                    setDeleteDialog({ open: false, task: null, loading: false })
                }
                onArchive={confirmArchive}
                onConfirm={confirmDelete}
            />
            <FilePreviewDialog
                file={previewAttachment}
                onClose={() => setPreviewAttachment(null)}
            />
            <Dialog
                open={Boolean(commentDeleteDialog)}
                onClose={() => setCommentDeleteDialog(null)}
            >
                <DialogTitle>Xóa bình luận?</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">
                        Bình luận sẽ được giữ lại dưới dạng đã xóa để không mất mạch trao đổi.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setCommentDeleteDialog(null)}>Hủy</Button>
                    <Button color="error" onClick={handleDeleteComment}>Xóa</Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={Boolean(mentionedProfile)}
                onClose={() => setMentionedProfile(null)}
            >
                <DialogTitle>Hồ sơ thành viên</DialogTitle>
                <DialogContent>
                    <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 280, py: 1 }}>
                        <Avatar src={getAssetUrl(mentionedProfile?.avatarUrl)}>
                            {mentionedProfile?.fullName?.charAt(0)}
                        </Avatar>
                        <Box>
                            <Typography fontWeight={600}>{mentionedProfile?.fullName}</Typography>
                            <Typography variant="body2" color="text.secondary">
                                {mentionedProfile?.role}
                                {mentionedProfile?.department ? ` · ${mentionedProfile.department}` : ''}
                            </Typography>
                        </Box>
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setMentionedProfile(null)}>Đóng</Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={executionDialog.open}
                onClose={() => setExecutionDialog({
                    open: false, updateNote: '', deliverable: '', actualHours: '', delayReason: '',
                    delayReasonCategory: '', delayNature: 'UNDETERMINED', progress: 0, loading: false,
                })}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle>Cập nhật kết quả thực hiện</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <TextField
                            label="Nội dung cập nhật"
                            value={executionDialog.updateNote}
                            onChange={(event) => setExecutionDialog((current) => ({
                                ...current, updateNote: event.target.value,
                            }))}
                            multiline
                            minRows={2}
                            required={Number(executionDialog.progress) !== (task.progress ?? 0)}
                            helperText={Number(executionDialog.progress) !== (task.progress ?? 0)
                                ? 'Bắt buộc khi thay đổi tiến độ. Nội dung sẽ được lưu vào lịch sử.'
                                : 'Ghi ngắn gọn việc đã làm hoặc vướng mắc (không bắt buộc). Nội dung sẽ được lưu vào lịch sử.'}
                            slotProps={{ htmlInput: { maxLength: 2000 } }}
                        />
                        <TextField
                            label="Tiến độ (%)"
                            type="number"
                            value={executionDialog.progress}
                            onChange={(event) => setExecutionDialog((current) => ({ ...current, progress: event.target.value }))}
                            slotProps={{ htmlInput: { min: 0, max: 100, step: 1 } }}
                            helperText="Tiến độ 100% không tự động chuyển trạng thái hoàn thành."
                        />
                        <TextField
                            label="Kết quả đầu ra"
                            value={executionDialog.deliverable}
                            onChange={(event) => setExecutionDialog((current) => ({ ...current, deliverable: event.target.value }))}
                            multiline
                            minRows={2}
                        />
                        <TextField
                            label="Thời lượng thực tế (giờ)"
                            type="number"
                            value={executionDialog.actualHours}
                            onChange={(event) => setExecutionDialog((current) => ({ ...current, actualHours: event.target.value }))}
                            slotProps={{ htmlInput: { min: 0, max: 99999.99, step: 0.25 } }}
                        />
                        <TextField
                            label="Lý do chậm/trễ"
                            value={executionDialog.delayReason}
                            onChange={(event) => setExecutionDialog((current) => ({ ...current, delayReason: event.target.value }))}
                            multiline
                            minRows={2}
                        />
                        <TextField
                            select
                            label="Nhóm nguyên nhân"
                            value={executionDialog.delayReasonCategory}
                            onChange={(event) => setExecutionDialog((current) => ({
                                ...current, delayReasonCategory: event.target.value,
                            }))}
                        >
                            <MenuItem value="">Chưa ghi nhận</MenuItem>
                            <MenuItem value="MISSING_INPUT">Thiếu tài liệu đầu vào</MenuItem>
                            <MenuItem value="WAITING_FOR_EXTERNAL_UNIT">Chờ đơn vị khác phối hợp</MenuItem>
                            <MenuItem value="ADDITIONAL_REQUIREMENT">Phát sinh yêu cầu bổ sung</MenuItem>
                            <MenuItem value="STAFF_SHORTAGE">Thiếu nhân sự thực hiện</MenuItem>
                            <MenuItem value="TECHNICAL_ERROR">Lỗi kỹ thuật</MenuItem>
                            <MenuItem value="OTHER">Nguyên nhân khác</MenuItem>
                        </TextField>
                        <TextField
                            select
                            label="Tính chất nguyên nhân"
                            value={executionDialog.delayNature}
                            onChange={(event) => setExecutionDialog((current) => ({
                                ...current, delayNature: event.target.value,
                            }))}
                        >
                            <MenuItem value="UNDETERMINED">Chưa xác định</MenuItem>
                            <MenuItem value="SUBJECTIVE">Chủ quan</MenuItem>
                            <MenuItem value="OBJECTIVE">Khách quan</MenuItem>
                        </TextField>
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setExecutionDialog({
                        open: false, updateNote: '', deliverable: '', actualHours: '', delayReason: '',
                        delayReasonCategory: '', delayNature: 'UNDETERMINED', progress: 0, loading: false,
                    })}>
                        Hủy
                    </Button>
                    <Button variant="contained" disabled={executionDialog.loading} onClick={handleExecutionDetails}>
                        Lưu
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={handoverDialog.open}
                onClose={() => setHandoverDialog({ open: false, handoverNote: '', recipientId: '', loading: false })}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle>Bàn giao công việc</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <TextField
                            label="Nội dung bàn giao"
                            value={handoverDialog.handoverNote}
                            onChange={(event) => setHandoverDialog((current) => ({
                                ...current,
                                handoverNote: event.target.value,
                            }))}
                            multiline
                            minRows={3}
                            required
                            helperText="Ghi rõ kết quả, tài liệu đầu ra và các bước tiếp theo nếu có."
                        />
                        <TextField
                            select
                            label="Người tiếp nhận"
                            value={handoverDialog.recipientId}
                            onChange={(event) => setHandoverDialog((current) => ({
                                ...current,
                                recipientId: event.target.value,
                            }))}
                        >
                            <MenuItem value="">Không chỉ định</MenuItem>
                            {staffList.map((person) => (
                                <MenuItem key={person.id} value={person.id}>
                                    {person.fullName} ({person.username})
                                </MenuItem>
                            ))}
                        </TextField>
                        {attachments.filter((attachment) => attachment.attachmentType === 'OUTPUT').length > 0 && (
                            <Box>
                                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>
                                    Tài liệu kết quả kèm bàn giao
                                </Typography>
                                {attachments
                                    .filter((attachment) => attachment.attachmentType === 'OUTPUT')
                                    .map((attachment) => (
                                        <FormControlLabel
                                            key={attachment.id}
                                            control={
                                                <Checkbox
                                                    checked={handoverDialog.attachmentIds.includes(attachment.id)}
                                                    onChange={(event) => setHandoverDialog((current) => ({
                                                        ...current,
                                                        attachmentIds: event.target.checked
                                                            ? [...current.attachmentIds, attachment.id]
                                                            : current.attachmentIds.filter((id) => id !== attachment.id),
                                                    }))}
                                                />
                                            }
                                            label={`${attachment.fileName}${attachment.outputVersion ? ` — ${attachment.outputVersion}` : ''}`}
                                        />
                                    ))}
                            </Box>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={() => setHandoverDialog({
                            open: false, handoverNote: '', recipientId: '', loading: false,
                        })}
                    >
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        disabled={handoverDialog.loading}
                        onClick={handleHandover}
                    >
                        Xác nhận bàn giao
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={deadlineDialog.open}
                onClose={() => setDeadlineDialog({
                    open: false, dueDate: '', reason: '', reasonCategory: 'OTHER',
                    impactStartAt: '', impactEndAt: '', recoveryPlan: '', evidenceAttachmentIds: [], loading: false,
                })}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle>Đề xuất gia hạn công việc</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        {task?.dueDate && (
                            <Typography variant="body2" color="text.secondary">
                                Hạn hiện tại: {dayjs(task.dueDate).format('DD/MM/YYYY HH:mm')}
                                {deadlineDialog.dueDate
                                    ? ` · Số ngày xin gia hạn: ${Math.max(0, dayjs(deadlineDialog.dueDate)
                                        .startOf('day').diff(dayjs(task.dueDate).startOf('day'), 'day'))}`
                                    : ''}
                            </Typography>
                        )}
                        <TextField
                            label="Hạn hoàn thành đề xuất"
                            type="datetime-local"
                            value={deadlineDialog.dueDate}
                            onChange={(event) => setDeadlineDialog((current) => ({ ...current, dueDate: event.target.value }))}
                            slotProps={{ inputLabel: { shrink: true } }}
                            inputProps={{ min: (task?.dueDate && dayjs(task.dueDate).isAfter(dayjs())
                                ? dayjs(task.dueDate) : dayjs()).add(1, 'minute').format('YYYY-MM-DDTHH:mm') }}
                            required
                        />
                        <FormControl fullWidth>
                            <InputLabel id="deadline-extension-reason-category">Nhóm lý do</InputLabel>
                            <Select
                                labelId="deadline-extension-reason-category"
                                label="Nhóm lý do"
                                value={deadlineDialog.reasonCategory}
                                onChange={(event) => setDeadlineDialog((current) => ({
                                    ...current, reasonCategory: event.target.value,
                                }))}
                            >
                                {Object.entries(DEADLINE_EXTENSION_REASON_LABELS).map(([value, label]) => (
                                    <MenuItem key={value} value={value}>{label}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <TextField
                            label="Lý do gia hạn"
                            value={deadlineDialog.reason}
                            onChange={(event) => setDeadlineDialog((current) => ({ ...current, reason: event.target.value }))}
                            multiline
                            minRows={3}
                            required
                        />
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                            <TextField
                                label="Ảnh hưởng từ (nếu xác định)"
                                type="datetime-local"
                                value={deadlineDialog.impactStartAt}
                                onChange={(event) => setDeadlineDialog((current) => ({
                                    ...current, impactStartAt: event.target.value,
                                }))}
                                slotProps={{ inputLabel: { shrink: true } }}
                                fullWidth
                            />
                            <TextField
                                label="Ảnh hưởng đến"
                                type="datetime-local"
                                value={deadlineDialog.impactEndAt}
                                onChange={(event) => setDeadlineDialog((current) => ({
                                    ...current, impactEndAt: event.target.value,
                                }))}
                                slotProps={{ inputLabel: { shrink: true } }}
                                fullWidth
                            />
                        </Stack>
                        <TextField
                            label="Biện pháp khắc phục và kế hoạch hoàn thành"
                            value={deadlineDialog.recoveryPlan}
                            onChange={(event) => setDeadlineDialog((current) => ({
                                ...current, recoveryPlan: event.target.value,
                            }))}
                            multiline
                            minRows={2}
                        />
                        {attachments.length > 0 && (
                            <Box>
                                <Typography variant="body2" fontWeight={600} mb={0.5}>
                                    Chọn tài liệu minh chứng đã đính kèm công việc
                                </Typography>
                                {attachments.map((attachment) => (
                                    <FormControlLabel
                                        key={attachment.id}
                                        control={(
                                            <Checkbox
                                                checked={deadlineDialog.evidenceAttachmentIds.includes(attachment.id)}
                                                onChange={(event) => setDeadlineDialog((current) => ({
                                                    ...current,
                                                    evidenceAttachmentIds: event.target.checked
                                                        ? [...current.evidenceAttachmentIds, attachment.id]
                                                        : current.evidenceAttachmentIds.filter((id) => id !== attachment.id),
                                                }))}
                                            />
                                        )}
                                        label={attachment.fileName}
                                    />
                                ))}
                            </Box>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeadlineDialog({
                        open: false, dueDate: '', reason: '', reasonCategory: 'OTHER',
                        impactStartAt: '', impactEndAt: '', recoveryPlan: '', evidenceAttachmentIds: [], loading: false,
                    })}>
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        disabled={deadlineDialog.loading || !deadlineDialog.dueDate || !deadlineDialog.reason.trim()}
                        onClick={handleDeadlineExtension}
                    >
                        Gửi đề xuất
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={assignmentResponseDialog.open}
                onClose={() => !assignmentResponseDialog.loading && setAssignmentResponseDialog({
                    open: false, reason: '', declineCategory: '', loading: false,
                })}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle>Từ chối tiếp nhận công việc</DialogTitle>
                <DialogContent>
                    <TextField
                        select
                        fullWidth
                        margin="dense"
                        label="Nhóm lý do"
                        value={assignmentResponseDialog.declineCategory}
                        onChange={(event) => setAssignmentResponseDialog((current) => ({
                            ...current, declineCategory: event.target.value,
                        }))}
                        required
                    >
                        <MenuItem value="OVERLOADED">Quá tải công việc</MenuItem>
                        <MenuItem value="SKILL_MISMATCH">Không phù hợp chuyên môn</MenuItem>
                        <MenuItem value="MISSING_INPUT">Thiếu tài liệu đầu vào</MenuItem>
                        <MenuItem value="OTHER">Lý do khác</MenuItem>
                    </TextField>
                    <TextField
                        fullWidth
                        multiline
                        minRows={3}
                        margin="dense"
                        label="Lý do từ chối"
                        value={assignmentResponseDialog.reason}
                        onChange={(event) => setAssignmentResponseDialog((current) => ({
                            ...current, reason: event.target.value,
                        }))}
                        inputProps={{ maxLength: 2000 }}
                        required
                    />
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={() => setAssignmentResponseDialog({
                            open: false, reason: '', declineCategory: '', loading: false,
                        })}
                        disabled={assignmentResponseDialog.loading}
                    >
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        color="error"
                        disabled={assignmentResponseDialog.loading
                            || !assignmentResponseDialog.declineCategory
                            || !assignmentResponseDialog.reason.trim()}
                        onClick={() => handleAssignmentResponse(
                            false,
                            assignmentResponseDialog.reason,
                            assignmentResponseDialog.declineCategory
                        )}
                    >
                        Gửi từ chối
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={reviewerResponseDialog.open}
                onClose={() => !reviewerResponseDialog.loading && setReviewerResponseDialog({
                    open: false, reason: '', declineCategory: '', loading: false,
                })}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle>Từ chối nhiệm vụ kiểm duyệt</DialogTitle>
                <DialogContent>
                    <TextField
                        select
                        fullWidth
                        margin="dense"
                        label="Nhóm lý do"
                        value={reviewerResponseDialog.declineCategory}
                        onChange={(event) => setReviewerResponseDialog((current) => ({
                            ...current, declineCategory: event.target.value,
                        }))}
                        required
                    >
                        <MenuItem value="OVERLOADED">Quá tải công việc</MenuItem>
                        <MenuItem value="SKILL_MISMATCH">Không phù hợp chuyên môn</MenuItem>
                        <MenuItem value="MISSING_INPUT">Thiếu tài liệu đầu vào</MenuItem>
                        <MenuItem value="OTHER">Lý do khác</MenuItem>
                    </TextField>
                    <TextField
                        fullWidth
                        multiline
                        minRows={3}
                        margin="dense"
                        label="Nội dung giải thích"
                        value={reviewerResponseDialog.reason}
                        onChange={(event) => setReviewerResponseDialog((current) => ({
                            ...current, reason: event.target.value,
                        }))}
                        inputProps={{ maxLength: 2000 }}
                        required
                    />
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={() => setReviewerResponseDialog({
                            open: false, reason: '', declineCategory: '', loading: false,
                        })}
                        disabled={reviewerResponseDialog.loading}
                    >
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        color="error"
                        disabled={reviewerResponseDialog.loading
                            || !reviewerResponseDialog.declineCategory
                            || !reviewerResponseDialog.reason.trim()}
                        onClick={() => handleReviewerAssignmentResponse(
                            false,
                            reviewerResponseDialog.reason,
                            reviewerResponseDialog.declineCategory
                        )}
                    >
                        Gửi từ chối
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={approvalDialog.open}
                onClose={() => setApprovalDialog({ open: false, action: null, note: '', type: 'director' })}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle sx={{ pb: 1, fontWeight: 700 }}>
                    {approvalDialog.type === 'reviewer'
                        ? approvalDialog.action === 'approve'
                            ? (isSupport ? '✓ Chấp nhận kết quả xử lý (PASS)' : '✓ Kiểm tra viên xác nhận kiểm thử')
                            : approvalDialog.action === 'redo'
                                ? 'Trả thực hiện lại'
                                : 'Yêu cầu chỉnh sửa'
                        : approvalDialog.action === 'approve'
                            ? 'Ban Giám Đốc Phê duyệt Hoàn thành'
                            : approvalDialog.action === 'return'
                                ? 'Ban Giám Đốc trả thực hiện lại'
                                : 'Ban Giám Đốc Từ chối Công việc'}
                </DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="textSecondary" mb={2} sx={{ lineHeight: 1.7 }}>
                        {approvalDialog.type === 'reviewer'
                            ? approvalDialog.action === 'approve'
                                ? (isSupport
                                    ? 'Bạn xác nhận sự cố đã được sửa chữa và kiểm tra đạt chuẩn chất lượng. Ticket sẽ chuyển sang trạng thái ĐÃ GIẢI QUYẾT (RESOLVED).'
                                    : 'Đây là bước kiểm thử cuối. Khi chọn PASS, công việc sẽ chuyển sang trạng thái HOÀN THÀNH.')
                                : approvalDialog.action === 'redo'
                                    ? 'Cách thực hiện hoặc kết quả chưa đáp ứng mục tiêu. Nhập lý do để nhân viên tiếp tục xử lý (IN_PROGRESS).'
                                    : 'Kết quả hoặc tài liệu chưa đạt yêu cầu. Nhập lý do và hướng dẫn chỉnh sửa.'
                            : approvalDialog.action === 'approve'
                                ? 'Ban Giám Đốc phê duyệt hoàn thành công việc. Đây là phê duyệt cuối cùng sau khi Kiểm tra viên đã xác nhận kiểm thử.'
                                : approvalDialog.action === 'return'
                                    ? 'Ban Giám Đốc trả công việc về trạng thái IN_PROGRESS để nhân viên tiếp tục xử lý. Vui lòng ghi rõ lý do.'
                                    : 'Ban Giám Đốc từ chối công việc này. Công việc sẽ kết thúc làm việc hoàn toàn.'}
                    </Typography>
                    <TextField
                        autoFocus
                        fullWidth
                        multiline
                        minRows={3}
                        margin="dense"
                        label={approvalDialog.action === 'approve'
                            ? 'Ghi chú (không bắt buộc)'
                            : approvalDialog.action === 'return'
                                ? 'Lý do trả thực hiện lại'
                                : approvalDialog.action === 'redo'
                                    ? 'Lý do cần thực hiện lại'
                                    : approvalDialog.type === 'reviewer'
                                        ? 'Lý do cần chỉnh sửa'
                                        : 'Lý do từ chối'
                        }
                        required={approvalDialog.action !== 'approve'}
                        value={approvalDialog.note}
                        onChange={(event) => setApprovalDialog({ ...approvalDialog, note: event.target.value })}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setApprovalDialog({ open: false, action: null, note: '', type: 'director' })}>
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        color={approvalDialog.action === 'approve'
                            ? (approvalDialog.type === 'reviewer' ? (isSupport ? 'success' : 'info') : 'success')
                            : approvalDialog.action === 'return'
                                ? 'warning'
                                : (approvalDialog.type === 'reviewer' ? 'error' : 'error')}
                        sx={approvalDialog.action === 'return' ? { color: 'white' } : {}}
                        onClick={handleApproval}
                        disabled={approvalDialog.action !== 'approve' && !approvalDialog.note.trim()}
                    >
                        Xác nhận
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Dialog phân công kỹ sư cho Manager */}
            <Dialog
                open={assignDialog.open}
                onClose={() => !assignDialog.loading && setAssignDialog({ open: false, assigneeId: '', loading: false })}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
                    Phân công Kỹ sư xử lý Ticket
                </DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="textSecondary" mb={2}>
                        Chọn kỹ sư / nhân viên kỹ thuật chịu trách nhiệm giải quyết sự cố này.
                    </Typography>
                    {workloadAvailable === false && (
                        <Alert severity="info" sx={{ mb: 1 }}>
                            Dữ liệu tải việc hiện chưa khả dụng; bạn vẫn có thể chọn nhân sự.
                        </Alert>
                    )}
                    <FormControl fullWidth margin="dense">
                        <InputLabel id="assignee-select-label">Kỹ sư / Nhân viên phụ trách</InputLabel>
                        <Select
                            labelId="assignee-select-label"
                            label="Kỹ sư / Nhân viên phụ trách"
                            value={assignDialog.assigneeId}
                            onChange={(e) => setAssignDialog((prev) => ({ ...prev, assigneeId: e.target.value }))}
                        >
                            {staffList.map((s) => (
                                <MenuItem key={s.id} value={s.id}>
                                    <Box display="flex" alignItems="center" gap={1.5}>
                                        <Avatar sx={{ width: 26, height: 26, fontSize: '0.8rem', bgcolor: '#2563eb' }}>
                                            {s.fullName?.charAt(0) || s.username?.charAt(0)}
                                        </Avatar>
                                        <Box>
                                            <Typography variant="body2" fontWeight={600}>
                                                {s.fullName || s.username}
                                            </Typography>
                                            <WorkloadSummary
                                                person={s}
                                                workload={workloadByUser[String(s.id)]}
                                            />
                                            {s.email && (
                                                <Typography variant="caption" color="textSecondary">
                                                    {s.email}
                                                </Typography>
                                            )}
                                        </Box>
                                    </Box>
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button
                        onClick={() => setAssignDialog({ open: false, assigneeId: '', loading: false })}
                        disabled={assignDialog.loading}
                    >
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleConfirmAssign}
                        disabled={assignDialog.loading || !assignDialog.assigneeId}
                        sx={{ fontWeight: 600 }}
                    >
                        {assignDialog.loading ? 'Đang phân công...' : 'Xác nhận phân công'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

const InfoRow = ({ icon, label, value, warning }) => (
    <Box display="flex" gap={1.5}>
        <Box
            sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                bgcolor: warning ? '#fef2f2' : '#f1f5f9',
                color: warning ? '#ef4444' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                '& svg': { fontSize: 20 },
            }}
        >
            {icon}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="caption" color="textSecondary">
                {label}
            </Typography>
            {typeof value === 'string' ? (
                <Typography
                    variant="body2"
                    fontWeight={500}
                    sx={{ color: warning ? '#ef4444' : '#0f172a' }}
                >
                    {value || '—'}
                </Typography>
            ) : (
                value
            )}
        </Box>
    </Box>
);

export default TaskDetail;
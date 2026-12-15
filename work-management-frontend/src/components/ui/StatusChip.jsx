import { Chip } from '@mui/material';

export {
    getAllowedNextStatusesForRole,
    findTaskByDraggableId,
} from '../../utils/taskWorkflow.js';

export const STATUS_CONFIG = {
    // Normal task workflow
    TODO: {
        label: 'Cần làm',
        color: '#64748b',
        bg: '#f1f5f9',
    },
    CONFIRMED: {
        label: 'Đã xác nhận',
        color: '#7c3aed',
        bg: '#f5f3ff',
    },
    DOING: {
        label: 'Đang làm',
        color: '#2563eb',
        bg: '#eff6ff',
    },
    REVIEW: {
        label: 'Chờ duyệt QC',
        color: '#f59e0b',
        bg: '#fffbeb',
    },
    PENDING_REVIEW: {
        label: 'Chờ kiểm duyệt',
        color: '#f59e0b',
        bg: '#fffbeb',
    },
    IN_REVIEW: {
        label: 'Đang kiểm duyệt',
        color: '#7c3aed',
        bg: '#f5f3ff',
    },
    REVISION_REQUIRED: {
        label: 'Cần chỉnh sửa',
        color: '#ea580c',
        bg: '#fff7ed',
    },
    DONE: {
        label: 'Hoàn thành',
        color: '#10b981',
        bg: '#ecfdf5',
    },
    CANCELLED: {
        label: 'Đã hủy',
        color: '#ef4444',
        bg: '#fef2f2',
    },

    // Support (Ticket)
    OPEN: {
        label: 'Mới mở',
        color: '#6366f1',
        bg: '#eef2ff',
    },
    IN_PROGRESS: {
        label: 'Đang xử lý',
        color: '#0284c7',
        bg: '#f0f9ff',
    },
    RESOLVED: {
        label: 'Đã giải quyết',
        color: '#059669',
        bg: '#ecfdf5',
    },
    CLOSED: {
        label: 'Đã đóng',
        color: '#475569',
        bg: '#f8fafc',
    },
    REJECTED: {
        label: 'Từ chối',
        color: '#dc2626',
        bg: '#fef2f2',
    },

    // Maintenance
    SCHEDULED: {
        label: 'Đã lên lịch',
        color: '#0891b2',
        bg: '#ecfeff',
    },
    POSTPONED: {
        label: 'Đã hoãn',
        color: '#d97706',
        bg: '#fffbeb',
    },

    // Emergency
    URGENT: {
        label: 'Khẩn cấp',
        color: '#e11d48',
        bg: '#fff1f2',
    },
    ESCALATED: {
        label: 'Đã leo thang',
        color: '#991b1b',
        bg: '#fef2f2',
    },

    // Approval
    PENDING_APPROVAL: {
        label: 'Chuyển Ban Giám đốc duyệt',
        color: '#d97706',
        bg: '#fef3c7',
    },
    APPROVED: {
        label: 'Đã phê duyệt',
        color: '#16a34a',
        bg: '#dcfce7',
    },
    RETURNED: {
        label: 'Bị trả việc',
        color: '#ea580c',
        bg: '#fff7ed',
    },
    ON_HOLD: {
        label: 'Tạm dừng',
        color: '#64748b',
        bg: '#f1f5f9',
    },
};

export const TASK_STATUSES_BY_TYPE = {
    NORMAL: ['TODO', 'CONFIRMED', 'DOING', 'PENDING_REVIEW', 'IN_REVIEW', 'PENDING_APPROVAL', 'REVISION_REQUIRED', 'RETURNED', 'REJECTED', 'ON_HOLD', 'DONE', 'CANCELLED'],
    DOCUMENT_PROCESSING: ['TODO', 'CONFIRMED', 'DOING', 'PENDING_REVIEW', 'IN_REVIEW', 'PENDING_APPROVAL', 'REVISION_REQUIRED', 'RETURNED', 'REJECTED', 'ON_HOLD', 'DONE', 'CANCELLED'],
    SUPPORT: ['OPEN', 'IN_PROGRESS', 'REVIEW', 'REVISION_REQUIRED', 'RETURNED', 'ON_HOLD', 'RESOLVED', 'CLOSED', 'REJECTED'],
    MAINTENANCE: ['SCHEDULED', 'POSTPONED', 'DOING', 'ON_HOLD', 'DONE'],
    EMERGENCY: ['URGENT', 'ESCALATED', 'IN_PROGRESS', 'ON_HOLD', 'RESOLVED'],
};

export const COMPLETED_STATUSES = new Set(['DONE', 'RESOLVED', 'CLOSED']);
export const TERMINAL_STATUSES = new Set([
    ...COMPLETED_STATUSES,
    'CANCELLED',
]);

export const isTerminalTaskStatus = (status) =>
    TERMINAL_STATUSES.has(status) || status === 'REJECTED';

const StatusChip = ({ status, size = 'small' }) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.TODO;

    return (
        <Chip
            label={config.label}
            size={size}
            sx={{
                bgcolor: config.bg,
                color: config.color,
                fontWeight: 600,
                fontSize: '0.7rem',
                height: 24,
                border: `1px solid ${config.color}30`,
            }}
        />
    );
};

export default StatusChip;

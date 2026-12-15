import { Chip } from '@mui/material';

export const PRIORITY_CONFIG = {
    LOW: {
        label: 'Thấp',
        color: '#64748b',
        bg: '#f8fafc',
    },
    MEDIUM: {
        label: 'Trung bình',
        color: '#2563eb',
        bg: '#eff6ff',
    },
    HIGH: {
        label: 'Cao',
        color: '#f59e0b',
        bg: '#fffbeb',
    },
    URGENT: {
        label: 'Khẩn cấp',
        color: '#ef4444',
        bg: '#fef2f2',
    },
};

const PriorityChip = ({ priority, size = 'small' }) => {
    const config = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.MEDIUM;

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

export default PriorityChip;


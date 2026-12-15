import { Chip } from '@mui/material';
import {
    AssignmentOutlined,
    SupportAgentOutlined,
    BuildCircleOutlined,
    ReportProblemOutlined,
    ArticleOutlined,
} from '@mui/icons-material';

export const TASK_TYPE_CONFIG = {
    NORMAL: {
        label: 'Thường ngày',
        color: '#475569',
        bg: '#f1f5f9',
        borderColor: '#cbd5e1',
        icon: AssignmentOutlined,
        description: 'Công việc thường ngày',
    },
    DOCUMENT_PROCESSING: {
        label: 'Xử lý văn bản',
        color: '#0369a1',
        bg: '#f0f9ff',
        borderColor: '#bae6fd',
        icon: ArticleOutlined,
        description: 'Văn bản, hồ sơ và học liệu cần xử lý',
    },
    SUPPORT: {
        label: 'Hỗ trợ (Ticket)',
        color: '#7c3aed',
        bg: '#f5f3ff',
        borderColor: '#ddd6fe',
        icon: SupportAgentOutlined,
        description: 'Hỗ trợ kỹ thuật / Ticket',
    },
    MAINTENANCE: {
        label: 'Bảo trì',
        color: '#d97706',
        bg: '#fffbeb',
        borderColor: '#fde68a',
        icon: BuildCircleOutlined,
        description: 'Bảo trì định kỳ',
    },
    EMERGENCY: {
        label: 'Khẩn cấp',
        color: '#dc2626',
        bg: '#fef2f2',
        borderColor: '#fecaca',
        icon: ReportProblemOutlined,
        description: 'Sự cố khẩn cấp',
    },
};

const TaskTypeChip = ({ taskType, size = 'small', showIcon = true }) => {
    const config = TASK_TYPE_CONFIG[taskType] || TASK_TYPE_CONFIG.NORMAL;
    const IconComponent = config.icon;

    return (
        <Chip
            icon={showIcon ? <IconComponent sx={{ fontSize: '14px !important', color: `${config.color} !important` }} /> : undefined}
            label={config.label}
            size={size}
            sx={{
                bgcolor: config.bg,
                color: config.color,
                fontWeight: 600,
                fontSize: '0.72rem',
                height: 24,
                border: `1px solid ${config.borderColor}`,
                '& .MuiChip-icon': {
                    ml: '6px',
                    mr: '-2px',
                },
            }}
        />
    );
};

export default TaskTypeChip;

import { Chip, Tooltip } from '@mui/material';

const SLA_CONFIG = {
    ON_TIME: { label: 'SLA đúng hạn', color: '#15803d', background: '#dcfce7' },
    WARNING: { label: 'SLA sắp đến hạn', color: '#a16207', background: '#fef9c3' },
    OVERDUE: { label: 'SLA quá hạn', color: '#b91c1c', background: '#fee2e2' },
};

const SlaChip = ({ status, deadline }) => {
    const config = SLA_CONFIG[status];
    if (!config) return null;

    return (
        <Tooltip title={deadline ? `Hạn SLA: ${new Date(deadline).toLocaleString('vi-VN')}` : config.label}>
            <Chip
                label={config.label}
                size="small"
                sx={{
                    bgcolor: config.background,
                    color: config.color,
                    fontWeight: 600,
                    height: 22,
                    fontSize: '0.68rem',
                }}
            />
        </Tooltip>
    );
};

export default SlaChip;

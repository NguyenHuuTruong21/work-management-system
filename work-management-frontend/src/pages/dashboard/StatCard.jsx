import { Box, Typography, Card, CardContent, Chip } from '@mui/material';

const StatCard = ({
    title,
    value,
    icon,
    color = '#10b981',
    bg = '#ecfdf5',
    extraBadge,
    subtitle,
    isAlert = false,
    onClick,
}) => {
    return (
        <Card
            sx={{
                height: '100%',
                bgcolor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #e5e7eb',
                boxShadow: 'none',
                transition: 'all 0.2s ease',
                cursor: onClick ? 'pointer' : 'default',
                '&:hover': {
                    borderColor: '#cbd5e1',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
                },
            }}
            onClick={onClick}
        >
            <CardContent sx={{ p: '20px !important' }}>
                {/* Header: Title uppercase + Icon */}
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                    <Typography
                        variant="caption"
                        sx={{
                            color: '#64748b',
                            fontWeight: 700,
                            letterSpacing: '0.6px',
                            fontSize: '0.72rem',
                            textTransform: 'uppercase',
                        }}
                    >
                        {title}
                    </Typography>

                    <Box
                        sx={{
                            width: 34,
                            height: 34,
                            borderRadius: '10px',
                            bgcolor: bg,
                            color: color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: `1px solid ${color}20`,
                            '& svg': { fontSize: 18 },
                        }}
                    >
                        {icon}
                    </Box>
                </Box>

                {/* Value row with optional extra badge */}
                <Box display="flex" alignItems="baseline" gap={1.2} mb={0.5}>
                    <Typography
                        variant="h3"
                        sx={{
                            fontWeight: 700,
                            fontSize: '1.85rem',
                            color: isAlert ? '#dc2626' : '#0f172a',
                            lineHeight: 1.1,
                        }}
                    >
                        {value}
                    </Typography>

                    {extraBadge && (
                        <Chip
                            label={extraBadge}
                            size="small"
                            sx={{
                                height: 20,
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                bgcolor: '#ecfdf5',
                                color: '#059669',
                                borderRadius: '6px',
                                border: '1px solid #a7f3d0',
                            }}
                        />
                    )}
                </Box>

                {/* Subtitle */}
                {subtitle && (
                    <Typography
                        variant="caption"
                        sx={{
                            color: '#94a3b8',
                            fontSize: '0.775rem',
                            display: 'block',
                            fontWeight: 500,
                        }}
                    >
                        {subtitle}
                    </Typography>
                )}
            </CardContent>
        </Card>
    );
};

export default StatCard;

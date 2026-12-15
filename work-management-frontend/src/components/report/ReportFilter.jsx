import { useState } from 'react';
import {
    Box, Paper, Grid, TextField, Button, Stack, Chip,
    Typography, Tooltip, Autocomplete, MenuItem,
    ToggleButtonGroup, ToggleButton,
} from '@mui/material';
import {
    FilterList, Close,
    Today, CalendarMonth, DateRange, AllInclusive,
} from '@mui/icons-material';
import dayjs from 'dayjs';

const PERIOD_MODES = [
    { label: 'Ngày', value: 'day', icon: <Today sx={{ fontSize: 16 }} /> },
    { label: 'Tháng', value: 'month', icon: <CalendarMonth sx={{ fontSize: 16 }} /> },
    { label: 'Quý', value: 'quarter', icon: <DateRange sx={{ fontSize: 16 }} /> },
    { label: 'Năm', value: 'year', icon: <AllInclusive sx={{ fontSize: 16 }} /> },
    { label: 'Tùy chọn', value: 'custom', icon: <DateRange sx={{ fontSize: 16 }} /> },
];

const ReportFilter = ({ filters, onChange, onReset, users = [] }) => {
    const updatePeriod = (mode, value) => {
        if (!value) {
            onChange({ ...filters, periodMode: mode, periodValue: '', fromDate: '', toDate: '' });
            return;
        }
        if ((mode === 'year' && !/^\d{4}$/.test(value))
            || (mode === 'month' && !/^\d{4}-\d{2}$/.test(value))
            || (mode === 'quarter' && !/^\d{4}-Q[1-4]$/.test(value))
            || (mode === 'day' && !/^\d{4}-\d{2}-\d{2}$/.test(value))) {
            onChange({ ...filters, periodMode: mode, periodValue: value });
            return;
        }
        if (!dayjs(mode === 'quarter' ? `${value.slice(0, 4)}-01-01` : value).isValid()) {
            return;
        }
        let start;
        let end;
        if (mode === 'day') {
            start = dayjs(value).startOf('day');
            end = dayjs(value).endOf('day');
        } else if (mode === 'month') {
            start = dayjs(`${value}-01`).startOf('month');
            end = start.endOf('month');
        } else if (mode === 'quarter') {
            const [year, quarter] = value.split('-Q');
            start = dayjs(`${year}-${(Number(quarter) - 1) * 3 + 1}-01`).startOf('month');
            end = start.add(2, 'month').endOf('month');
        } else {
            start = dayjs(`${value}-01-01`).startOf('year');
            end = start.endOf('year');
        }
        onChange({
            ...filters,
            periodMode: mode,
            periodValue: value,
            fromDate: start.format('YYYY-MM-DD'),
            toDate: end.format('YYYY-MM-DD'),
        });
    };

    const handleModeChange = (mode) => {
        if (!mode) return;
        if (mode === 'custom') {
            onChange({ ...filters, periodMode: mode });
            return;
        }
        const now = dayjs();
        const value = mode === 'day' ? now.format('YYYY-MM-DD')
            : mode === 'month' ? now.format('YYYY-MM')
                : mode === 'quarter' ? `${now.year()}-Q${Math.floor(now.month() / 3) + 1}`
                    : now.format('YYYY');
        updatePeriod(mode, value);
    };

    return (
        <Paper
            className="no-print"
            elevation={0}
            sx={{
                p: 2.5,
                mb: 3,
                borderRadius: 2,
                border: '1px solid #e2e8f0',
            }}
        >
            {/* Bộ lọc báo cáo */}
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2.5} flexWrap="wrap" gap={2}>
                <Box display="flex" alignItems="center" gap={1}>
                    <FilterList sx={{ color: '#64748b', fontSize: 20 }} />
                    <Typography variant="body2" fontWeight={600} color="#334155">
                        Bộ lọc báo cáo
                    </Typography>
                </Box>
                <ToggleButtonGroup
                    value={filters.periodMode || 'custom'}
                    exclusive
                    onChange={(e, value) => handleModeChange(value)}
                    size="small"
                    sx={{
                        bgcolor: '#f8fafc',
                        '& .MuiToggleButton-root': {
                            border: '1px solid #e2e8f0',
                            px: 1.5,
                            py: 1.5,
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            color: '#64748b',
                            textTransform: 'none',
                            '&.Mui-selected': {
                                bgcolor: '#2563eb',
                                color: 'white',
                                '&:hover': { bgcolor: '#1d4ed8' },
                                '& .MuiSvgIcon-root': { color: 'white' },
                            },
                        },
                    }}
                >
                    {PERIOD_MODES.map((r) => (
                        <ToggleButton key={r.value} value={r.value}>
                            {r.icon}
                            <Box ml={0.5}>{r.label}</Box>
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
            </Box>
            <Grid container spacing={2} alignItems="center">
                {filters.periodMode === 'day' && (
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                        <TextField
                            fullWidth
                            type="date"
                            label="Ngày"
                            value={filters.periodValue || ''}
                            onChange={(e) => updatePeriod('day', e.target.value)}
                            slotProps={{ inputLabel: { shrink: true } }}
                        />
                    </Grid>
                )}
                {filters.periodMode === 'month' && (
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                        <TextField
                            fullWidth
                            type="month"
                            label="Tháng"
                            value={filters.periodValue || ''}
                            onChange={(e) => updatePeriod('month', e.target.value)}
                            slotProps={{ inputLabel: { shrink: true } }}
                        />
                    </Grid>
                )}
                {filters.periodMode === 'quarter' && (
                    <>
                        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
                            <TextField
                                fullWidth
                                type="number"
                                label="Năm"
                                value={filters.periodValue?.split('-Q')[0] ?? dayjs().year()}
                                onChange={(e) => updatePeriod(
                                    'quarter',
                                    `${e.target.value}-Q${filters.periodValue?.split('-Q')[1] || Math.floor(dayjs().month() / 3) + 1}`
                                )}
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                        </Grid>
                        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
                            <TextField
                                fullWidth
                                select
                                label="Quý"
                                value={filters.periodValue?.split('-Q')[1] ?? String(Math.floor(dayjs().month() / 3) + 1)}
                                onChange={(e) => updatePeriod(
                                    'quarter',
                                    `${filters.periodValue?.split('-Q')[0] || dayjs().year()}-Q${e.target.value}`
                                )}
                            >
                                {[1, 2, 3, 4].map((quarter) => (
                                    <MenuItem key={quarter} value={String(quarter)}>Quý {quarter}</MenuItem>
                                ))}
                            </TextField>
                        </Grid>
                    </>
                )}
                {filters.periodMode === 'year' && (
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                        <TextField
                            fullWidth
                            type="number"
                            label="Năm"
                            value={filters.periodValue || dayjs().year()}
                            onChange={(e) => updatePeriod('year', e.target.value)}
                            slotProps={{ inputLabel: { shrink: true } }}
                        />
                    </Grid>
                )}
                {(!filters.periodMode || filters.periodMode === 'custom') && (
                    <>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <TextField
                                fullWidth
                                type="date"
                                label="Từ ngày"
                                value={filters.fromDate || ''}
                                onChange={(e) => onChange({
                                    ...filters,
                                    periodMode: 'custom',
                                    fromDate: e.target.value,
                                })}
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <TextField
                                fullWidth
                                type="date"
                                label="Đến ngày"
                                value={filters.toDate || ''}
                                onChange={(e) => onChange({
                                    ...filters,
                                    periodMode: 'custom',
                                    toDate: e.target.value,
                                })}
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                        </Grid>
                    </>
                )}
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <Autocomplete
                        fullWidth
                        size="small"
                        sx={{ minWidth: { xs: '100%', md: 280 } }}
                        options={users}
                        getOptionLabel={(option) => option.fullName
                            ? `${option.fullName} ${option.role === 'MANAGER' ? ' — Trưởng bộ phận' : option.role === 'STAFF' ? ' — Nhân viên' : option.role === 'REVIEWER' ? ' — Kiểm tra viên ' : ''}`
                            : ''}
                        value={users.find((u) => u.id === filters.userId) || null}
                        onChange={(e, v) =>
                            onChange({ ...filters, userId: v?.id || null })
                        }
                        renderInput={(params) => (
                            <TextField {...params} label="Nhân viên / Trưởng bộ phận" />
                        )}
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Loại công việc"
                        select
                        value={filters.taskType || ''}
                        onChange={(e) => onChange({ ...filters, taskType: e.target.value || null })}
                    >
                        <MenuItem value="">Tất cả loại</MenuItem>
                        {['DOCUMENT_PROCESSING', 'SUPPORT', 'MAINTENANCE', 'NORMAL', 'EMERGENCY'].map((type) =>
                            <MenuItem key={type} value={type}>{type}</MenuItem>
                        )}
                    </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Bộ phận"
                        value={filters.department || ''}
                        onChange={(e) => onChange({ ...filters, department: e.target.value })}
                        placeholder="Nhập tên bộ phận"
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Tooltip title="Đặt lại bộ lọc">
                            <Button
                                variant="outlined"
                                startIcon={<Close />}
                                onClick={onReset}
                                sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                                fullWidth
                            >
                                Đặt lại
                            </Button>
                        </Tooltip>
                    </Stack>
                </Grid>
            </Grid>

            {/* Active filters */}
            {(filters.fromDate || filters.toDate || filters.userId || filters.department || filters.taskType) && (
                <Box display="flex" gap={1} mt={2} flexWrap="wrap">
                    <Typography variant="caption" color="textSecondary" sx={{ alignSelf: 'center' }}>
                        Đang lọc:
                    </Typography>
                    {filters.fromDate && (
                        <Chip
                            label={`Từ: ${dayjs(filters.fromDate).format('DD/MM/YYYY')}`}
                            size="small"
                            sx={{ bgcolor: '#eff6ff', color: '#2563eb', fontWeight: 600 }}
                        />
                    )}
                    {filters.toDate && (
                        <Chip
                            label={`Đến: ${dayjs(filters.toDate).format('DD/MM/YYYY')}`}
                            size="small"
                            sx={{ bgcolor: '#eff6ff', color: '#2563eb', fontWeight: 600 }}
                        />
                    )}
                    {filters.userId && (
                        <Chip
                            label={`Người được lọc: ${
                                users.find((u) => u.id === filters.userId)?.fullName || filters.userId
                            }${
                                users.find((u) => u.id === filters.userId)?.role === 'MANAGER'
                                    ? ' (Trưởng bộ phận)'
                                    : users.find((u) => u.id === filters.userId)?.role === 'STAFF'
                                        ? ' (Nhân viên)'
                                        : ''
                            }`}
                            size="small"
                            sx={{ bgcolor: '#f5f3ff', color: '#7c3aed', fontWeight: 600 }}
                        />
                    )}
                    {filters.taskType && (
                        <Chip label={`Loại: ${filters.taskType}`} size="small" />
                    )}
                    {filters.department && (
                        <Chip label={`Bộ phận: ${filters.department}`} size="small" />
                    )}
                </Box>
            )}
        </Paper>
    );
};

export default ReportFilter;
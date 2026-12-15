import { Box, Button, ButtonGroup, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { ArrowDownward, ArrowUpward, Refresh, ViewList, ViewQuilt } from '@mui/icons-material';
import PriorityChip from '../ui/PriorityChip';
import StatusChip from '../ui/StatusChip';
import TaskTypeChip from '../ui/TaskTypeChip';

const SLA_LABELS = {
    ON_TIME: 'Đúng hạn',
    WARNING: 'Sắp đến hạn',
    OVERDUE: 'Quá hạn',
};

const TaskReviewQueueToolbar = ({
    title = 'Hàng đợi kiểm tra',
    subtitle = 'Chọn hồ sơ được phân công để kiểm tra tài liệu và quyết định QC.',
    extraActions = null,
    view,
    onViewChange,
    filters,
    onFilterChange,
    sort,
    onSortChange,
    onSortDirectionChange,
    options,
    loading,
    onRefresh,
}) => (
    <>
        <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', sm: 'center' }}
            spacing={2}
            mb={2}
        >
            <Box>
                <Typography variant="h4" fontWeight={700}>{title}</Typography>
                <Typography color="text.secondary">{subtitle}</Typography>
            </Box>
            <Stack direction="row" spacing={1} justifyContent="flex-end" flexWrap="wrap" useFlexGap>
                {extraActions}
                <ButtonGroup size="small" aria-label="Chế độ hiển thị hàng đợi">
                    <Button
                        variant={view === 'split' ? 'contained' : 'outlined'}
                        startIcon={<ViewQuilt />}
                        onClick={() => onViewChange('split')}
                        disabled={loading}
                    >
                        Duyệt nhanh
                    </Button>
                    <Button
                        variant={view === 'table' ? 'contained' : 'outlined'}
                        startIcon={<ViewList />}
                        onClick={() => onViewChange('table')}
                        disabled={loading}
                    >
                        Bảng
                    </Button>
                </ButtonGroup>
                <Button variant="outlined" startIcon={<Refresh />} onClick={onRefresh} disabled={loading}>
                    Làm mới
                </Button>
            </Stack>
        </Stack>

        <Stack direction={{ xs: 'column', sm: 'row' }} flexWrap="wrap" gap={1} mb={2}>
            <TextField
                size="small"
                label="Tìm mã, tên, mã tham chiếu"
                value={filters.keyword}
                onChange={(event) => onFilterChange('keyword', event.target.value)}
                disabled={loading}
                sx={{ minWidth: { sm: 250 } }}
            />
            <TextField select size="small" label="Loại công việc" value={filters.taskType}
                onChange={(event) => onFilterChange('taskType', event.target.value)} disabled={loading} sx={{ minWidth: 160 }}>
                <MenuItem value="">Tất cả loại</MenuItem>
                {options.taskTypes.map((value) => (
                    <MenuItem key={value} value={value}><TaskTypeChip taskType={value} /></MenuItem>
                ))}
            </TextField>
            <TextField select size="small" label="Ưu tiên" value={filters.priority}
                onChange={(event) => onFilterChange('priority', event.target.value)} disabled={loading} sx={{ minWidth: 140 }}>
                <MenuItem value="">Tất cả ưu tiên</MenuItem>
                {options.priorities.map((value) => (
                    <MenuItem key={value} value={value}><PriorityChip priority={value} /></MenuItem>
                ))}
            </TextField>
            <TextField select size="small" label="Phòng ban" value={filters.department}
                onChange={(event) => onFilterChange('department', event.target.value)} disabled={loading} sx={{ minWidth: 160 }}>
                <MenuItem value="">Tất cả phòng ban</MenuItem>
                {options.departments.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Trạng thái kiểm duyệt" value={filters.status}
                onChange={(event) => onFilterChange('status', event.target.value)} disabled={loading} sx={{ minWidth: 190 }}>
                <MenuItem value="">Tất cả trạng thái</MenuItem>
                {options.statuses.map((value) => (
                    <MenuItem key={value} value={value}><StatusChip status={value} /></MenuItem>
                ))}
            </TextField>
            <TextField select size="small" label="Tình trạng SLA" value={filters.slaStatus}
                onChange={(event) => onFilterChange('slaStatus', event.target.value)} disabled={loading} sx={{ minWidth: 150 }}>
                <MenuItem value="">Tất cả SLA</MenuItem>
                {options.slaStatuses.map((value) => (
                    <MenuItem key={value} value={value}>{SLA_LABELS[value] || value}</MenuItem>
                ))}
            </TextField>
            <TextField
                size="small"
                type="date"
                label="Ngày gửi kiểm tra"
                value={filters.sentDate}
                onChange={(event) => onFilterChange('sentDate', event.target.value)}
                disabled={loading}
                InputLabelProps={{ shrink: true }}
            />
        </Stack>

        <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', sm: 'center' }}
            spacing={1}
            mb={2}
        >
            <ButtonGroup size="small" aria-label="Lọc nhanh theo SLA">
                {[
                    { value: '', label: 'Tất cả' },
                    { value: 'WARNING', label: 'Sắp đến hạn' },
                    { value: 'OVERDUE', label: 'Quá hạn' },
                ].map((item) => (
                    <Button
                        key={item.value || 'all'}
                        variant={filters.slaStatus === item.value ? 'contained' : 'outlined'}
                        onClick={() => onFilterChange('slaStatus', item.value)}
                        disabled={loading}
                        aria-pressed={filters.slaStatus === item.value}
                    >
                        {item.label}
                    </Button>
                ))}
            </ButtonGroup>
            <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                alignItems={{ xs: 'stretch', sm: 'center' }}
            >
                <TextField
                    select
                    size="small"
                    label="Sắp xếp theo"
                    value={sort.field}
                    onChange={(event) => onSortChange(event.target.value)}
                    disabled={loading}
                    sx={{ minWidth: { sm: 200 } }}
                >
                    <MenuItem value="attention">Ưu tiên xử lý</MenuItem>
                    <MenuItem value="handoverAt">Thời điểm gửi kiểm tra</MenuItem>
                    <MenuItem value="dueDate">Hạn hoàn thành</MenuItem>
                    <MenuItem value="priority">Độ ưu tiên</MenuItem>
                    <MenuItem value="slaStatus">Tình trạng SLA</MenuItem>
                </TextField>
                <Button
                    size="small"
                    variant="outlined"
                    onClick={onSortDirectionChange}
                    disabled={loading}
                    startIcon={sort.direction === 'asc' ? <ArrowUpward /> : <ArrowDownward />}
                    sx={{ width: { xs: '100%', sm: 'auto' } }}
                >
                    {sort.direction === 'asc' ? 'Tăng dần' : 'Giảm dần'}
                </Button>
            </Stack>
        </Stack>
    </>
);

export default TaskReviewQueueToolbar;

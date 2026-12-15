import {
    Avatar, Box, Button, Card, CardActionArea, CardContent, CircularProgress, Stack, Typography,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    TableSortLabel,
} from '@mui/material';
import { OpenInNew, Person } from '@mui/icons-material';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import PriorityChip from '../ui/PriorityChip';
import SlaChip from '../ui/SlaChip';
import StatusChip from '../ui/StatusChip';
import TaskTypeChip from '../ui/TaskTypeChip';
import { getAssetUrl } from '../../utils/url';

dayjs.extend(relativeTime);
dayjs.locale('vi');

const TaskReviewQueueList = ({
    listTitle = 'Hồ sơ chờ kiểm tra',
    emptyTitle = 'Không có hồ sơ chờ kiểm tra',
    emptySubtitle = 'Hồ sơ được phân công cho bạn sẽ xuất hiện tại đây.',
    actionButtonLabel = 'Xem xét',
    showReviewNote = false,
    view,
    tasks,
    loading,
    hasAssignedTasks,
    selectedTaskId,
    onSelect,
    onOpenTask,
    sort,
    onSort,
}) => {
    if (view === 'table') {
        return (
            <Card>
                {loading && tasks.length === 0 ? (
                    <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
                ) : tasks.length === 0 ? (
                    <CardContent sx={{ textAlign: 'center', py: 6 }}>
                        <Typography fontWeight={700}>
                            {hasAssignedTasks ? 'Không có hồ sơ phù hợp bộ lọc' : emptyTitle}
                        </Typography>
                        <Typography color="text.secondary" variant="body2" mt={0.5}>
                            {emptySubtitle}
                        </Typography>
                    </CardContent>
                ) : (
                    <TableContainer>
                        <Table size="small" sx={{ minWidth: 1050 }}>
                            <TableHead>
                                <TableRow>
                                    <TableCell>
                                        <TableSortLabel active={sort.field === 'title'}
                                            direction={sort.field === 'title' ? sort.direction : 'asc'}
                                            onClick={() => onSort('title')}>
                                            Mã / Tên hồ sơ
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell>
                                        <TableSortLabel active={sort.field === 'referenceCode'}
                                            direction={sort.field === 'referenceCode' ? sort.direction : 'asc'}
                                            onClick={() => onSort('referenceCode')}>
                                            Mã tham chiếu
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell>Loại</TableCell>
                                    <TableCell>Người thực hiện</TableCell>
                                    <TableCell>
                                        <TableSortLabel active={sort.field === 'handoverAt'}
                                            direction={sort.field === 'handoverAt' ? sort.direction : 'asc'}
                                            onClick={() => onSort('handoverAt')}>
                                            Gửi kiểm tra
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell>
                                        <TableSortLabel active={sort.field === 'dueDate'}
                                            direction={sort.field === 'dueDate' ? sort.direction : 'asc'}
                                            onClick={() => onSort('dueDate')}>
                                            Hạn hoàn thành
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell>
                                        <TableSortLabel active={sort.field === 'priority'}
                                            direction={sort.field === 'priority' ? sort.direction : 'asc'}
                                            onClick={() => onSort('priority')}>
                                            Ưu tiên
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell>Trạng thái / SLA</TableCell>
                                    <TableCell align="right">Thao tác</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {tasks.map((task) => (
                                    <TableRow key={task.id} hover>
                                        <TableCell>
                                            <Stack spacing={0.5}>
                                                <Typography fontWeight={600}>{task.title}</Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {task.code || `#${task.id}`}
                                                </Typography>
                                                {showReviewNote && task.reviewNote && (
                                                    <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 280 }}>
                                                        QC: {task.reviewNote}
                                                    </Typography>
                                                )}
                                            </Stack>
                                        </TableCell>
                                        <TableCell>{task.referenceCode || '—'}</TableCell>
                                        <TableCell><TaskTypeChip taskType={task.taskType} /></TableCell>
                                        <TableCell>{task.assigneeName || 'Chưa phân công'}</TableCell>
                                        <TableCell>
                                            {task.handoverAt ? dayjs(task.handoverAt).format('DD/MM/YYYY HH:mm') : '—'}
                                        </TableCell>
                                        <TableCell>{task.dueDate ? dayjs(task.dueDate).format('DD/MM/YYYY') : '—'}</TableCell>
                                        <TableCell><PriorityChip priority={task.priority} /></TableCell>
                                        <TableCell>
                                            <Stack spacing={0.5} alignItems="flex-start">
                                                <StatusChip status={task.status} />
                                                <SlaChip status={task.slaStatus} deadline={task.slaDeadline} />
                                            </Stack>
                                        </TableCell>
                                        <TableCell align="right">
                                            <Button size="small" endIcon={<OpenInNew />}
                                                onClick={() => onOpenTask(task.id)}>
                                                {actionButtonLabel}
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}
            </Card>
        );
    }

    return (
        <Card sx={{ minWidth: 0 }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                    <Typography fontWeight={700}>{listTitle}</Typography>
                    <Typography variant="caption" color="text.secondary">{tasks.length} hồ sơ</Typography>
                </Stack>
                <Box sx={{
                    maxHeight: { xs: '48vh', lg: 'calc(100dvh - 250px)' },
                    overflowY: 'auto',
                    pr: 0.5,
                }}>
                    {loading && tasks.length === 0 ? (
                        <Box display="flex" justifyContent="center" py={5}><CircularProgress /></Box>
                    ) : tasks.length === 0 ? (
                        <Typography color="text.secondary" variant="body2" textAlign="center" py={4}>
                            {hasAssignedTasks ? 'Không có hồ sơ phù hợp bộ lọc.' : emptyTitle}
                        </Typography>
                    ) : (
                        <Stack spacing={1}>
                            {tasks.map((task) => {
                                const selected = String(task.id) === selectedTaskId;
                                return (
                                    <Card
                                        key={task.id}
                                        variant="outlined"
                                        sx={{
                                            borderColor: selected ? 'primary.main' : 'divider',
                                            borderLeft: selected ? 4 : 1,
                                            bgcolor: selected ? 'action.selected' : 'background.paper',
                                            boxShadow: selected ? 1 : 0,
                                        }}
                                    >
                                        <CardActionArea
                                            onClick={() => onSelect(task.id)}
                                            aria-pressed={selected}
                                            aria-label={`${task.code || `#${task.id}`}: ${task.title}`}
                                        >
                                            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                                                <Stack spacing={0.75}>
                                                    <Stack direction="row" justifyContent="space-between" spacing={1}>
                                                        <Typography variant="caption" color="text.secondary" fontWeight={700} noWrap>
                                                            {task.code || `#${task.id}`}
                                                        </Typography>
                                                        <Stack direction="row" spacing={0.5} alignItems="center">
                                                            {selected && (
                                                                <Typography variant="caption" color="primary.main" fontWeight={700}>
                                                                    Đang xem
                                                                </Typography>
                                                            )}
                                                            <PriorityChip priority={task.priority} />
                                                        </Stack>
                                                    </Stack>
                                                    <Typography
                                                        fontWeight={700}
                                                        variant="body2"
                                                        sx={{
                                                            display: '-webkit-box',
                                                            WebkitBoxOrient: 'vertical',
                                                            WebkitLineClamp: 2,
                                                            overflow: 'hidden',
                                                            lineHeight: 1.4,
                                                            minHeight: '2.8em',
                                                        }}
                                                    >
                                                        {task.title}
                                                    </Typography>
                                                    {task.referenceCode && (
                                                        <Typography variant="caption" color="text.secondary" noWrap>
                                                            Mã tham chiếu: <strong>{task.referenceCode}</strong>
                                                        </Typography>
                                                    )}
                                                    <Stack direction="row" spacing={0.75} alignItems="center" minWidth={0}>
                                                        <Avatar
                                                            src={getAssetUrl(task.assigneeAvatar)}
                                                            alt={task.assigneeName || 'Chưa phân công'}
                                                            sx={{ width: 24, height: 24, fontSize: '0.7rem', flexShrink: 0 }}
                                                        >
                                                            {task.assigneeName?.charAt(0) || <Person sx={{ fontSize: 15 }} />}
                                                        </Avatar>
                                                        <Typography variant="caption" color="text.secondary" noWrap>
                                                            {task.assigneeName || 'Chưa phân công'}
                                                        </Typography>
                                                    </Stack>
                                                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                                                        <Stack spacing={0.5} minWidth={0}>
                                                            <Typography
                                                                variant="caption"
                                                                color={task.slaStatus === 'OVERDUE'
                                                                    ? 'error.main'
                                                                    : task.slaStatus === 'WARNING'
                                                                        ? 'warning.dark'
                                                                        : 'text.secondary'}
                                                                noWrap
                                                            >
                                                                Hạn: {task.dueDate ? dayjs(task.dueDate).format('DD/MM/YYYY') : '—'}
                                                            </Typography>
                                                            <StatusChip status={task.status} />
                                                        </Stack>
                                                        <SlaChip status={task.slaStatus} deadline={task.slaDeadline} />
                                                    </Stack>
                                                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.5}>
                                                        <TaskTypeChip taskType={task.taskType} />
                                                        <Typography variant="caption" color="text.secondary">
                                                            {task.handoverAt
                                                                ? `Gửi ${dayjs(task.handoverAt).fromNow()}`
                                                                : 'Chưa ghi nhận thời điểm gửi'}
                                                        </Typography>
                                                    </Stack>
                                                </Stack>
                                            </CardContent>
                                        </CardActionArea>
                                    </Card>
                                );
                            })}
                        </Stack>
                    )}
                </Box>
            </CardContent>
        </Card>
    );
};

export default TaskReviewQueueList;

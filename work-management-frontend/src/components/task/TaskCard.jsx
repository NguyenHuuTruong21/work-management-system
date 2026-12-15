import {
    Card, CardContent, Box, Typography, IconButton, Stack,
    Tooltip, Avatar, Divider, Chip, AvatarGroup,
} from '@mui/material';
import {
    Edit, Delete, CalendarToday, Comment, AttachFile,
    CheckCircle, Warning, AccessTime, Person, AccountTree,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import StatusChip, {
    COMPLETED_STATUSES,
    isTerminalTaskStatus,
} from '../ui/StatusChip';
import PriorityChip from '../ui/PriorityChip';
import TaskTypeChip from '../ui/TaskTypeChip';
import SlaChip from '../ui/SlaChip';
import dayjs from 'dayjs';

const TaskCard = ({ task, onEdit, onDelete, onStatusChange }) => {
    const navigate = useNavigate();

    const isOverdue = task.slaStatus === 'OVERDUE'
        || task.dueDate && dayjs(task.dueDate).isBefore(dayjs())
            && !isTerminalTaskStatus(task.status, task.taskType);

    const daysLeft = task.dueDate ? dayjs(task.dueDate).diff(dayjs(), 'day') : null;

    const accentColor = isTerminalTaskStatus(task.status, task.taskType)
        ? '#10b981'
        : task.status === 'RETURNED'
        ? '#ea580c'
        : isOverdue
        ? '#ef4444'
        : '#3b82f6';

    const formatDate = (dateStr) => {
        if (!dateStr) return null;
        const date = dayjs(dateStr);
        const now = dayjs();
        const diffDays = date.diff(now, 'day');

        if (diffDays === 0) return 'Hôm nay';
        if (diffDays === 1) return 'Ngày mai';
        if (diffDays === -1) return 'Hôm qua';
        if (diffDays < 0) return `Trễ ${Math.abs(diffDays)} ngày`;
        if (diffDays <= 7) return `Còn ${diffDays} ngày`;
        return date.format('DD/MM/YYYY');
    };

    return (
        <Card
            sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                transition: 'all 0.25s ease',
                position: 'relative',
                overflow: 'hidden',
                '&:hover': {
                    transform: 'translateY(-2px)',
                    boxShadow: '0 8px 20px -6px rgba(15,23,42,0.12)',
                },
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 4,
                    bgcolor: accentColor,
                },
            }}
        >
            <CardContent
                sx={{
                    p: 2.5,
                    pt: 3,
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                }}
            >
                {/* Header */}
                <Box
                    display="flex"
                    justifyContent="space-between"
                    alignItems="flex-start"
                    mb={1.5}
                >
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" gap={0.5}>
                        <TaskTypeChip taskType={task.taskType} />
                        <StatusChip status={task.status} />
                        {task.assignmentResponseStatus === 'DECLINED' && (
                            <Chip
                                size="small"
                                color="error"
                                variant="outlined"
                                label="Cần điều phối lại"
                            />
                        )}
                        {task.reviewerAssignmentResponseStatus === 'DECLINED' && (
                            <Chip
                                size="small"
                                color="error"
                                variant="outlined"
                                label="Cần điều phối Reviewer"
                            />
                        )}
                        <SlaChip status={task.slaStatus} deadline={task.slaDeadline} />
                        <PriorityChip priority={task.priority} />
                    </Stack>
                    <Stack direction="row" spacing={0.25}>
                        {onEdit && (
                            <Tooltip title="Chỉnh sửa">
                                <IconButton
                                    size="small"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onEdit(task);
                                    }}
                                    sx={{ p: 0.5 }}
                                >
                                    <Edit sx={{ fontSize: 16 }} />
                                </IconButton>
                            </Tooltip>
                        )}
                        {onDelete && (
                            <Tooltip title="Xóa">
                                <IconButton
                                    size="small"
                                    color="error"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDelete(task);
                                    }}
                                    sx={{ p: 0.5 }}
                                >
                                    <Delete sx={{ fontSize: 16 }} />
                                </IconButton>
                            </Tooltip>
                        )}
                    </Stack>
                </Box>

                {/* Code & Tham chiếu */}
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" mb={0.5}>
                    <Typography
                        variant="caption"
                        sx={{
                            color: '#94a3b8',
                            fontWeight: 600,
                            fontFamily: 'monospace',
                            letterSpacing: '0.5px',
                        }}
                    >
                        {task.code}
                    </Typography>
                    {task.referenceCode && (
                        <Chip
                            size="small"
                            variant="outlined"
                            label={task.referenceCode}
                            sx={{ height: 18, fontSize: '0.65rem' }}
                        />
                    )}
                </Stack>
                {task.department && (
                    <Typography variant="caption" color="text.secondary" noWrap mb={0.5}>
                        {task.department}
                    </Typography>
                )}

                {/* Title */}
                <Typography
                    variant="body1"
                    fontWeight={600}
                    onClick={() => navigate(`/tasks/${task.id}`)}
                    sx={{
                        color: '#0f172a',
                        mb: 1,
                        cursor: 'pointer',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        minHeight: 44,
                        lineHeight: 1.4,
                        '&:hover': { color: '#2563eb' },
                    }}
                >
                    {task.title}
                </Typography>

                {task.parentTask && (
                    <Typography
                        variant="caption"
                        onClick={(event) => {
                            event.stopPropagation();
                            navigate(`/tasks/${task.parentTask.id}`);
                        }}
                        sx={{
                            color: '#6366f1',
                            mb: 1,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.5,
                            '&:hover': { textDecoration: 'underline' },
                        }}
                        noWrap
                    >
                        <AccountTree sx={{ fontSize: 14 }} />
                        Công việc cha: {task.parentTask.code || `#${task.parentTask.id}`}
                    </Typography>
                )}

                {/* Description */}
                {task.description && (
                    <Typography
                        variant="caption"
                        color="textSecondary"
                        sx={{
                            mb: 1.5,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            lineHeight: 1.5,
                        }}
                    >
                        {task.description}
                    </Typography>
                )}

                <Box display="flex" gap={0.75} flexWrap="wrap" mb={1.5}>
                    {task.categoryName && (
                        <Chip
                            label={task.categoryName}
                            size="small"
                            sx={{
                                height: 22,
                                fontSize: '0.6875rem',
                                fontWeight: 600,
                                bgcolor: (task.categoryColor || '#2563eb') + '15',
                                color: task.categoryColor || '#2563eb',
                            }}
                        />
                    )}
                    {task.department && (
                        <Chip
                            label={task.department}
                            size="small"
                            sx={{
                                height: 22,
                                fontSize: '0.6875rem',
                                fontWeight: 600,
                                bgcolor: '#f1f5f9',
                                color: '#64748b',
                            }}
                        />
                    )}
                </Box>

                {/* Progress */}

                <Divider sx={{ my: 1 }} />

                {/* Footer */}
                <Box
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                >
                    <Box display="flex" alignItems="center" gap={1}>
                        {task.assigneeName ? (
                            <Tooltip title={task.assigneeName}>
                                <Avatar
                                    sx={{
                                        width: 26,
                                        height: 26,
                                        bgcolor: '#7c3aed',
                                        fontSize: '0.7rem',
                                        fontWeight: 600,
                                    }}
                                >
                                    {task.assigneeName.charAt(0)}
                                </Avatar>
                            </Tooltip>
                        ) : (
                            <Avatar
                                sx={{
                                    width: 26,
                                    height: 26,
                                    bgcolor: '#e2e8f0',
                                    color: '#94a3b8',
                                    fontSize: '0.7rem',
                                }}
                            >
                                <Person sx={{ fontSize: 14 }} />
                            </Avatar>
                        )}
                        <Box display="flex" gap={0.75} alignItems="center">
                            {task.commentCount > 0 && (
                                <Box display="flex" alignItems="center" gap={0.3}>
                                    <Comment
                                        sx={{ fontSize: 14, color: '#94a3b8' }}
                                    />
                                    <Typography
                                        variant="caption"
                                        sx={{ color: '#64748b', fontSize: '0.7rem' }}
                                    >
                                        {task.commentCount}
                                    </Typography>
                                </Box>
                            )}
                            {task.attachmentCount > 0 && (
                                <Box display="flex" alignItems="center" gap={0.3}>
                                    <AttachFile
                                        sx={{ fontSize: 14, color: '#94a3b8' }}
                                    />
                                    <Typography
                                        variant="caption"
                                        sx={{ color: '#64748b', fontSize: '0.7rem' }}
                                    >
                                        {task.attachmentCount}
                                    </Typography>
                                </Box>
                            )}
                        </Box>
                    </Box>

                    {task.dueDate && (
                        <Box
                            display="flex"
                            alignItems="center"
                            gap={0.5}
                            sx={{
                                color: isOverdue ? '#ef4444' : '#64748b',
                                fontWeight: isOverdue ? 600 : 500,
                            }}
                        >
                            {isOverdue ? (
                                <Warning sx={{ fontSize: 13 }} />
                            ) : (
                                <AccessTime sx={{ fontSize: 13 }} />
                            )}
                            <Typography
                                variant="caption"
                                sx={{
                                    fontSize: '0.7rem',
                                    fontWeight: 'inherit',
                                }}
                            >
                                {formatDate(task.dueDate)}
                            </Typography>
                        </Box>
                    )}
                </Box>
            </CardContent>
        </Card>
    );
};

export default TaskCard;
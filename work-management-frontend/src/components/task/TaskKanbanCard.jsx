import { Box, Typography, Avatar, Chip, LinearProgress, Stack } from '@mui/material';
import {
    Comment, AttachFile, Warning, Person, AccountTree,
} from '@mui/icons-material';
import PriorityChip from '../ui/PriorityChip';
import { isTerminalTaskStatus } from '../ui/StatusChip';
import { getAssetUrl } from '../../utils/url';
import TaskColorPicker from './TaskColorPicker';
import dayjs from 'dayjs';

const TaskKanbanCard = ({ task, onClick, color, onColorChange }) => {
    const isOverdue = Boolean(
        task.isOverdue
        || task.dueDate
            && dayjs(task.dueDate).isBefore(dayjs())
            && !isTerminalTaskStatus(task.status)
    );
    const progress = task.progress == null ? null : Math.max(0, Math.min(100, Number(task.progress)));

    return (
        <Box
            onClick={onClick}
            sx={{
                bgcolor: 'white',
                borderRadius: 2.5,
                p: 1.5,
                cursor: 'pointer',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                transition: 'all 0.15s ease',
                '&:hover': {
                    borderColor: '#c7d2fe',
                    boxShadow: '0 5px 14px rgba(15,23,42,0.08)',
                    transform: 'translateY(-1px)',
                },
            }}
        >
            {color && (
                <Box
                    sx={{
                        height: 4,
                        bgcolor: color,
                        borderRadius: 4,
                        mb: 1,
                    }}
                />
            )}
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1,
                    mb: 1,
                }}
            >
                {task.categoryName ? (
                    <Chip
                        label={task.categoryName}
                        size="small"
                        sx={{
                            maxWidth: '65%',
                            height: 21,
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            bgcolor: (task.categoryColor || '#2563eb') + '15',
                            color: task.categoryColor || '#2563eb',
                        }}
                    />
                ) : (
                    <Typography
                        variant="caption"
                        sx={{ color: '#94a3b8', fontWeight: 600, fontFamily: 'monospace', fontSize: '0.65rem' }}
                    >
                        {task.code}
                    </Typography>
                )}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, flexShrink: 0 }}>
                    {onColorChange && (
                        <TaskColorPicker color={color} onChange={(nextColor) => onColorChange(task, nextColor)} />
                    )}
                    <PriorityChip priority={task.priority} />
                </Box>
            </Box>

            <Typography
                variant="body2"
                fontWeight={600}
                sx={{
                    color: '#0f172a',
                    mb: task.description ? 0.75 : 1.25,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    lineHeight: 1.4,
                }}
            >
                {task.title}
            </Typography>

            {(task.referenceCode || task.department) && (
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center" mb={0.75}>
                    {task.referenceCode && (
                        <Chip
                            size="small"
                            variant="outlined"
                            label={task.referenceCode}
                            sx={{ height: 19, fontSize: '0.66rem', fontWeight: 600 }}
                        />
                    )}
                    {task.department && (
                        <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.68rem' }} noWrap>
                            {task.department}
                        </Typography>
                    )}
                </Stack>
            )}

            {task.parentTask && (
                <Typography
                    variant="caption"
                    sx={{ color: '#6366f1', display: 'flex', alignItems: 'center', gap: 0.4, mb: 1 }}
                    noWrap
                >
                    <AccountTree sx={{ fontSize: 13 }} />
                    Công việc cha: {task.parentTask.code || `#${task.parentTask.id}`}
                </Typography>
            )}

            {(task.isOverdue || task.status === 'RETURNED' || task.status === 'REVISION_REQUIRED' || task.isBlocked) && (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1 }}>
                    {task.isOverdue && <Chip size="small" color="error" label="Quá hạn" />}
                    {(task.status === 'RETURNED' || task.status === 'REVISION_REQUIRED') && (
                        <Chip size="small" color="warning" label="Bị trả lại" />
                    )}
                    {task.isBlocked && <Chip size="small" color="warning" label="Bị chặn" />}
                </Box>
            )}

            {task.description && (
                <Typography
                    variant="caption"
                    sx={{
                        color: '#64748b',
                        mb: 1.25,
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

            <Box sx={{ mb: 1, display: 'grid', gap: 0.35 }}>
                <Typography variant="caption" sx={{ color: '#64748b' }}>
                    Giao: {task.creatorName || '—'} · Phụ trách: {task.assigneeName || 'Chưa phân công'}
                </Typography>
                {(task.reviewerName || task.collaboratorNames?.length) && (
                    <Typography variant="caption" sx={{ color: '#64748b' }}>
                        Phối hợp: {task.collaboratorNames?.join(', ') || '—'}
                        {task.reviewerName ? ` · Kiểm tra: ${task.reviewerName}` : ''}
                    </Typography>
                )}
            </Box>

            {progress !== null && Number.isFinite(progress) && (
                <Box sx={{ mb: 1.25 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.68rem' }}>
                            Tiến độ
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{ color: progress === 100 ? '#059669' : '#475569', fontWeight: 600, fontSize: '0.68rem' }}
                        >
                            {Math.round(progress)}%
                        </Typography>
                    </Box>
                    <LinearProgress
                        variant="determinate"
                        value={progress}
                        sx={{
                            height: 5,
                            borderRadius: 5,
                            bgcolor: '#e2e8f0',
                            '& .MuiLinearProgress-bar': {
                                borderRadius: 5,
                                bgcolor: progress === 100 ? '#10b981' : '#6366f1',
                            },
                        }}
                    />
                </Box>
            )}

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                    {task.assigneeName ? (
                        <Avatar
                            src={getAssetUrl(task.assigneeAvatar)}
                            alt={task.assigneeName}
                            sx={{
                                width: 22,
                                height: 22,
                                bgcolor: '#6366f1',
                                fontSize: '0.65rem',
                                fontWeight: 600,
                            }}
                        >
                            {task.assigneeName.charAt(0)}
                        </Avatar>
                    ) : (
                        <Avatar
                            sx={{
                                width: 22,
                                height: 22,
                                bgcolor: '#e2e8f0',
                                color: '#94a3b8',
                            }}
                        >
                            <Person sx={{ fontSize: 12 }} />
                        </Avatar>
                    )}
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {task.commentCount > 0 && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.2 }}>
                                <Comment sx={{ fontSize: 12, color: '#94a3b8' }} />
                                <Typography
                                    variant="caption"
                                    sx={{ color: '#94a3b8', fontSize: '0.65rem' }}
                                >
                                    {task.commentCount}
                                </Typography>
                            </Box>
                        )}
                        {task.attachmentCount > 0 && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.2 }}>
                                <AttachFile sx={{ fontSize: 12, color: '#94a3b8' }} />
                                <Typography
                                    variant="caption"
                                    sx={{ color: '#94a3b8', fontSize: '0.65rem' }}
                                >
                                    {task.attachmentCount}
                                </Typography>
                            </Box>
                        )}
                    </Box>
                </Box>

                {task.dueDate && (
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.3,
                            color: isOverdue ? '#ef4444' : '#94a3b8',
                        }}
                    >
                        {isOverdue && <Warning sx={{ fontSize: 12 }} />}
                        <Typography
                            variant="caption"
                            sx={{
                                fontSize: '0.65rem',
                                fontWeight: isOverdue ? 700 : 500,
                            }}
                        >
                            {dayjs(task.dueDate).format('DD/MM')}
                        </Typography>
                    </Box>
                )}
            </Box>
        </Box>
    );
};

export default TaskKanbanCard;
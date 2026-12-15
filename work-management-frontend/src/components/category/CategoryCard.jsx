import {
    Card, CardContent, Box, Typography, IconButton, Stack,
    Tooltip, Divider, Chip,
} from '@mui/material';
import { Edit, Delete, Category, Block, CheckCircle, Visibility } from '@mui/icons-material';

const CategoryCard = ({ category, onView, onEdit, onDelete, onToggleActive }) => {
    const color = category.color || '#2563eb';

    return (
        <Card
            sx={{
                height: '100%',
                transition: 'all 0.25s ease',
                position: 'relative',
                overflow: 'hidden',
                '&:hover': {
                    transform: 'translateY(-2px)',
                    boxShadow: `0 8px 20px -6px ${color}33`,
                    borderColor: color,
                },
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 4,
                    bgcolor: color,
                },
            }}
        >
            <CardContent sx={{ p: 2.5, pt: 3 }}>
                {/* Header */}
                <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                    <Box
                        sx={{
                            width: 48,
                            height: 48,
                            borderRadius: 2.5,
                            bgcolor: color + '15',
                            color: color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Category sx={{ fontSize: 26 }} />
                    </Box>
                    <Stack direction="row" spacing={0.5}>
                        {onView && (
                            <Tooltip title="Xem chi tiết">
                                <IconButton size="small" onClick={() => onView(category)}>
                                    <Visibility sx={{ fontSize: 18 }} />
                                </IconButton>
                            </Tooltip>
                        )}
                        {onEdit && (
                            <Tooltip title="Chỉnh sửa">
                                <IconButton size="small" onClick={() => onEdit(category)}>
                                    <Edit sx={{ fontSize: 18 }} />
                                </IconButton>
                            </Tooltip>
                        )}
                        {onDelete && (
                            <Tooltip title="Xóa">
                                <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => onDelete(category)}
                                >
                                    <Delete sx={{ fontSize: 18 }} />
                                </IconButton>
                            </Tooltip>
                        )}
                        {onToggleActive && (
                            <Tooltip title={category.active ? 'Vô hiệu hóa' : 'Kích hoạt'}>
                                <IconButton
                                    size="small"
                                    color={category.active ? 'warning' : 'success'}
                                    onClick={() => onToggleActive(category)}
                                >
                                    {category.active
                                        ? <Block sx={{ fontSize: 18 }} />
                                        : <CheckCircle sx={{ fontSize: 18 }} />}
                                </IconButton>
                            </Tooltip>
                        )}
                    </Stack>
                </Box>

                {/* Name */}
                <Typography
                    variant="h6"
                    fontWeight={600}
                    sx={{ color: '#0f172a', mb: 0.5 }}
                    noWrap
                >
                    {category.name}
                </Typography>
                <Typography variant="caption" color="textSecondary" display="block" mb={1}>
                    {category.code}
                </Typography>

                {/* Description */}
                <Typography
                    variant="body2"
                    color="textSecondary"
                    sx={{
                        minHeight: 40,
                        mb: 2,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                    }}
                >
                    {category.description || 'Chưa có mô tả cho danh mục này'}
                </Typography>

                <Divider sx={{ my: 1.5 }} />

                {/* Footer */}
                <Box
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                    gap={1}
                >
                    <Chip
                        label={`${category.taskCount || 0} công việc`}
                        size="small"
                        color="primary"
                        variant="outlined"
                    />
                    <Chip
                        label={category.active ? 'Đang hoạt động' : 'Đã vô hiệu hóa'}
                        size="small"
                        color={category.active ? 'success' : 'default'}
                        variant="outlined"
                    />
                    <Chip
                        label={color}
                        size="small"
                        sx={{
                            height: 20,
                            fontSize: '0.6875rem',
                            bgcolor: color + '15',
                            color: color,
                            fontWeight: 600,
                            fontFamily: 'monospace',
                        }}
                    />
                </Box>
            </CardContent>
        </Card>
    );
};

export default CategoryCard;
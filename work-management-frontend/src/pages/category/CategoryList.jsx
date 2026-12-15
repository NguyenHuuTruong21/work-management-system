import { useState, useEffect, useMemo, useCallback } from 'react';
import {
    Box, Typography, Card, CardContent, Button, TextField,
    InputAdornment, Grid, Stack, Paper, Chip, IconButton,
    Tooltip, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, ToggleButtonGroup, ToggleButton,
    LinearProgress, FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import {
    Add, Search, Refresh, ViewList, ViewModule, Close,
    Category as CategoryIcon, Edit, Delete, Block, CheckCircle, Visibility,
} from '@mui/icons-material';
import { categoryApi } from '../../api/categoryApi';
import CategoryFormDialog from '../../components/category/CategoryFormDialog';
import CategoryCard from '../../components/category/CategoryCard';
import DeleteCategoryDialog from '../../components/category/DeleteCategoryDialog';
import CategoryDetailDialog from '../../components/category/CategoryDetailDialog';
import useAuthStore from '../../store/authStore';
import toast from 'react-hot-toast';

const CategoryList = () => {
    const { hasRole } = useAuthStore();
    const canManageCategories = hasRole(['ADMIN', 'MANAGER']);
    const canDeleteCategories = hasRole(['ADMIN', 'MANAGER']);
    const [loading, setLoading] = useState(false);
    const [categories, setCategories] = useState([]);
    const [view, setView] = useState('table');
    const [keyword, setKeyword] = useState('');
    const [activeFilter, setActiveFilter] = useState('all');

    // Dialog states
    const [formDialog, setFormDialog] = useState({ open: false, category: null });
    const [deleteDialog, setDeleteDialog] = useState({
        open: false,
        category: null,
        loading: false,
    });
    const [detailCategory, setDetailCategory] = useState(null);

    const fetchCategories = useCallback(async () => {
        setLoading(true);
        try {
            const params = activeFilter === 'all'
                ? undefined
                : { active: activeFilter === 'active' };
            const res = await categoryApi.getAll(params);
            setCategories(res.data.data || []);
        } catch {
            toast.error('Không thể tải danh sách danh mục');
        } finally {
            setLoading(false);
        }
    }, [activeFilter]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const filteredCategories = useMemo(() => {
        if (!keyword) return categories;
        const k = keyword.toLowerCase();
        return categories.filter(
            (c) =>
                c.name.toLowerCase().includes(k) ||
                (c.code && c.code.toLowerCase().includes(k))
        );
    }, [categories, keyword]);

    const handleCreate = () => {
        setFormDialog({ open: true, category: null });
    };

    const handleEdit = (category) => {
        setFormDialog({ open: true, category });
    };

    const handleDelete = (category) => {
        setDeleteDialog({ open: true, category, loading: false });
    };

    const handleToggleActive = async (category) => {
        try {
            await categoryApi.setActive(category.id, !category.active);
            toast.success(category.active
                ? 'Đã vô hiệu hóa danh mục'
                : 'Đã kích hoạt danh mục');
            fetchCategories();
        } catch {
            // The API interceptor displays the server error.
        }
    };

    const confirmDelete = async () => {
        try {
            setDeleteDialog({ ...deleteDialog, loading: true });
            await categoryApi.delete(deleteDialog.category.id);
            toast.success('Xóa danh mục thành công');
            setDeleteDialog({ open: false, category: null, loading: false });
            fetchCategories();
        } catch {
            setDeleteDialog({ ...deleteDialog, loading: false });
        }
    };

    const stats = {
        total: categories.length,
        active: categories.filter((category) => category.active).length,
        taskCount: categories.reduce((total, category) => total + (category.taskCount || 0), 0),
    };

    return (
        <Box className="fade-in">
            {/* Header */}
            <Box
                display="flex"
                justifyContent="space-between"
                alignItems="center"
                mb={3}
                flexWrap="wrap"
                gap={2}
            >
                <Box>
                    <Typography variant="h4" fontWeight={700} sx={{ color: '#0f172a' }}>
                        Quản lý danh mục
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                        Phân loại công việc theo danh mục ({stats.total} danh mục)
                    </Typography>
                </Box>
                <Stack direction="row" spacing={1.5}>
                    <ToggleButtonGroup
                        value={view}
                        exclusive
                        onChange={(e, v) => v && setView(v)}
                        size="small"
                        sx={{
                            bgcolor: 'white',
                            '& .MuiToggleButton-root': {
                                border: '1px solid #e2e8f0',
                                px: 1.5,
                                '&.Mui-selected': {
                                    bgcolor: '#eff6ff',
                                    color: '#2563eb',
                                    '&:hover': { bgcolor: '#dbeafe' },
                                },
                            },
                        }}
                    >
                        <ToggleButton value="grid">
                            <Tooltip title="Lưới">
                                <ViewModule sx={{ fontSize: 20 }} />
                            </Tooltip>
                        </ToggleButton>
                        <ToggleButton value="table">
                            <Tooltip title="Bảng">
                                <ViewList sx={{ fontSize: 20 }} />
                            </Tooltip>
                        </ToggleButton>
                    </ToggleButtonGroup>

                    <Button
                        variant="outlined"
                        startIcon={<Refresh />}
                        onClick={fetchCategories}
                        sx={{ borderColor: '#e2e8f0', color: '#64748b' }}
                    >
                        Làm mới
                    </Button>

                    {canManageCategories && <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={handleCreate}
                        sx={{
                            background:
                                'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                            '&:hover': {
                                background:
                                    'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
                            },
                        }}
                    >
                        Thêm danh mục
                    </Button>}
                </Stack>
            </Box>

            {/* Stats */}
            <Grid container spacing={2} mb={3}>
                {[
                    {
                        label: 'Tổng danh mục',
                        value: stats.total,
                        color: '#2563eb',
                        bg: '#eff6ff',
                        icon: <CategoryIcon />,
                    },
                    {
                        label: 'Đang hoạt động',
                        value: stats.active,
                        color: '#10b981',
                        bg: '#ecfdf5',
                        icon: <CategoryIcon />,
                    },
                    {
                        label: 'Công việc đã phân loại',
                        value: stats.taskCount,
                        color: '#7c3aed',
                        bg: '#f5f3ff',
                        icon: <CategoryIcon />,
                    },
                ].map((stat, i) => (
                    <Grid item xs={6} md={3} key={i}>
                        <Paper
                            elevation={0}
                            sx={{
                                p: 2,
                                borderRadius: 2,
                                border: '1px solid #e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1.5,
                                height: '100%',
                            }}
                        >
                            <Box
                                sx={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 2,
                                    bgcolor: stat.bg,
                                    color: stat.color,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                }}
                            >
                                {stat.icon}
                            </Box>
                            <Box sx={{ minWidth: 0 }}>
                                <Typography
                                    variant={stat.isText ? 'body1' : 'h6'}
                                    fontWeight={700}
                                    noWrap
                                    sx={{
                                        color: stat.isText ? stat.color : '#0f172a',
                                    }}
                                >
                                    {stat.value}
                                </Typography>
                                <Typography variant="caption" color="textSecondary" noWrap>
                                    {stat.label}
                                </Typography>
                            </Box>
                        </Paper>
                    </Grid>
                ))}
            </Grid>

            {/* Search */}
            <Card sx={{ mb: 2.5 }}>
                <CardContent sx={{ p: 2 }}>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
                        <TextField
                            placeholder="Tìm theo tên hoặc mã danh mục..."
                            value={keyword}
                            onChange={(e) => setKeyword(e.target.value)}
                            fullWidth
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                            <Search sx={{ color: '#94a3b8', fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                    endAdornment: keyword && (
                                        <InputAdornment position="end">
                                            <IconButton size="small" onClick={() => setKeyword('')}>
                                                <Close sx={{ fontSize: 18 }} />
                                            </IconButton>
                                        </InputAdornment>
                                    ),
                                },
                            }}
                        />
                        <FormControl size="small" sx={{ minWidth: 180 }}>
                            <InputLabel id="category-active-filter-label">Trạng thái</InputLabel>
                            <Select
                                labelId="category-active-filter-label"
                                value={activeFilter}
                                label="Trạng thái"
                                onChange={(event) => setActiveFilter(event.target.value)}
                            >
                                <MenuItem value="all">Tất cả</MenuItem>
                                <MenuItem value="active">Đang hoạt động</MenuItem>
                                <MenuItem value="inactive">Đã vô hiệu hóa</MenuItem>
                            </Select>
                        </FormControl>
                        <Typography
                            variant="body2"
                            color="textSecondary"
                            sx={{ whiteSpace: 'nowrap' }}
                        >
                            {filteredCategories.length} kết quả
                        </Typography>
                    </Stack>
                </CardContent>
            </Card>

            {/* Content */}
            {loading ? (
                <Box sx={{ p: 3 }}>
                    <LinearProgress />
                </Box>
            ) : filteredCategories.length === 0 ? (
                <Card>
                    <CardContent sx={{ p: 6, textAlign: 'center' }}>
                        <CategoryIcon
                            sx={{ fontSize: 64, color: '#cbd5e1', mb: 2 }}
                        />
                        <Typography variant="h6" color="textSecondary" mb={1}>
                            {keyword ? 'Không tìm thấy danh mục nào' : 'Chưa có danh mục nào'}
                        </Typography>
                        <Typography variant="body2" color="textSecondary" mb={3}>
                            {keyword
                                ? 'Thử tìm kiếm với từ khóa khác'
                                : 'Bắt đầu bằng cách tạo danh mục đầu tiên'}
                        </Typography>
                        {!keyword && canManageCategories && (
                            <Button
                                variant="contained"
                                startIcon={<Add />}
                                onClick={handleCreate}
                            >
                                Thêm danh mục
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : view === 'grid' ? (
                <Grid container spacing={2.5}>
                    {filteredCategories.map((category) => (
                        <Grid item xs={12} sm={6} md={4} key={category.id}>
                            <CategoryCard
                                category={category}
                                onView={setDetailCategory}
                                onEdit={canManageCategories ? handleEdit : undefined}
                                onDelete={canDeleteCategories && category.taskCount === 0
                                    ? handleDelete : undefined}
                                onToggleActive={canManageCategories ? handleToggleActive : undefined}
                            />
                        </Grid>
                    ))}
                </Grid>
            ) : (
                <Card>
                    <TableContainer>
                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Mã</TableCell>
                                    <TableCell>Danh mục</TableCell>
                                    <TableCell>Mô tả</TableCell>
                                    <TableCell align="center">Công việc</TableCell>
                                    <TableCell align="center">Trạng thái</TableCell>
                                    <TableCell align="center">Màu sắc</TableCell>
                                    <TableCell align="right">Thao tác</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {filteredCategories.map((category) => (
                                    <TableRow
                                        key={category.id}
                                        hover
                                        sx={{ '&:hover': { bgcolor: '#f8fafc' } }}
                                    >
                                        <TableCell>
                                            <Typography variant="body2" fontFamily="monospace">
                                                {category.code}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Box
                                                display="flex"
                                                alignItems="center"
                                                gap={1.5}
                                            >
                                                <Box
                                                    sx={{
                                                        width: 40,
                                                        height: 40,
                                                        borderRadius: 2,
                                                        bgcolor:
                                                            (category.color || '#2563eb') +
                                                            '20',
                                                        color: category.color || '#2563eb',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                    }}
                                                >
                                                    <CategoryIcon sx={{ fontSize: 22 }} />
                                                </Box>
                                                <Typography
                                                    variant="body2"
                                                    fontWeight={600}
                                                >
                                                    {category.name}
                                                </Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell>
                                            <Typography
                                                variant="body2"
                                                color="textSecondary"
                                                sx={{
                                                    maxWidth: 400,
                                                    display: '-webkit-box',
                                                    WebkitLineClamp: 2,
                                                    WebkitBoxOrient: 'vertical',
                                                    overflow: 'hidden',
                                                }}
                                            >
                                                {category.description || '—'}
                                            </Typography>
                                        </TableCell>
                                        <TableCell align="center">{category.taskCount || 0}</TableCell>
                                        <TableCell align="center">
                                            <Chip
                                                label={category.active ? 'Đang hoạt động' : 'Đã vô hiệu hóa'}
                                                size="small"
                                                color={category.active ? 'success' : 'default'}
                                            />
                                        </TableCell>
                                        <TableCell align="center">
                                            <Chip
                                                label={category.color}
                                                size="small"
                                                sx={{
                                                    bgcolor:
                                                        (category.color || '#2563eb') + '15',
                                                    color: category.color || '#2563eb',
                                                    fontWeight: 600,
                                                    fontFamily: 'monospace',
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell align="right">
                                            <Stack
                                                direction="row"
                                                spacing={0.5}
                                                justifyContent="flex-end"
                                            >
                                                <Tooltip title="Xem chi tiết">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => setDetailCategory(category)}
                                                    >
                                                        <Visibility sx={{ fontSize: 18 }} />
                                                    </IconButton>
                                                </Tooltip>
                                                {canManageCategories && <Tooltip title="Chỉnh sửa">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => handleEdit(category)}
                                                    >
                                                        <Edit sx={{ fontSize: 18 }} />
                                                    </IconButton>
                                                </Tooltip>}
                                                {canDeleteCategories && <Tooltip title="Xóa">
                                                    <IconButton
                                                        size="small"
                                                        color="error"
                                                        onClick={() => handleDelete(category)}
                                                        disabled={category.taskCount > 0}
                                                    >
                                                        <Delete sx={{ fontSize: 18 }} />
                                                    </IconButton>
                                                </Tooltip>}
                                                {canManageCategories && <Tooltip title={
                                                    category.active ? 'Vô hiệu hóa' : 'Kích hoạt'
                                                }>
                                                    <IconButton
                                                        size="small"
                                                        color={category.active ? 'warning' : 'success'}
                                                        onClick={() => handleToggleActive(category)}
                                                    >
                                                        {category.active
                                                            ? <Block sx={{ fontSize: 18 }} />
                                                            : <CheckCircle sx={{ fontSize: 18 }} />}
                                                    </IconButton>
                                                </Tooltip>}
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Card>
            )}

            {/* Dialogs */}
            <CategoryFormDialog
                open={formDialog.open}
                category={formDialog.category}
                onClose={() => setFormDialog({ open: false, category: null })}
                onSuccess={fetchCategories}
            />

            <DeleteCategoryDialog
                open={deleteDialog.open}
                category={deleteDialog.category}
                loading={deleteDialog.loading}
                onClose={() =>
                    setDeleteDialog({ open: false, category: null, loading: false })
                }
                onConfirm={confirmDelete}
            />

            <CategoryDetailDialog
                open={Boolean(detailCategory)}
                category={detailCategory}
                onClose={() => setDetailCategory(null)}
            />
        </Box>
    );
};

export default CategoryList;
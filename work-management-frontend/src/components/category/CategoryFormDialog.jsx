import { useEffect } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button,
    TextField, Grid, Typography, Box, IconButton,
    InputAdornment, CircularProgress, Divider, Chip,
} from '@mui/material';
import {
    Close, Category, ColorLens, Description, Label,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { categoryApi } from '../../api/categoryApi';
import toast from 'react-hot-toast';

const schema = yup.object({
    name: yup
        .string()
        .min(2, 'Tên danh mục tối thiểu 2 ký tự')
        .max(100, 'Tên danh mục tối đa 100 ký tự')
        .required('Vui lòng nhập tên danh mục'),
    description: yup
        .string()
        .max(500, 'Mô tả tối đa 500 ký tự')
        .nullable(),
    color: yup
        .string()
        .matches(/^#[0-9A-Fa-f]{6}$/, 'Màu sắc phải là mã HEX hợp lệ (VD: #2563eb)')
        .required('Vui lòng chọn màu sắc'),
}).required();

const PRESET_COLORS = [
    '#2563eb', // Blue
    '#7c3aed', // Purple
    '#10b981', // Green
    '#f59e0b', // Orange
    '#ef4444', // Red
    '#06b6d4', // Cyan
    '#ec4899', // Pink
    '#84cc16', // Lime
    '#f97316', // Orange deep
    '#6366f1', // Indigo
];

const CategoryFormDialog = ({ open, onClose, category, onSuccess }) => {
    const isEdit = !!category;

    const {
        control,
        register,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: yupResolver(schema),
        defaultValues: {
            name: '',
            description: '',
            color: '#2563eb',
        },
    });

    const selectedColor = watch('color');

    useEffect(() => {
        if (open) {
            if (category) {
                reset({
                    name: category.name,
                    description: category.description || '',
                    color: category.color || '#2563eb',
                });
            } else {
                reset({
                    name: '',
                    description: '',
                    color: '#2563eb',
                });
            }
        }
    }, [open, category, reset]);

    const onSubmit = async (data) => {
        try {
            if (isEdit) {
                await categoryApi.update(category.id, data);
                toast.success('Cập nhật danh mục thành công');
            } else {
                await categoryApi.create(data);
                toast.success('Thêm danh mục thành công');
            }
            onSuccess?.();
            onClose();
        } catch (error) {
            // Error handled by interceptor
        }
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
            PaperProps={{
                sx: {
                    borderRadius: 3,
                    maxHeight: 'calc(100vh - 48px)',
                },
            }}
        >
            <DialogTitle
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    pb: 2,
                    borderBottom: '1px solid #f1f5f9',
                }}
            >
                <Box display="flex" alignItems="center" gap={2}>
                    <Box
                        sx={{
                            width: 40,
                            height: 40,
                            borderRadius: 2,
                            bgcolor: isEdit ? '#eff6ff' : '#ecfdf5',
                            color: isEdit ? '#2563eb' : '#10b981',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Category />
                    </Box>
                    <Box>
                        <Typography variant="h6" fontWeight={600}>
                            {isEdit ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                            {isEdit
                                ? `Cập nhật thông tin danh mục`
                                : 'Điền thông tin để tạo danh mục mới'}
                        </Typography>
                    </Box>
                </Box>
                <IconButton onClick={onClose} size="small">
                    <Close />
                </IconButton>
            </DialogTitle>

            <form onSubmit={handleSubmit(onSubmit)}>
                <DialogContent sx={{ p: 2, pt: 2, overflowY: 'auto' }}>
                    {/* Preview */}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 2,
                            p: 1.5,
                            mb: 2,
                            bgcolor: '#f8fafc',
                            borderRadius: 2,
                            border: '1px solid #e2e8f0',
                        }}
                    >
                        <Box
                            sx={{
                                width: 48,
                                height: 48,
                                borderRadius: 2,
                                bgcolor: selectedColor + '20',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Label sx={{ color: selectedColor, fontSize: 26 }} />
                        </Box>
                        <Box sx={{ flex: 1 }}>
                            <Typography variant="body2" fontWeight={600}>
                                Xem trước danh mục
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                                Màu sắc và biểu tượng sẽ hiển thị như thế này
                            </Typography>
                        </Box>
                        <Chip
                            label={selectedColor}
                            size="small"
                            sx={{
                                bgcolor: selectedColor + '15',
                                color: selectedColor,
                                fontWeight: 600,
                                fontFamily: 'monospace',
                            }}
                        />
                    </Box>

                    <Grid container spacing={1.5}>
                        <Grid size={{ xs: 12 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Tên danh mục *
                            </Typography>
                            <TextField
                                {...register('name')}
                                fullWidth
                                size="small"
                                placeholder="VD: IT Support, Học liệu, Báo cáo..."
                                error={!!errors.name}
                                helperText={errors.name?.message}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                <Category sx={{ color: '#94a3b8', fontSize: 20 }} />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Mô tả
                            </Typography>
                            <TextField
                                {...register('description')}
                                fullWidth
                                multiline
                                rows={3}
                                size="small"
                                placeholder="Mô tả ngắn gọn về danh mục này..."
                                error={!!errors.description}
                                helperText={errors.description?.message}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment
                                                position="start"
                                                sx={{ alignSelf: 'flex-start', mt: 1, pointerEvents: 'none' }}
                                            >
                                                <Description sx={{ color: '#94a3b8', fontSize: 20 }} />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Màu sắc *
                            </Typography>

                            {/* Preset colors */}
                            <Box
                                display="flex"
                                flexWrap="wrap"
                                gap={1}
                                mb={2}
                            >
                                {PRESET_COLORS.map((color) => (
                                    <Box
                                        key={color}
                                        onClick={() => setValue('color', color)}
                                        sx={{
                                            width: 36,
                                            height: 36,
                                            borderRadius: 2,
                                            bgcolor: color,
                                            cursor: 'pointer',
                                            border:
                                                selectedColor === color
                                                    ? '3px solid #0f172a'
                                                    : '3px solid transparent',
                                            transition: 'all 0.15s',
                                            position: 'relative',
                                            '&:hover': {
                                                transform: 'scale(1.1)',
                                                boxShadow: `0 4px 12px ${color}66`,
                                            },
                                            '&::after':
                                                selectedColor === color
                                                    ? {
                                                        content: '""',
                                                        position: 'absolute',
                                                        inset: 4,
                                                        border: '2px solid white',
                                                        borderRadius: 1,
                                                    }
                                                    : {},
                                        }}
                                    />
                                ))}
                            </Box>

                            {/* Custom color */}
                            <TextField
                                {...register('color')}
                                fullWidth
                                size="small"
                                placeholder="#2563eb"
                                error={!!errors.color}
                                helperText={
                                    errors.color?.message ||
                                    'Nhập mã HEX hoặc chọn màu bên trên'
                                }
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <Box
                                                    sx={{
                                                        width: 24,
                                                        height: 24,
                                                        borderRadius: 1,
                                                        bgcolor: selectedColor || '#2563eb',
                                                        border: '1px solid #e2e8f0',
                                                    }}
                                                />
                                            </InputAdornment>
                                        ),
                                        sx: { fontFamily: 'monospace' },
                                    },
                                }}
                            />
                        </Grid>
                    </Grid>
                </DialogContent>

                <DialogActions
                    sx={{
                        px: 3,
                        py: 2,
                        borderTop: '1px solid #f1f5f9',
                        gap: 1,
                    }}
                >
                    <Button onClick={onClose} variant="outlined" disabled={isSubmitting}>
                        Hủy
                    </Button>
                    <Button
                        type="submit"
                        variant="contained"
                        disabled={isSubmitting}
                        startIcon={
                            isSubmitting ? <CircularProgress size={18} color="inherit" /> : null
                        }
                        sx={{
                            background:
                                'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                            '&:hover': {
                                background:
                                    'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
                            },
                        }}
                    >
                        {isSubmitting
                            ? 'Đang xử lý...'
                            : isEdit
                            ? 'Cập nhật'
                            : 'Thêm mới'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

export default CategoryFormDialog;
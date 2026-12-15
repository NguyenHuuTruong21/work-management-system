import { useEffect, useState, useRef } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button,
    TextField, Grid, MenuItem, Typography, Box, IconButton,
    InputAdornment, CircularProgress, Divider, Avatar,
    FormControl, Select,
} from '@mui/material';
import {
    Close, Person, Email, Phone, Lock, Business, Badge, CameraAlt,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { userApi } from '../../api/userApi';
import { departmentApi } from '../../api/departmentApi';
import { getAssetUrl } from '../../utils/url';
import toast from 'react-hot-toast';

const schema = yup.object({
    username: yup
        .string()
        .min(3, 'Tên đăng nhập tối thiểu 3 ký tự')
        .max(50, 'Tên đăng nhập tối đa 50 ký tự')
        .matches(/^[a-zA-Z0-9_.]+$/, 'Chỉ cho phép chữ, số, dấu chấm, gạch dưới')
        .required('Vui lòng nhập tên đăng nhập'),
    password: yup
        .string()
        .min(6, 'Mật khẩu tối thiểu 6 ký tự')
        .when('$isEdit', {
            is: true,
            then: (schema) => schema.notRequired(),
            otherwise: (schema) => schema.required('Vui lòng nhập mật khẩu'),
        }),
    fullName: yup.string().required('Vui lòng nhập họ tên'),
    email: yup
        .string()
        .email('Email không hợp lệ')
        .required('Vui lòng nhập email'),
    phone: yup
        .string()
        .test('phone-validation', 'Số điện thoại không hợp lệ (10-11 số)', (value) => {
            if (!value || value.trim() === '') return true;
            return /^[0-9]{10,11}$/.test(value.trim());
        })
        .nullable(),
    role: yup.string().required('Vui lòng chọn vai trò'),
    department: yup.string().nullable(),
    departmentCode: yup.string().nullable(),
    employeeCode: yup.string().max(50).nullable(),
    position: yup.string().max(100).nullable(),
    joinedAt: yup.string().nullable(),
}).required();

const UserFormDialog = ({ open, onClose, user, onSuccess }) => {
    const isEdit = !!user;
    const [avatarUrl, setAvatarUrl] = useState('');
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [departments, setDepartments] = useState([]);
    const fileInputRef = useRef(null);

    const {
        register,
        handleSubmit,
        reset,
        control,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: yupResolver(schema),
        context: { isEdit },
    });

    useEffect(() => {
        if (open) {
            setAvatarUrl(user?.avatarUrl || '');
            departmentApi.getAll({ active: true })
                .then((response) => setDepartments(response.data.data || []))
                .catch(() => setDepartments([]));
            if (user) {
                reset({
                    username: user.username,
                    fullName: user.fullName,
                    email: user.email,
                    phone: user.phone || '',
                    role: user.role,
                    department: user.department || '',
                    departmentCode: user.departmentCode || '',
                    employeeCode: user.employeeCode || '',
                    position: user.position || '',
                    joinedAt: user.joinedAt || '',
                    password: '',
                });
            } else {
                reset({
                    username: '',
                    password: '',
                    fullName: '',
                    email: '',
                    phone: '',
                    role: 'STAFF',
                    department: '',
                    departmentCode: '',
                    employeeCode: '',
                    position: '',
                    joinedAt: '',
                });
            }
        }
    }, [open, user, reset]);

    const handleAvatarFile = async (e) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;

        if (!file.type.startsWith('image/')) {
            toast.error('Vui lòng chọn file hình ảnh');
            return;
        }

        setUploadingAvatar(true);
        try {
            const res = await userApi.uploadUserAvatar(user.id, file);
            setAvatarUrl(res.data.data.avatarUrl);
            toast.success('Đã tải ảnh đại diện lên');
            onSuccess?.();
        } catch (error) {
            toast.error('Không thể tải ảnh đại diện lên');
        } finally {
            setUploadingAvatar(false);
            if (e.target) e.target.value = '';
        }
    };

    const onSubmit = async (data) => {
        try {
            if (isEdit) {
                const { password, username, ...updateData } = data;
                await userApi.update(user.id, updateData);
                toast.success('Cập nhật người dùng thành công');
            } else {
                await userApi.create(data);
                toast.success('Thêm người dùng thành công');
            }
            onSuccess?.();
            onClose();
        } catch (error) {
            // Error handled by interceptor
        }
    };

    const getRoleLabel = (role) => ({
        ADMIN: 'Quản trị viên',
        DIRECTOR: 'Giám đốc',
        MANAGER: 'Trưởng nhóm',
        STAFF: 'Nhân viên',
        REVIEWER: 'Kiểm tra viên',
    }[role] || role);

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            fullWidth
            PaperProps={{
                sx: {
                    borderRadius: 3,
                    maxHeight: 'calc(100vh - 48px)',
                },
            }}
        >
            {/* Hidden file input for avatar */}
            <input
                type="file"
                ref={fileInputRef}
                hidden
                accept="image/*"
                onChange={handleAvatarFile}
            />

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
                        <Person />
                    </Box>
                    <Box>
                        <Typography variant="h6" fontWeight={600}>
                            {isEdit ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                            {isEdit
                                ? `Cập nhật thông tin cho ${user?.fullName}`
                                : 'Điền thông tin để tạo tài khoản mới'}
                        </Typography>
                    </Box>
                </Box>
                <IconButton onClick={onClose} size="small">
                    <Close />
                </IconButton>
            </DialogTitle>

            <form onSubmit={handleSubmit(onSubmit)}>
                <DialogContent sx={{ p: 2, pt: 2, overflowY: 'auto' }}>
                    <Grid container spacing={1.5}>
                        {/* Avatar Preview */}
                        {isEdit && (
                            <Grid size={{ xs: 12 }}>
                                <Box
                                    display="flex"
                                    alignItems="center"
                                    justifyContent="space-between"
                                    p={2}
                                    bgcolor="#f8fafc"
                                    borderRadius={2}
                                    border="1px solid #e2e8f0"
                                >
                                    <Box display="flex" alignItems="center" gap={2}>
                                        <Avatar
                                            src={getAssetUrl(avatarUrl || user?.avatarUrl)}
                                            sx={{
                                                width: 56,
                                                height: 56,
                                                bgcolor: '#2563eb',
                                                fontSize: '1.5rem',
                                                fontWeight: 600,
                                            }}
                                        >
                                            {user?.fullName?.charAt(0)}
                                        </Avatar>
                                        <Box>
                                            <Typography variant="body2" fontWeight={600}>
                                                {user?.fullName}
                                            </Typography>
                                            <Typography variant="caption" color="textSecondary">
                                                {user?.email}
                                            </Typography>
                                        </Box>
                                    </Box>

                                    <Button
                                        size="small"
                                        variant="outlined"
                                        startIcon={
                                            uploadingAvatar ? (
                                                <CircularProgress size={16} />
                                            ) : (
                                                <CameraAlt sx={{ fontSize: 16 }} />
                                            )
                                        }
                                        disabled={uploadingAvatar}
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        Đổi ảnh đại diện
                                    </Button>
                                </Box>
                            </Grid>
                        )}

                        {/* Section: Tài khoản */}
                        <Grid size={{ xs: 12 }}>
                            <Typography
                                variant="caption"
                                fontWeight={700}
                                sx={{
                                    color: '#94a3b8',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                Thông tin tài khoản
                            </Typography>
                            <Divider sx={{ mt: 1 }} />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Tên đăng nhập *
                            </Typography>
                            <TextField
                                {...register('username')}
                                fullWidth
                                size="small"
                                placeholder="VD: nguyenvan_a"
                                error={!!errors.username}
                                helperText={errors.username?.message}
                                disabled={isEdit}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                <Person sx={{ color: '#94a3b8', fontSize: 20 }} />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Mật khẩu {!isEdit && '*'}
                            </Typography>
                            <TextField
                                {...register('password')}
                                fullWidth
                                size="small"
                                type="password"
                                placeholder={
                                    isEdit
                                        ? 'Để trống nếu không đổi'
                                        : 'Tối thiểu 6 ký tự'
                                }
                                error={!!errors.password}
                                helperText={errors.password?.message}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                <Lock sx={{ color: '#94a3b8', fontSize: 20 }} />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        {/* Section: Thông tin cá nhân */}
                        <Grid size={12} sx={{ mt: 1 }}>
                            <Typography
                                variant="caption"
                                fontWeight={700}
                                sx={{
                                    color: '#94a3b8',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                Thông tin cá nhân
                            </Typography>
                            <Divider sx={{ mt: 1 }} />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Họ và tên *
                            </Typography>
                            <TextField
                                {...register('fullName')}
                                fullWidth
                                size="small"
                                placeholder="Nguyễn Văn A"
                                error={!!errors.fullName}
                                helperText={errors.fullName?.message}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                <Badge sx={{ color: '#94a3b8', fontSize: 20 }} />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Email *
                            </Typography>
                            <TextField
                                {...register('email')}
                                fullWidth
                                size="small"
                                type="email"
                                placeholder="example@qnu.edu.vn"
                                error={!!errors.email}
                                helperText={errors.email?.message}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                <Email sx={{ color: '#94a3b8', fontSize: 20 }} />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Số điện thoại
                            </Typography>
                            <TextField
                                {...register('phone')}
                                fullWidth
                                size="small"
                                placeholder="0123456789"
                                error={!!errors.phone}
                                helperText={errors.phone?.message}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                <Phone sx={{ color: '#94a3b8', fontSize: 20 }} />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Phòng ban
                            </Typography>
                            <Controller
                                name="department"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        {...field}
                                        select
                                        fullWidth
                                        size="small"
                                        error={!!errors.department}
                                        helperText={errors.department?.message}
                                        onChange={(event) => {
                                            const department = departments.find(
                                                (item) => item.departmentName === event.target.value
                                            );
                                            field.onChange(event);
                                            setValue('departmentCode', department?.departmentCode || '');
                                        }}
                                    >
                                        <MenuItem value="">Chưa gán bộ phận</MenuItem>
                                        {departments.map((department) => (
                                            <MenuItem
                                                key={department.id}
                                                value={department.departmentName}
                                            >
                                                {department.departmentName}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                )}
                            />
                        </Grid>

                        {/* Section: Phân quyền */}
                        <Grid size={12} sx={{ mt: 1 }}>
                            <Typography
                                variant="caption"
                                fontWeight={700}
                                sx={{
                                    color: '#94a3b8',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                Phân quyền
                            </Typography>
                            <Divider sx={{ mt: 1 }} />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Vai trò *
                            </Typography>
                            <Controller
                                name="role"
                                control={control}
                                defaultValue="STAFF"
                                render={({ field }) => (
                                    <FormControl fullWidth size="small" error={!!errors.role}>
                                        <Select {...field} value={field.value || 'STAFF'}>
                                            <MenuItem value="ADMIN">Quản trị viên</MenuItem>
                                            <MenuItem value="DIRECTOR">Giám đốc</MenuItem>
                                            <MenuItem value="MANAGER">Trưởng nhóm</MenuItem>
                                            <MenuItem value="STAFF">Nhân viên</MenuItem>
                                            <MenuItem value="REVIEWER">Kiểm tra viên</MenuItem>
                                        </Select>
                                        {errors.role && (
                                            <Typography variant="caption" sx={{ color: '#ef4444', mt: 0.5, ml: 1.5 }}>
                                                {errors.role.message}
                                            </Typography>
                                        )}
                                    </FormControl>
                                )}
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

export default UserFormDialog;
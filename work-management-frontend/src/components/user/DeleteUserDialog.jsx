import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button,
    Typography, Box, Avatar,
} from '@mui/material';
import { Warning, Delete } from '@mui/icons-material';

const DeleteUserDialog = ({ open, onClose, user, onConfirm, loading }) => {
    const roleLabels = {
        ADMIN: 'Quản trị viên',
        DIRECTOR: 'Ban Giám đốc',
        MANAGER: 'Trưởng nhóm',
        STAFF: 'Nhân viên',
        REVIEWER: 'Kiểm tra viên',
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="xs"
            fullWidth
            PaperProps={{ sx: { borderRadius: 3 } }}
        >
            <DialogContent sx={{ p: 3, textAlign: 'center' }}>
                <Box
                    sx={{
                        width: 64,
                        height: 64,
                        borderRadius: '50%',
                        bgcolor: '#fef2f2',
                        color: '#ef4444',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        mx: 'auto',
                        mb: 2,
                    }}
                >
                    <Warning sx={{ fontSize: 32 }} />
                </Box>

                <Typography variant="h6" fontWeight={700} mb={1}>
                    Xác nhận xóa tài khoản
                </Typography>

                <Typography variant="body2" color="textSecondary" mb={2}>
                    Người dùng sẽ bị xóa khỏi danh sách và thu hồi toàn bộ quyền truy cập. Các công việc và lịch sử trong quá khứ vẫn được bảo toàn nguyên vẹn.
                </Typography>

                {user && (
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                            p: 2,
                            bgcolor: '#f8fafc',
                            borderRadius: 2,
                            border: '1px solid #e2e8f0',
                            textAlign: 'left',
                            mb: 1.5,
                        }}
                    >
                        <Avatar
                            sx={{
                                width: 42,
                                height: 42,
                                bgcolor: '#2563eb',
                                fontSize: '0.875rem',
                                fontWeight: 700,
                            }}
                        >
                            {user.fullName?.charAt(0)}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" fontWeight={700} noWrap>
                                {user.fullName}
                            </Typography>
                            <Typography variant="caption" color="textSecondary" display="block" noWrap>
                                {user.email}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#7c3aed', fontWeight: 600 }}>
                                Vai trò: {roleLabels[user.role] || user.role}
                            </Typography>
                        </Box>
                    </Box>
                )}

                <Box
                    sx={{
                        p: 1.5,
                        bgcolor: '#f8fafc',
                        borderRadius: 1.5,
                        border: '1px solid #e2e8f0',
                        textAlign: 'left',
                    }}
                >
                    <Typography variant="caption" color="#475569" sx={{ lineHeight: 1.5, display: 'block' }}>
                        💡 <strong>Bảo toàn dữ liệu:</strong> Người dùng sẽ không còn hiển thị trong danh sách người dùng hay danh sách phân công, nhưng toàn bộ lịch sử, báo cáo và công việc đã thực hiện trước đây vẫn được lưu trữ đầy đủ.
                    </Typography>
                </Box>
            </DialogContent>

            <DialogActions sx={{ p: 2.5, pt: 0, gap: 1 }}>
                <Button onClick={onClose} variant="outlined" fullWidth disabled={loading}>
                    Hủy
                </Button>
                <Button
                    onClick={onConfirm}
                    variant="contained"
                    color="error"
                    fullWidth
                    disabled={loading}
                    startIcon={<Delete />}
                >
                    {loading ? 'Đang xử lý...' : 'Xác nhận xóa'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default DeleteUserDialog;
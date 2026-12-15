import {
    Dialog, DialogContent, DialogActions, Button,
    Typography, Box, Avatar,
} from '@mui/material';
import { Warning, Delete, Category } from '@mui/icons-material';

const DeleteCategoryDialog = ({ open, onClose, category, onConfirm, loading }) => {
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

                <Typography variant="h6" fontWeight={600} mb={1}>
                    Xác nhận xóa danh mục
                </Typography>

                <Typography variant="body2" color="textSecondary" mb={2}>
                    Chỉ có thể xóa danh mục chưa được sử dụng bởi công việc.
                </Typography>

                {category && (
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                            p: 2,
                            bgcolor: '#f8fafc',
                            borderRadius: 2,
                            border: '1px solid #e2e8f0',
                        }}
                    >
                        <Box
                            sx={{
                                width: 40,
                                height: 40,
                                borderRadius: 2,
                                bgcolor: (category.color || '#2563eb') + '20',
                                color: category.color || '#2563eb',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Category />
                        </Box>
                        <Box sx={{ textAlign: 'left', flex: 1 }}>
                            <Typography variant="body2" fontWeight={600}>
                                {category.name}
                            </Typography>
                            <Typography variant="caption" color="textSecondary" noWrap>
                                {category.taskCount || 0} công việc đang liên kết
                            </Typography>
                        </Box>
                    </Box>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2.5, pt: 0, gap: 1 }}>
                <Button onClick={onClose} variant="outlined" fullWidth>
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
                    {loading ? 'Đang xóa...' : 'Xóa'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default DeleteCategoryDialog;
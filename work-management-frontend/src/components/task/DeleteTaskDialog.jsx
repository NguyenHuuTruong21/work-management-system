import {
    Dialog, DialogContent, DialogActions, Button,
    Typography, Box,
} from '@mui/material';
import { Warning, Delete, Assignment } from '@mui/icons-material';

const DeleteTaskDialog = ({ open, onClose, task, onArchive, onConfirm, loading }) => {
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
                    Lưu trữ hoặc xóa công việc
                </Typography>

                <Typography variant="body2" color="textSecondary" mb={2}>
                    Bạn có thể lưu trữ để giữ lại lịch sử, hoặc xóa vĩnh viễn cùng dữ liệu liên quan. Thao tác xóa không thể hoàn tác.
                </Typography>

                {task && (
                    <Box
                        sx={{
                            p: 2,
                            bgcolor: '#f8fafc',
                            borderRadius: 2,
                            border: '1px solid #e2e8f0',
                            textAlign: 'left',
                        }}
                    >
                        <Box display="flex" alignItems="center" gap={1.5}>
                            <Box
                                sx={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 2,
                                    bgcolor: '#eff6ff',
                                    color: '#2563eb',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Assignment />
                            </Box>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography variant="body2" fontWeight={600} noWrap>
                                    {task.title}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    color="textSecondary"
                                    sx={{ fontFamily: 'monospace' }}
                                >
                                    {task.code}
                                </Typography>
                            </Box>
                        </Box>
                    </Box>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2.5, pt: 0, gap: 1, flexWrap: 'wrap' }}>
                <Button onClick={onClose} variant="outlined" disabled={loading} fullWidth>
                    Hủy
                </Button>
                <Button
                    onClick={onArchive}
                    variant="outlined"
                    fullWidth
                    disabled={loading}
                >
                    {loading ? 'Đang xử lý...' : 'Lưu trữ'}
                </Button>
                <Button
                    onClick={onConfirm}
                    variant="contained"
                    color="error"
                    fullWidth
                    disabled={loading}
                    startIcon={<Delete />}
                >
                    {loading ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default DeleteTaskDialog;
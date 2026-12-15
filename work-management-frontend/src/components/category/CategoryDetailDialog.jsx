import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button,
    Box, Chip, Divider, Typography,
} from '@mui/material';
import { Category } from '@mui/icons-material';

const CategoryDetailDialog = ({ open, onClose, category }) => (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
        {category && (
            <>
                <DialogTitle>Chi tiết danh mục</DialogTitle>
                <DialogContent>
                    <Box display="flex" alignItems="center" gap={1.5} mb={2}>
                        <Category sx={{ color: category.color || '#2563eb' }} />
                        <Typography variant="h6" fontWeight={600}>{category.name}</Typography>
                        <Chip
                            label={category.active ? 'Đang hoạt động' : 'Đã vô hiệu hóa'}
                            size="small"
                            color={category.active ? 'success' : 'default'}
                        />
                    </Box>
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                        Mã danh mục
                    </Typography>
                    <Typography fontFamily="monospace" mb={2}>{category.code}</Typography>
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                        Mô tả
                    </Typography>
                    <Typography mb={2}>{category.description || 'Chưa có mô tả'}</Typography>
                    <Divider sx={{ my: 2 }} />
                    <Typography variant="body2" color="textSecondary">
                        Số công việc liên quan: <strong>{category.taskCount || 0}</strong>
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>Đóng</Button>
                </DialogActions>
            </>
        )}
    </Dialog>
);

export default CategoryDetailDialog;

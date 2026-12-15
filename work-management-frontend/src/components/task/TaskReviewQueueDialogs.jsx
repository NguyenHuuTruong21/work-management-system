import {
    Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography,
} from '@mui/material';

const ACTION_LABELS = {
    approve: 'Xác nhận đạt / Phê duyệt',
    reject: 'Yêu cầu chỉnh sửa / Từ chối',
    redo: 'Trả về thực hiện lại',
    return: 'Trả lại chỉnh sửa',
};

const TaskReviewQueueDialogs = ({
    decision,
    task,
    loading,
    onNoteChange,
    onCancelDecision,
    onConfirmDecision,
    discardTarget,
    onCancelDiscard,
    onConfirmDiscard,
}) => (
    <>
        <Dialog
            open={Boolean(decision.action)}
            onClose={() => !loading && onCancelDecision()}
            fullWidth
            maxWidth="sm"
        >
            <DialogTitle>{ACTION_LABELS[decision.action] || 'Xác nhận quyết định'}</DialogTitle>
            <DialogContent>
                <Typography variant="body2" color="text.secondary" mb={1}>
                    {task?.code || `#${task?.id}`} · {task?.title}
                </Typography>
                <TextField
                    autoFocus
                    fullWidth
                    multiline
                    minRows={3}
                    label={decision.action === 'approve' ? 'Ghi chú kiểm tra' : 'Lý do'}
                    value={decision.note}
                    onChange={(event) => onNoteChange(event.target.value)}
                    required={decision.action !== 'approve'}
                />
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button disabled={loading} onClick={onCancelDecision}>Hủy</Button>
                <Button
                    variant="contained"
                    color={decision.action === 'approve'
                        ? 'success'
                        : decision.action === 'redo' || decision.action === 'return'
                            ? 'warning'
                            : 'error'}
                    disabled={loading || (decision.action !== 'approve' && !decision.note.trim())}
                    onClick={onConfirmDecision}
                >
                    {loading ? 'Đang xử lý…' : 'Xác nhận'}
                </Button>
            </DialogActions>
        </Dialog>

        <Dialog open={Boolean(discardTarget)} onClose={onCancelDiscard} maxWidth="xs" fullWidth>
            <DialogTitle>
                {discardTarget?.view ? 'Rời chế độ duyệt nhanh?' : 'Rời hồ sơ đang kiểm tra?'}
            </DialogTitle>
            <DialogContent>
                <Typography variant="body2" color="text.secondary">
                    Bạn có thay đổi chưa gửi. Nếu tiếp tục, nội dung kiểm tra hiện tại sẽ bị mất.
                </Typography>
            </DialogContent>
            <DialogActions>
                <Button onClick={onCancelDiscard}>Ở lại</Button>
                <Button color="warning" variant="contained" onClick={onConfirmDiscard}>
                    Bỏ thay đổi và tiếp tục
                </Button>
            </DialogActions>
        </Dialog>
    </>
);

export default TaskReviewQueueDialogs;

import {
    Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
    IconButton, Stack, Typography,
} from '@mui/material';
import { Close, Download, OpenInNew } from '@mui/icons-material';
import FilePreviewBox from './FilePreviewBox';
import { getAssetUrl } from '../../utils/url';

const FilePreviewDialog = ({ file, onClose }) => {
    const fileUrl = file ? getAssetUrl(file.fileUrl) : '';

    return (
        <Dialog open={Boolean(file)} onClose={onClose} fullWidth maxWidth="lg">
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
                <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
                    <Typography variant="h6" fontWeight={700} noWrap>
                        {file?.fileName}
                    </Typography>
                    {file?.outputVersion && (
                        <Chip size="small" color="info" variant="outlined" label={`Phiên bản ${file.outputVersion}`} />
                    )}
                </Stack>
                <IconButton onClick={onClose} size="small" aria-label="Đóng xem trước">
                    <Close />
                </IconButton>
            </DialogTitle>
            <DialogContent dividers>
                {file?.note && (
                    <Typography variant="body2" color="text.secondary" mb={1.5}>
                        <strong>Ghi chú:</strong> {file.note}
                    </Typography>
                )}
                <FilePreviewBox file={file} height={540} />
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 1.5 }}>
                {file && (
                    <>
                        <Button startIcon={<OpenInNew />} href={fileUrl} target="_blank" rel="noreferrer">
                            Mở tab mới
                        </Button>
                        <Button variant="contained" startIcon={<Download />} href={fileUrl} download={file.fileName}>
                            Tải xuống
                        </Button>
                    </>
                )}
                <Button onClick={onClose}>Đóng</Button>
            </DialogActions>
        </Dialog>
    );
};

export default FilePreviewDialog;

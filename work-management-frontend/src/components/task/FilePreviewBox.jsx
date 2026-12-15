import { Box, Button, Typography } from '@mui/material';
import {
    ArticleOutlined, AudioFile, Download, Image as ImageIcon,
    InsertDriveFile, PictureAsPdf, VideoFile,
} from '@mui/icons-material';
import { getAssetUrl } from '../../utils/url';

export const getPreviewKind = (file) => {
    if (!file) return 'none';
    const mime = (file.mimeType || '').toLowerCase();
    const name = (file.fileName || '').toLowerCase();
    if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/.test(name)) return 'image';
    if (mime === 'application/pdf' || /\.pdf$/.test(name)) return 'pdf';
    if (mime.startsWith('video/') || /\.(mp4|webm|ogg)$/.test(name)) return 'video';
    if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/.test(name)) return 'audio';
    if (mime.startsWith('text/') || /\.(txt|csv|json|md|html?)$/.test(name)) return 'text';
    return 'other';
};

export const renderPreviewFileIcon = (kind) => {
    if (kind === 'pdf') return <PictureAsPdf color="error" fontSize="small" />;
    if (kind === 'image') return <ImageIcon color="primary" fontSize="small" />;
    if (kind === 'video') return <VideoFile color="secondary" fontSize="small" />;
    if (kind === 'audio') return <AudioFile color="info" fontSize="small" />;
    if (kind === 'text') return <ArticleOutlined color="action" fontSize="small" />;
    return <InsertDriveFile color="action" fontSize="small" />;
};

const FilePreviewBox = ({ file, height = 500 }) => {
    if (!file) return null;
    const kind = getPreviewKind(file);
    const fileUrl = getAssetUrl(file.fileUrl);

    return (
        <Box
            sx={{
                border: '1px solid #e2e8f0',
                borderRadius: 2,
                bgcolor: '#f1f5f9',
                minHeight: Math.min(height, 400),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
            }}
        >
            {kind === 'image' && (
                <Box
                    component="img"
                    src={fileUrl}
                    alt={file.fileName}
                    sx={{ maxWidth: '100%', maxHeight: height, objectFit: 'contain', p: 1 }}
                />
            )}
            {(kind === 'pdf' || kind === 'text') && (
                <Box
                    component="iframe"
                    title={file.fileName}
                    src={fileUrl}
                    sx={{ width: '100%', height, border: 0, bgcolor: '#fff' }}
                />
            )}
            {kind === 'video' && (
                <Box
                    component="video"
                    controls
                    src={fileUrl}
                    sx={{ width: '100%', maxHeight: height, bgcolor: '#000' }}
                />
            )}
            {kind === 'audio' && (
                <Box sx={{ p: 4, width: '100%', maxWidth: 480, textAlign: 'center' }}>
                    <AudioFile sx={{ fontSize: 48, color: 'primary.main', mb: 1.5 }} />
                    <Typography fontWeight={700} mb={2}>{file.fileName}</Typography>
                    <Box component="audio" controls src={fileUrl} sx={{ width: '100%' }} />
                </Box>
            )}
            {kind === 'other' && (
                <Box sx={{ p: 4, textAlign: 'center', maxWidth: 460 }}>
                    <InsertDriveFile sx={{ fontSize: 52, color: '#64748b', mb: 1.5 }} />
                    <Typography fontWeight={700} mb={0.5}>{file.fileName}</Typography>
                    <Typography variant="body2" color="text.secondary" mb={2}>
                        Định dạng tệp này không hỗ trợ xem trực tiếp trên trình duyệt. Vui lòng tải xuống hoặc mở bằng ứng dụng tương ứng.
                    </Typography>
                    <Button variant="contained" startIcon={<Download />} href={fileUrl} download={file.fileName}>
                        Tải tệp xuống
                    </Button>
                </Box>
            )}
        </Box>
    );
};

export default FilePreviewBox;

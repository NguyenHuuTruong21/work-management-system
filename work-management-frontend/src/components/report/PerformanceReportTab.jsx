import { Card, CardContent, Grid, Typography, Box, Chip } from '@mui/material';

const MetricCard = ({ label, value, color, bg, icon }) => (
    <Card sx={{ height: '100%', border: `1px solid ${bg}` }}>
        <CardContent>
            <Box display="flex" alignItems="center" gap={1} mb={1.5}>
                <Box
                    sx={{
                        width: 36, height: 36, borderRadius: 2,
                        bgcolor: bg, display: 'flex', alignItems: 'center',
                        justifyContent: 'center', fontSize: '1.1rem',
                    }}
                >
                    {icon}
                </Box>
                <Typography variant="body2" color="textSecondary" fontWeight={500}>
                    {label}
                </Typography>
            </Box>
            <Typography variant="h4" fontWeight={700} sx={{ color }}>
                {value}
            </Typography>
        </CardContent>
    </Card>
);

const PerformanceReportTab = ({ data }) => {
    if (!data) {
        return (
            <Typography color="textSecondary" textAlign="center" py={6}>
                Chọn người dùng để xem báo cáo hiệu suất
            </Typography>
        );
    }

    const onTime = Number(data.onTimeTasks) || 0;
    const late = Number(data.lateTasks) || 0;
    const returned = Number(data.returnedTasks) || 0;
    const total = Number(data.totalTasks) || 0;
    const completed = Number(data.completedTasks) || 0;

    return (
        <Grid container spacing={2.5}>
            {/* Thông tin tổng quan */}
            <Grid item xs={12} sm={6} md={3}>
                <MetricCard label="Người thực hiện" value={data.userName || '—'} color="#1e293b" bg="#f1f5f9" icon="👤" />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
                <MetricCard label="Tổng công việc" value={total} color="#2563eb" bg="#eff6ff" icon="📋" />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
                <MetricCard label="Đã hoàn thành" value={completed} color="#10b981" bg="#f0fdf4" icon="✅" />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                    label="Hoàn thành đúng hạn"
                    value={`${Number(data.onTimeCompletionRate || 0).toFixed(1)}%`}
                    color="#2563eb"
                    bg="#eff6ff"
                    icon="🎯"
                />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                    label="Theo hạn ban đầu"
                    value={`${Number(data.onTimeInitialDeadlineRate || 0).toFixed(1)}%`}
                    color="#b45309"
                    bg="#fffbeb"
                    icon="🗓️"
                />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                    label="Theo hạn đã duyệt"
                    value={`${Number(data.onTimeApprovedDeadlineRate ?? data.onTimeCompletionRate ?? 0).toFixed(1)}%`}
                    color="#059669"
                    bg="#ecfdf5"
                    icon="✅"
                />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                    label="Đánh giá TB"
                    value={data.averageRating != null ? `${Number(data.averageRating).toFixed(1)} ⭐` : '—'}
                    color="#f59e0b"
                    bg="#fffbeb"
                    icon="⭐"
                />
            </Grid>

            {/* 3 chỉ số hiệu suất chính */}
            <Grid item xs={12}>
                <Card sx={{ background: 'linear-gradient(135deg, #f8fafc 0%, #f0f9ff 100%)', border: '1px solid #e2e8f0' }}>
                    <CardContent sx={{ p: 3 }}>
                        <Typography variant="h6" fontWeight={700} mb={2.5} color="#1e293b">
                            Thống kê hiệu suất công việc
                        </Typography>
                        <Grid container spacing={3}>
                            <Grid item xs={12} sm={4}>
                                <Box
                                    sx={{
                                        p: 2.5, borderRadius: 3, bgcolor: '#f0fdf4',
                                        border: '2px solid #10b981', textAlign: 'center',
                                    }}
                                >
                                    <Typography variant="h2" fontWeight={800} sx={{ color: '#10b981', lineHeight: 1 }}>
                                        {onTime}
                                    </Typography>
                                    <Box display="flex" alignItems="center" justifyContent="center" gap={0.5} mt={1}>
                                        <Chip label="Đúng hạn" size="small" sx={{ bgcolor: '#10b981', color: 'white', fontWeight: 700 }} />
                                    </Box>
                                    <Typography variant="caption" color="textSecondary" mt={0.5} display="block">
                                        Hoàn thành trước / đúng deadline
                                    </Typography>
                                </Box>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                                <Box
                                    sx={{
                                        p: 2.5, borderRadius: 3, bgcolor: '#fef2f2',
                                        border: '2px solid #ef4444', textAlign: 'center',
                                    }}
                                >
                                    <Typography variant="h2" fontWeight={800} sx={{ color: '#ef4444', lineHeight: 1 }}>
                                        {late}
                                    </Typography>
                                    <Box display="flex" alignItems="center" justifyContent="center" gap={0.5} mt={1}>
                                        <Chip label="Trễ hạn" size="small" sx={{ bgcolor: '#ef4444', color: 'white', fontWeight: 700 }} />
                                    </Box>
                                    <Typography variant="caption" color="textSecondary" mt={0.5} display="block">
                                        Hoàn thành sau / chưa xong đã quá hạn
                                    </Typography>
                                </Box>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                                <Box
                                    sx={{
                                        p: 2.5, borderRadius: 3, bgcolor: '#fffbeb',
                                        border: '2px solid #f59e0b', textAlign: 'center',
                                    }}
                                >
                                    <Typography variant="h2" fontWeight={800} sx={{ color: '#f59e0b', lineHeight: 1 }}>
                                        {returned}
                                    </Typography>
                                    <Box display="flex" alignItems="center" justifyContent="center" gap={0.5} mt={1}>
                                        <Chip label="Bị trả lại" size="small" sx={{ bgcolor: '#f59e0b', color: 'white', fontWeight: 700 }} />
                                    </Box>
                                    <Typography variant="caption" color="textSecondary" mt={0.5} display="block">
                                        Ban Giám Đốc trả về yêu cầu sửa lại
                                    </Typography>
                                </Box>
                            </Grid>
                        </Grid>
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
};

export default PerformanceReportTab;

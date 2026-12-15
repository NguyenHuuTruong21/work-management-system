import { Card, CardContent, Grid, LinearProgress, Typography } from '@mui/material';

const SLAReportTab = ({ data }) => {
    if (!data) {
        return (
            <Typography color="textSecondary" textAlign="center" py={6}>
                Chưa có dữ liệu báo cáo SLA
            </Typography>
        );
    }

    const slaRate = Number(data.slaRate) || 0;
    const metrics = [
        { label: 'Tổng công việc', value: data.totalTasks ?? 0 },
        { label: 'Hoàn thành đúng hạn', value: data.onTimeTasks ?? 0 },
        { label: 'Quá hạn', value: data.overdueTasks ?? 0 },
    ];

    return (
        <Grid container spacing={2.5}>
            {metrics.map((metric) => (
                <Grid item xs={12} sm={6} md={4} key={metric.label}>
                    <Card>
                        <CardContent>
                            <Typography variant="body2" color="textSecondary" mb={1}>
                                {metric.label}
                            </Typography>
                            <Typography variant="h4" fontWeight={700}>
                                {metric.value}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            ))}
            <Grid item xs={12}>
                <Card>
                    <CardContent>
                        <Typography fontWeight={600} mb={1}>
                            Tỷ lệ SLA: {slaRate.toFixed(1)}%
                        </Typography>
                        <LinearProgress
                            variant="determinate"
                            value={Math.min(100, Math.max(0, slaRate))}
                            sx={{ height: 8, borderRadius: 4 }}
                        />
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
};

export default SLAReportTab;

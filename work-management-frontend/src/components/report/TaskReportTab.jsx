import { useState } from 'react';
import {
    Box, Card, CardContent, Grid, Stack, Typography, Chip, LinearProgress,
    Tabs, Tab, Divider,
} from '@mui/material';
import {
    Assignment, CheckCircle, Warning, HourglassEmpty,
    Check, Error,
} from '@mui/icons-material';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import dayjs from 'dayjs';
import ReportTable from './ReportTable';

const formatDate = (value) => (value ? dayjs(value).format('DD/MM/YYYY') : '—');

const TaskReportTab = ({ data }) => {
    const [subTab, setSubTab] = useState(0);

    if (!data) {
        return (
            <Typography color="textSecondary" textAlign="center" py={6}>
                Chưa có dữ liệu báo cáo công việc
            </Typography>
        );
    }

    const total = Number(data.total) || 0;
    const done = Number(data.done) || 0;
    const doing = Number(data.doing) || 0;
    const overdue = Number(data.overdue) || 0;
    const onTimeCount = data.onTimeTasks?.length ?? 0;
    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;
    const onTimeRate = data.onTimeCompletionRate != null
        ? Math.round(Number(data.onTimeCompletionRate))
        : 0;

    // 4 Key KPI metrics for clean executive summary
    const topMetrics = [
        {
            label: 'Tổng công việc',
            value: total,
            color: '#2563eb',
            bg: '#eff6ff',
            icon: <Assignment sx={{ fontSize: 22, color: '#2563eb' }} />,
            sub: 'Tổng số đầu việc trong kỳ',
        },
        {
            label: 'Đang thực hiện',
            value: doing,
            color: '#d97706',
            bg: '#fffbeb',
            icon: <HourglassEmpty sx={{ fontSize: 22, color: '#d97706' }} />,
            sub: `${data.pendingReview ?? 0} việc chờ duyệt`,
        },
        {
            label: 'Đã hoàn thành',
            value: done,
            color: '#059669',
            bg: '#ecfdf5',
            icon: <CheckCircle sx={{ fontSize: 22, color: '#059669' }} />,
            sub: `Đạt ${completionRate}% tổng khối lượng`,
        },
        {
            label: 'Quá hạn / Trễ',
            value: overdue,
            color: '#dc2626',
            bg: '#fef2f2',
            icon: <Warning sx={{ fontSize: 22, color: '#dc2626' }} />,
            sub: overdue > 0 ? 'Cần xử lý kịp thời' : 'Tiến độ rất tốt',
        },
    ];

    const statusData = [
        { name: 'Đã hoàn thành', value: done, color: '#10b981' },
        { name: 'Đang thực hiện', value: doing, color: '#f59e0b' },
        { name: 'Chờ duyệt', value: Number(data.pendingReview) || 0, color: '#8b5cf6' },
        { name: 'Bị trả lại', value: Number(data.returned) || 0, color: '#ea580c' },
        { name: 'Quá hạn', value: overdue, color: '#ef4444' },
        { name: 'Chưa bắt đầu', value: Number(data.todo) || 0, color: '#3b82f6' },
    ].filter((item) => item.value > 0);

    return (
        <Box>
            {/* Hàng 1: 4 Thẻ KPI chính - thiết kế phẳng, thanh thoát */}
            <Grid container spacing={2} mb={3}>
                {topMetrics.map((metric) => (
                    <Grid item xs={12} sm={6} md={3} key={metric.label}>
                        <Card
                            sx={{
                                border: '1px solid #e2e8f0',
                                borderRadius: 2.5,
                                height: '100%',
                                transition: 'all 0.2s ease',
                                '&:hover': { borderColor: metric.color, boxShadow: '0 4px 12px rgba(0,0,0,0.04)' },
                            }}
                        >
                            <CardContent sx={{ p: 2.25, '&:last-child': { pb: 2.25 } }}>
                                <Box display="flex" alignItems="center" justifyContent="space-between" mb={1.2}>
                                    <Typography variant="body2" color="#64748b" fontWeight={600} fontSize="0.82rem">
                                        {metric.label}
                                    </Typography>
                                    <Box
                                        sx={{
                                            width: 36,
                                            height: 36,
                                            borderRadius: 2,
                                            bgcolor: metric.bg,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        {metric.icon}
                                    </Box>
                                </Box>
                                <Typography variant="h4" fontWeight={700} sx={{ color: metric.color, mb: 0.5 }}>
                                    {metric.value}
                                </Typography>
                                <Typography variant="caption" color="#94a3b8" fontSize="0.75rem">
                                    {metric.sub}
                                </Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                ))}
            </Grid>

            <Card sx={{ mb: 3, border: '1px solid #e2e8f0', borderRadius: 2.5 }}>
                <CardContent>
                    <Typography variant="subtitle1" fontWeight={700} mb={1}>
                        Mức độ hoàn thành theo hai mốc thời hạn
                    </Typography>
                    <Typography variant="body2" color="text.secondary" mb={2}>
                        Tách riêng kỷ luật theo kế hoạch ban đầu và tiến độ theo hạn đã được phê duyệt.
                    </Typography>
                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={6}>
                            <Typography variant="body2" color="text.secondary">Theo hạn ban đầu</Typography>
                            <Typography variant="h5" fontWeight={700}>
                                {Number(data.onTimeInitialDeadlineRate || 0).toFixed(1)}%
                            </Typography>
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Typography variant="body2" color="text.secondary">Theo hạn đã được duyệt</Typography>
                            <Typography variant="h5" fontWeight={700}>
                                {Number(data.onTimeApprovedDeadlineRate ?? data.onTimeCompletionRate ?? 0).toFixed(1)}%
                            </Typography>
                        </Grid>
                    </Grid>
                </CardContent>
            </Card>

            {/* Hàng 2: Bố cục 2 Cột Cân Đối (Trái: Biểu đồ Donut | Phải: Tiến độ & Tình trạng SLA) */}
            <Grid container spacing={2.5} mb={3}>
                {/* Cột Trái (5/12): Biểu đồ phân bổ trạng thái dạng Donut */}
                <Grid item xs={12} md={5}>
                    <Card sx={{ border: '1px solid #e2e8f0', borderRadius: 2.5, height: '100%' }}>
                        <CardContent sx={{ p: 2.5 }}>
                            <Typography variant="subtitle1" fontWeight={700} color="#0f172a" mb={1}>
                                Cơ cấu trạng thái công việc
                            </Typography>
                            <Typography variant="caption" color="textSecondary" display="block" mb={2}>
                                Phân bổ theo tỷ trọng công việc thực tế
                            </Typography>

                            {statusData.length > 0 ? (
                                <Box sx={{ width: '100%', height: 220, position: 'relative' }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={statusData}
                                                dataKey="value"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={55}
                                                outerRadius={85}
                                                paddingAngle={3}
                                            >
                                                {statusData.map((item) => (
                                                    <Cell key={item.name} fill={item.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                formatter={(val, name) => [`${val} việc`, name]}
                                                contentStyle={{ borderRadius: 8, fontSize: '0.8rem' }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    {/* Trung tâm biểu đồ hiển thị tổng số */}
                                    <Box
                                        sx={{
                                            position: 'absolute',
                                            top: '50%',
                                            left: '50%',
                                            transform: 'translate(-50%, -50%)',
                                            textAlign: 'center',
                                            pointerEvents: 'none',
                                        }}
                                    >
                                        <Typography variant="h5" fontWeight={700} color="#0f172a" lineHeight={1}>
                                            {total}
                                        </Typography>
                                        <Typography variant="caption" color="#64748b" fontSize="0.7rem">
                                            việc
                                        </Typography>
                                    </Box>
                                </Box>
                            ) : (
                                <Box py={8} textAlign="center">
                                    <Typography color="textSecondary" variant="body2">
                                        Không có công việc trong khoảng thời gian này
                                    </Typography>
                                </Box>
                            )}

                            {/* Legend gọn gàng dưới biểu đồ */}
                            <Stack direction="row" flexWrap="wrap" gap={1.2} justifyContent="center" mt={1}>
                                {statusData.map((item) => (
                                    <Box key={item.name} display="flex" alignItems="center" gap={0.6}>
                                        <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: item.color }} />
                                        <Typography variant="caption" color="#475569" fontSize="0.75rem">
                                            {item.name}: <strong>{item.value}</strong>
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Cột Phải (7/12): Tiến độ thực hiện & Tình trạng bàn giao */}
                <Grid item xs={12} md={7}>
                    <Card sx={{ border: '1px solid #e2e8f0', borderRadius: 2.5, height: '100%' }}>
                        <CardContent sx={{ p: 2.5 }}>
                            <Typography variant="subtitle1" fontWeight={700} color="#0f172a" mb={1}>
                                Tình trạng hoàn thành & Tiến độ
                            </Typography>
                            <Typography variant="caption" color="textSecondary" display="block" mb={2.5}>
                                Đánh giá tỷ lệ giao hàng đúng hạn và khối lượng giải quyết
                            </Typography>

                            <Stack spacing={2.5}>
                                {/* Tiến độ hoàn thành tổng thể */}
                                <Box>
                                    <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.75}>
                                        <Typography variant="body2" fontWeight={600} color="#334155">
                                            Tỷ lệ hoàn thành công việc
                                        </Typography>
                                        <Typography variant="body2" fontWeight={700} color="#059669">
                                            {completionRate}% ({done}/{total} việc)
                                        </Typography>
                                    </Box>
                                    <LinearProgress
                                        variant="determinate"
                                        value={completionRate}
                                        sx={{
                                            height: 8,
                                            borderRadius: 4,
                                            bgcolor: '#e2e8f0',
                                            '& .MuiLinearProgress-bar': { bgcolor: '#10b981', borderRadius: 4 },
                                        }}
                                    />
                                </Box>

                                {/* Tỷ lệ đúng hạn */}
                                <Box>
                                    <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.75}>
                                        <Typography variant="body2" fontWeight={600} color="#334155">
                                            Chất lượng giao hàng đúng hạn
                                        </Typography>
                                        <Typography variant="body2" fontWeight={700} color={onTimeRate >= 80 ? '#059669' : '#d97706'}>
                                            {onTimeRate}% đạt chuẩn
                                        </Typography>
                                    </Box>
                                    <LinearProgress
                                        variant="determinate"
                                        value={onTimeRate}
                                        sx={{
                                            height: 8,
                                            borderRadius: 4,
                                            bgcolor: '#e2e8f0',
                                            '& .MuiLinearProgress-bar': {
                                                bgcolor: onTimeRate >= 80 ? '#10b981' : '#f59e0b',
                                                borderRadius: 4,
                                            },
                                        }}
                                    />
                                </Box>

                                <Divider sx={{ my: 0.5 }} />

                                {/* 2 Khối tóm tắt: Đúng hạn vs Trễ hạn */}
                                <Grid container spacing={2}>
                                    <Grid item xs={6}>
                                        <Box
                                            sx={{
                                                p: 1.75,
                                                borderRadius: 2,
                                                bgcolor: '#f0fdf4',
                                                border: '1px solid #bbf7d0',
                                            }}
                                        >
                                            <Stack direction="row" alignItems="center" spacing={1} mb={0.5}>
                                                <Check sx={{ color: '#16a34a', fontSize: 18 }} />
                                                <Typography variant="body2" fontWeight={700} color="#15803d">
                                                    Đúng hạn
                                                </Typography>
                                            </Stack>
                                            <Typography variant="h5" fontWeight={700} color="#166534">
                                                {onTimeCount}
                                            </Typography>
                                            <Typography variant="caption" color="#15803d" fontSize="0.72rem">
                                                Hoàn thành chuẩn SLA
                                            </Typography>
                                        </Box>
                                    </Grid>

                                    <Grid item xs={6}>
                                        <Box
                                            sx={{
                                                p: 1.75,
                                                borderRadius: 2,
                                                bgcolor: overdue > 0 ? '#fef2f2' : '#f8fafc',
                                                border: `1px solid ${overdue > 0 ? '#fecaca' : '#e2e8f0'}`,
                                            }}
                                        >
                                            <Stack direction="row" alignItems="center" spacing={1} mb={0.5}>
                                                <Error sx={{ color: overdue > 0 ? '#dc2626' : '#94a3b8', fontSize: 18 }} />
                                                <Typography variant="body2" fontWeight={700} color={overdue > 0 ? '#b91c1c' : '#64748b'}>
                                                    Trễ hạn
                                                </Typography>
                                            </Stack>
                                            <Typography variant="h5" fontWeight={700} color={overdue > 0 ? '#991b1b' : '#64748b'}>
                                                {overdue}
                                            </Typography>
                                            <Typography variant="caption" color={overdue > 0 ? '#b91c1c' : '#94a3b8'} fontSize="0.72rem">
                                                {overdue > 0 ? 'Cần đôn đốc xử lý' : 'Không có việc trễ'}
                                            </Typography>
                                        </Box>
                                    </Grid>
                                </Grid>
                            </Stack>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Hàng 3: Danh sách công việc chi tiết dạng Tabs gọn gàng (không xếp chồng kéo dài trang) */}
            <Card sx={{ border: '1px solid #e2e8f0', borderRadius: 2.5 }}>
                <Box sx={{ borderBottom: '1px solid #e2e8f0', px: 2 }}>
                    <Tabs
                        value={subTab}
                        onChange={(e, val) => setSubTab(val)}
                        sx={{
                            '& .MuiTab-root': {
                                textTransform: 'none',
                                fontWeight: 600,
                                fontSize: '0.875rem',
                                minHeight: 48,
                            },
                        }}
                    >
                        <Tab
                            label={
                                <Box display="flex" alignItems="center" gap={1}>
                                    <span>Hoàn thành đúng hạn</span>
                                    <Chip label={onTimeCount} size="small" sx={{ height: 20, bgcolor: '#ecfdf5', color: '#059669', fontWeight: 700 }} />
                                </Box>
                            }
                        />
                        <Tab
                            label={
                                <Box display="flex" alignItems="center" gap={1}>
                                    <span>Công việc trễ hạn</span>
                                    <Chip
                                        label={data.overdueTaskDetails?.length || overdue}
                                        size="small"
                                        sx={{
                                            height: 20,
                                            bgcolor: overdue > 0 ? '#fef2f2' : '#f1f5f9',
                                            color: overdue > 0 ? '#dc2626' : '#64748b',
                                            fontWeight: 700,
                                        }}
                                    />
                                </Box>
                            }
                        />
                    </Tabs>
                </Box>

                <CardContent sx={{ p: 2 }}>
                    {subTab === 0 && (
                        <ReportTable
                            rows={data.onTimeTasks || []}
                            emptyMessage="Không có công việc hoàn thành đúng hạn trong khoảng thời gian này"
                            columns={[
                                {
                                    key: 'task',
                                    label: 'Công việc',
                                    render: (row) => `${row.taskCode || '—'} ${row.title || ''}`.trim(),
                                },
                                { key: 'assigneeName', label: 'Người thực hiện' },
                                { key: 'completedAt', label: 'Ngày hoàn thành', render: (row) => formatDate(row.completedAt) },
                                { key: 'onTime', label: 'Kết quả', render: () => '✅ Đúng hạn' },
                            ]}
                        />
                    )}

                    {subTab === 1 && (
                        <ReportTable
                            rows={data.overdueTaskDetails || []}
                            emptyMessage="Không có công việc trễ hạn trong khoảng thời gian này"
                            columns={[
                                {
                                    key: 'task',
                                    label: 'Công việc',
                                    render: (row) => `${row.taskCode || '—'} ${row.title || ''}`.trim(),
                                },
                                { key: 'assigneeName', label: 'Người thực hiện' },
                                { key: 'deadline', label: 'Ngày hết hạn', render: (row) => formatDate(row.deadline) },
                                { key: 'daysLate', label: 'Số ngày trễ', render: (row) => `${row.daysLate} ngày` },
                                {
                                    key: 'severity',
                                    label: 'Mức độ',
                                    render: (row) => ({
                                        DANGEROUS: '🔴 Nguy hiểm',
                                        URGENT: '🔴 Khẩn cấp',
                                        OVERDUE: '⚠️ Cần xử lý',
                                    }[row.severity] || '⚠️ Cần xử lý'),
                                },
                            ]}
                        />
                    )}
                </CardContent>
            </Card>
        </Box>
    );
};

export default TaskReportTab;

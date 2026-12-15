import { Typography } from '@mui/material';

const WorkloadSummary = ({ person, workload = {} }) => {
    const isReviewer = person.role === 'REVIEWER';
    const activeCount = isReviewer ? workload.reviewTaskCount : workload.activeTaskCount;
    const overdueCount = isReviewer ? workload.reviewOverdueTaskCount : workload.overdueTaskCount;

    return (
        <Typography variant="caption" color="text.secondary" display="block">
            {person.department || workload.department || 'Chưa rõ bộ phận'}
            {' · '}
            {isReviewer ? 'Đang kiểm duyệt' : 'Đang làm'}: {activeCount || 0}
            {' · '}
            {isReviewer ? 'Chờ nhận kiểm duyệt' : 'Chờ tiếp nhận'}: {workload.pendingAcceptanceCount || 0}
            {' · '}Quá hạn: {overdueCount || 0}
        </Typography>
    );
};

export default WorkloadSummary;

import { Alert, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import SplitQueueWorkspace from '../../components/task/SplitQueueWorkspace';

const TaskApprovalQueue = () => {
    const navigate = useNavigate();

    return (
        <SplitQueueWorkspace
            mode="director"
            title="Ban Giám đốc phê duyệt công việc"
            subtitle="Xem trực tiếp kết quả bàn giao, nhận xét kiểm tra chất lượng và ra quyết định phê duyệt cuối."
            listTitle="Hồ sơ chờ phê duyệt"
            emptyTitle="Không có công việc đang chờ phê duyệt"
            emptySubtitle="Công việc chỉ xuất hiện tại đây sau khi Kiểm tra viên xác nhận đạt yêu cầu."
            actionButtonLabel="Xem & duyệt"
            showReviewNote
            extraActions={(
                <Button variant="outlined" onClick={() => navigate('/tasks/work-queue')}>
                    Mở hàng đợi công việc
                </Button>
            )}
            infoBanner={(
                <Alert severity="info" sx={{ mb: 2 }}>
                    Trang này chỉ hiển thị công việc đang chờ Ban Giám đốc quyết định cuối. Việc được giao,
                    đang thực hiện, bị trả lại hoặc quá hạn nằm trong Hàng đợi công việc.
                </Alert>
            )}
        />
    );
};

export default TaskApprovalQueue;

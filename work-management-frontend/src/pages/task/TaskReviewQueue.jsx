import SplitQueueWorkspace from '../../components/task/SplitQueueWorkspace';

const TaskReviewQueue = () => (
    <SplitQueueWorkspace
        mode="reviewer"
        title="Hàng đợi kiểm tra chất lượng"
        subtitle="Xem trước tài liệu đầu ra, đối chiếu đầu vào và quyết định kiểm duyệt ngay tại chỗ."
        listTitle="Hồ sơ chờ kiểm tra"
        emptyTitle="Không có công việc chờ kiểm tra"
        emptySubtitle="Các công việc được giao kiểm tra sẽ xuất hiện tại đây."
        actionButtonLabel="Xem xét"
    />
);

export default TaskReviewQueue;

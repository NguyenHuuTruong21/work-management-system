# Work Management Frontend

Giao diện React/Vite cho ứng dụng quản lý công việc. Danh mục chức năng và hướng dẫn chạy toàn hệ thống nằm trong [HELP.md](../HELP.md).

## Chế độ xem công việc

Trang công việc hỗ trợ dạng bảng, Kanban và lịch. Kanban cho phép kéo thả theo trạng thái; lịch cho phép kéo công việc chưa có hạn vào ngày cần xếp. Màu thẻ được lưu theo trình duyệt. Đổi hạn đã có sẽ gửi đề xuất gia hạn theo workflow hiện tại.

## Chạy cục bộ

```powershell
npm ci
npm run dev
```

Kiểm tra bản build và lint:

```powershell
npm run build
npm run lint
```

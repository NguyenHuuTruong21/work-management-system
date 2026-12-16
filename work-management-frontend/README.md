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

## Triển khai trên Render

Backend và giao diện là hai dịch vụ riêng. URL Web Service backend chỉ phục vụ API; mở URL gốc backend không phải là trang giao diện và có thể trả về `403`.

1. Tạo một **Static Site** trên Render từ thư mục `work-management-frontend`.
2. Cấu hình build command `npm ci && npm run build` và publish directory `dist`.
3. Thêm biến môi trường cho Static Site trước khi build:
   - `VITE_API_URL=https://work-management-o3u5.onrender.com/api`
4. Sau khi Static Site được tạo, sao chép origin của nó (ví dụ `https://ten-giao-dien.onrender.com`) vào biến môi trường `CORS_ALLOWED_ORIGINS` của Web Service backend. Chỉ nhập origin, không thêm `/api`.
5. Redeploy cả hai dịch vụ. Truy cập URL Static Site để dùng ứng dụng; giữ nguyên URL Web Service để frontend gọi API.

Nếu cần tải trực tiếp các đường dẫn như `/login` hoặc `/tasks`, thêm rewrite rule cho Static Site: source `/*`, destination `/index.html`, action **Rewrite**.

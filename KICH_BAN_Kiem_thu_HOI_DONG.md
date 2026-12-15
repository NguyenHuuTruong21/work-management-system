# KỊCH BẢN KIỂM THỬ VÀ TRÌNH DIỄN HỘI ĐỒNG

## 1. Mục tiêu

Kịch bản này dùng để kiểm thử và trình diễn toàn bộ chức năng của hệ thống **Quản lý công việc Trung tâm Số và Học liệu**. Nội dung được chia thành hai phần:

- **Bản chính:** luồng nghiệp vụ bắt buộc, trình diễn liên tục từ lúc tạo công việc đến khi hoàn tất và báo cáo.
- **Bản phụ:** các chức năng hỗ trợ, quản trị, phân quyền, xử lý ngoại lệ và kiểm tra dữ liệu.

Mọi chức năng trong kịch bản đều có: tài khoản thực hiện, dữ liệu test, bước thao tác, kết quả mong đợi và minh chứng cần lưu.

## 2. Điều kiện chuẩn bị

1. Backend chạy thành công tại `http://localhost:8080`.
2. Frontend chạy thành công tại `http://localhost:5173`.
3. Database kiểm thử đã chạy `create_admin.sql`.
4. Mật khẩu chung của tài khoản seed: `Qnu@123456`.
5. Máy trình diễn có ảnh `minh-chung-input.png`, file `mau-input.docx`, file `ket-qua.pdf` và file `file-sai.exe`.
6. Trình duyệt ở chế độ 100%, không lưu tài khoản cũ; mỗi vai trò đăng nhập bằng trình duyệt hoặc cửa sổ riêng.
7. Ghi nhận kết quả theo mã `PASS`, `FAIL`, `BLOCKED` hoặc `NOT APPLICABLE`.

## 3. Tài khoản và dữ liệu test

| Mã | Tài khoản | Vai trò | Bộ phận | Mục đích |
|---|---|---|---|---|
| U01 | `admin1` | ADMIN | Ban Giám đốc | Quản trị tài khoản, danh mục, báo cáo |
| U02 | `director1` | DIRECTOR | Ban Giám đốc | Tạo việc, phê duyệt, điều phối |
| U03 | `pm1` | MANAGER | Tổ Kỹ thuật - Hệ thống số | Tạo việc, giao việc, quản lý đội |
| U04 | `engineer1` | STAFF | Tổ Kỹ thuật - Hệ thống số | Thực hiện công việc |
| U05 | `engineer2` | STAFF | Tổ Kỹ thuật - Hệ thống số | Người phối hợp, thay thế hoặc kiểm tra quyền |
| U06 | `reviewer1` | REVIEWER | Tổ Kỹ thuật - Hệ thống số | Kiểm tra kết quả |
| U07 | `engineer5` | STAFF | Tổ Học liệu số | Kiểm tra phạm vi bộ phận |
| U08 | `locked1` | STAFF | Tổ Kỹ thuật - Hệ thống số | Tài khoản khóa/vô hiệu hóa |

> Nếu dữ liệu seed không có `locked1`, ADMIN tạo tài khoản này trước buổi trình diễn.

### Bộ dữ liệu công việc

| Mã | Tiêu đề | Loại | Ưu tiên | Người thực hiện | Kiểm tra viên | Mục đích |
|---|---|---|---|---|---|---|
| T01 | Cập nhật hệ thống quản lý tài liệu số | NORMAL | HIGH | engineer1 | reviewer1 | Luồng chính |
| T02 | Xử lý hồ sơ học liệu Khoa Công nghệ | DOCUMENT_PROCESSING | MEDIUM | engineer1 | reviewer1 | Xử lý văn bản/hồ sơ |
| T03 | Bảo trì máy chủ lưu trữ tháng 12 | MAINTENANCE | HIGH | engineer2 | reviewer1 | Lịch bảo trì |
| T04 | Sự cố mất kết nối phòng học A101 | EMERGENCY | URGENT | engineer1 | reviewer1 | Sự cố khẩn cấp |
| T05 | Hỗ trợ truy cập LMS cho giảng viên | SUPPORT | HIGH | engineer2 | reviewer1 | Ticket hỗ trợ |
| T06 | Triển khai hệ thống học liệu số | NORMAL | HIGH | engineer1 | reviewer1 | Công việc cha |
| T07 | Xây dựng cấu trúc thư mục học liệu | NORMAL | MEDIUM | engineer2 | reviewer1 | Công việc con của T06 |
| T08 | Nhập dữ liệu học liệu môn Công nghệ | NORMAL | MEDIUM | engineer1 | reviewer1 | Công việc con của T06 |
| T09 | Công việc quá hạn kiểm thử SLA | NORMAL | URGENT | engineer1 | reviewer1 | Báo cáo SLA |
| T10 | Công việc bị hủy kiểm thử lịch sử | NORMAL | LOW | engineer2 | reviewer1 | Lưu vết và xóa mềm |

### Bộ dữ liệu danh mục và bộ phận

- Bộ phận: `Tổ Kỹ thuật - Hệ thống số`, `Tổ Học liệu số`, `Tổ Hành chính - Văn thư`.
- Danh mục: `Hệ thống số`, `Học liệu`, `Hành chính`, `Bảo trì`, `Hỗ trợ`.
- Phân loại Task: `NORMAL`, `DOCUMENT_PROCESSING`, `SUPPORT`, `MAINTENANCE`, `EMERGENCY`.
- Mức ưu tiên: `LOW`, `MEDIUM`, `HIGH`, `URGENT`.

## 4. BẢN CHÍNH — LUỒNG NGHIỆP VỤ HOÀN CHỈNH

### BC-01. Đăng nhập và kiểm tra Dashboard

**Tài khoản:** U03 (`pm1`).

1. Mở `/login`, nhập sai mật khẩu một lần; hệ thống hiển thị thông báo lỗi.
2. Đăng nhập bằng `pm1` / `Qnu@123456`.
3. Kiểm tra Dashboard, tên người dùng, vai trò và bộ phận.
4. Mở thông báo và hồ sơ cá nhân.

**Kết quả mong đợi:** Đăng nhập thành công; Dashboard hiển thị đúng dữ liệu theo quyền; không xuất hiện menu ngoài phạm vi.

**Minh chứng:** `BC-01-dashboard.png`, `BC-01-profile.png`.

### BC-02. Tạo công việc chính T01

**Tài khoản:** U03 (`pm1`).

1. Mở **Danh sách công việc** → **Tạo công việc**.
2. Nhập:
   - Tiêu đề: `Cập nhật hệ thống quản lý tài liệu số`.
   - Mô tả: `Nâng cấp quy trình lưu trữ, tìm kiếm và phân quyền tài liệu số`.
   - Loại: `NORMAL`.
   - Ưu tiên: `HIGH`.
   - Danh mục: `Hệ thống số`.
   - Bộ phận: `Tổ Kỹ thuật - Hệ thống số`.
   - Người thực hiện: `engineer1`.
   - Người kiểm tra: `reviewer1`.
   - Người phối hợp: `engineer2`.
   - Ngày bắt đầu: ngày hiện tại.
   - Hạn: 5 ngày kể từ ngày hiện tại.
   - Thời lượng dự kiến: `24`.
   - Yêu cầu phê duyệt cuối: `Có`.
   - Kết quả bàn giao: `Báo cáo cập nhật hệ thống và tài liệu hướng dẫn`.
3. Lưu công việc.

**Kết quả mong đợi:** Tạo thành công; mã công việc không trùng; trạng thái ban đầu `TODO`; U04 và U06 nhận thông báo; công việc xuất hiện trong danh sách và hàng đợi.

**Minh chứng:** `BC-02-create.png`, `BC-02-notification.png`.

### BC-03. Tiếp nhận công việc

**Tài khoản:** U04 (`engineer1`).

1. Mở **Hàng đợi công việc** hoặc **Theo dõi công việc**.
2. Mở T01 và xác nhận **Chấp nhận phân công**.
3. Kiểm tra trạng thái chuyển từ `TODO` sang `CONFIRMED`.

**Kết quả mong đợi:** Người thực hiện được ghi nhận; lịch sử phân công có thời điểm và người thao tác; thông báo được đánh dấu đã đọc.

**Minh chứng:** `BC-03-accepted.png`.

### BC-04. Thực hiện và cập nhật tiến độ

**Tài khoản:** U04 (`engineer1`).

1. Mở T01, chuyển sang `DOING`.
2. Cập nhật:
   - Tiến độ: `40%`.
   - Nội dung: `Hoàn tất khảo sát dữ liệu và thiết kế phân quyền`.
   - Thời gian thực tế: `8`.
   - Kết quả tạm thời: `Bản thiết kế cấu trúc thư mục`.
3. Tải file `mau-input.docx` với loại `INPUT`.
4. Tải file `ket-qua.pdf` với loại `OUTPUT`.
5. Thêm bình luận `@reviewer1 Đã hoàn tất bản thiết kế, đề nghị kiểm tra`.

**Kết quả mong đợi:** Tiến độ và thời gian thực tế được lưu; file hiển thị đúng loại; mention tạo thông báo cho U06; lịch sử ghi nhận thay đổi.

**Minh chứng:** `BC-04-progress.png`, `BC-04-attachment.png`, `BC-04-comment.png`.

### BC-05. Tạm dừng và tiếp tục

**Tài khoản:** U04 (`engineer1`).

1. Chuyển T01 sang `ON_HOLD`, lý do `Chờ xác nhận cấu trúc dữ liệu`.
2. Kiểm tra trạng thái trước khi tạm dừng được lưu.
3. Tiếp tục công việc và kiểm tra trạng thái quay lại `DOING`.

**Kết quả mong đợi:** Không mất tiến độ hoặc file; lịch sử ghi nhận cả hai lần chuyển trạng thái.

**Minh chứng:** `BC-05-on-hold.png`.

### BC-06. Xin gia hạn

**Tài khoản:** U04 (`engineer1`).

1. Mở T01 → **Yêu cầu gia hạn**.
2. Chọn ngày mới: 8 ngày kể từ ngày hiện tại.
3. Nhập lý do: `Cần bổ sung dữ liệu từ các đơn vị`.
4. Gửi yêu cầu.

**Tài khoản:** U03 (`pm1`).

5. Mở **Yêu cầu gia hạn**, chọn T01 và phê duyệt.
6. Kiểm tra hạn mới của T01.

**Kết quả mong đợi:** Yêu cầu có trạng thái `PENDING`, sau đó `APPROVED`; hạn mới được cập nhật; hạn cũ còn trong lịch sử; U04 nhận thông báo.

**Minh chứng:** `BC-06-extension-request.png`, `BC-06-extension-approved.png`.

### BC-07. Bàn giao và gửi kiểm tra

**Tài khoản:** U04 (`engineer1`).

1. Cập nhật tiến độ `100%`, thời gian thực tế `20`.
2. Cập nhật nội dung: `Hoàn tất cập nhật và kiểm thử nội bộ`.
3. Mở **Bàn giao**; chọn U05 (`engineer2`) làm người nhận; nhập nội dung bàn giao.
4. Gửi kết quả kiểm tra.

**Kết quả mong dự:** T01 chuyển sang `REVIEW` hoặc `PENDING_REVIEW`; người nhận và người kiểm tra nhận thông báo; file kết quả được liên kết đúng.

**Minh chứng:** `BC-07-handover.png`, `BC-07-submit-review.png`.

### BC-08. Kiểm tra viên xác nhận

**Tài khoản:** U06 (`reviewer1`).

1. Mở **Chờ tôi kiểm tra**.
2. Mở T01 và bấm **Bắt đầu kiểm tra**.
3. Kiểm tra file, tiến độ, lịch sử và nội dung bàn giao.
4. Bấm **Xác nhận đạt**.

**Kết quả mong đợi:** T01 chuyển sang `PENDING_APPROVAL` vì yêu cầu phê duyệt cuối; U02 nhận thông báo; không thể chuyển trực tiếp sang `DONE`.

**Minh chứng:** `BC-08-review-approved.png`.

### BC-09. Ban Giám đốc phê duyệt

**Tài khoản:** U02 (`director1`).

1. Mở **Chờ Ban Giám đốc phê duyệt**.
2. Mở T01; xem kết quả kiểm tra và file.
3. Bấm **Phê duyệt**; nhập ghi chú `Đạt yêu cầu, đồng ý hoàn tất`.

**Kết quả mong đợi:** T01 chuyển `DONE`; U03 và U04 nhận thông báo; Dashboard và báo cáo tăng công việc hoàn thành.

**Minh chứng:** `BC-09-approved.png`, `BC-09-dashboard.png`.

### BC-10. Truy vết và báo cáo

**Tài khoản:** U02 (`director1`).

1. Mở **Truy vết công việc**, tìm `T01` hoặc tiêu đề T01.
2. Mở lịch sử T01 và kiểm tra toàn bộ các bước.
3. Mở **Báo cáo**, lọc theo bộ phận và khoảng thời gian.
4. Mở báo cáo SLA, hiệu suất và khối lượng.
5. Xuất CSV.

**Kết quả mong đợi:** Lịch sử đủ, đúng thứ tự; số liệu báo cáo khớp với dữ liệu; file CSV tải xuống và mở được.

**Minh chứng:** `BC-10-trace.png`, `BC-10-report.png`, `BC-10-report.csv`.

## 5. BẢN PHỤ — CHỨC NĂNG TOÀN DIỆN

### BP-01. Quản trị tài khoản và phân quyền

**Tài khoản:** U01 (`admin1`).

1. Mở **Người dùng** → **Thêm người dùng**.
2. Tạo `test_staff` với vai trò `STAFF`, bộ phận `Tổ Học liệu số`.
3. Cập nhật họ tên, email và bộ phận.
4. Khóa tài khoản, thử đăng nhập, sau đó mở khóa.
5. Vô hiệu hóa tài khoản, thử đăng nhập, sau đó kích hoạt lại.
6. Đăng nhập bằng `test_staff`, mở **Trang cá nhân**, cập nhật thông tin và avatar.
7. Thử truy cập `/users` bằng tài khoản `STAFF`.

**Kết quả mong đợi:** CRUD tài khoản đúng; tài khoản khóa/vô hiệu hóa không đăng nhập được; STAFF không truy cập được trang quản trị; lịch sử công việc không bị mất.

**Minh chứng:** `BP-01-user-list.png`, `BP-01-forbidden.png`.

### BP-02. Bộ phận và danh mục

**Tài khoản:** U01 (`admin1`).

1. Tạo bộ phận `Tổ Kiểm định số`.
2. Tạo danh mục `Kiểm định`.
3. Tạo danh mục trùng tên để kiểm tra lỗi.
4. Cập nhật danh mục; tắt danh mục; bật lại.
5. Gán `test_staff` vào bộ phận mới.
6. Thử xóa danh mục đã được dùng trong công việc.

**Kết quả mong đợi:** Dữ liệu hợp lệ được lưu; trùng tên bị từ chối; danh mục đang dùng không bị xóa làm mất lịch sử.

**Minh chứng:** `BP-02-category.png`, `BP-02-validation.png`.

### BP-03. Các loại công việc

**Tài khoản:** U03 (`pm1`).

1. Tạo T02 với loại `DOCUMENT_PROCESSING`, ưu tiên `MEDIUM`.
2. Tạo T03 với loại `MAINTENANCE`, ưu tiên `HIGH`.
3. Tạo T04 với loại `EMERGENCY`, ưu tiên `URGENT`.
4. Tạo T05 bằng chức năng **Tạo Ticket hỗ trợ**.
5. Kiểm tra trạng thái ban đầu:
   - T02: `TODO`.
   - T03: `SCHEDULED`.
   - T04: `URGENT`.
   - T05: `OPEN`.

**Kết quả mong đợi:** Mỗi loại công việc dùng đúng quy trình và màu trạng thái; dữ liệu lọc theo loại chính xác.

**Minh chứng:** `BP-03-task-types.png`.

### BP-04. Phân công, từ chối và chuyển giao

**Tài khoản:** U03 (`pm1`) tạo T09; U04 từ chối phân công.

1. Tạo T09 với người thực hiện `engineer1`, reviewer `reviewer1`.
2. U04 mở T09, chọn **Từ chối**, lý do `Không đủ năng lực với yêu cầu`.
3. Kiểm tra trạng thái phân công `DECLINED`.
4. U03 chuyển người thực hiện sang `engineer2`, lý do `Thay thế do nhân sự từ chối`.
5. U04 thử phản hồi lại T09 cũ.
6. U03 đổi người kiểm tra sang `reviewer1`.
7. Kiểm tra thông báo và lịch sử phân công.

**Kết quả mong đợi:** Người cũ không còn quyền phản hồi; người mới nhận thông báo; lịch sử lưu đầy đủ.

**Minh chứng:** `BP-04-reassignment.png`.

### BP-05. Công việc cha-con và phụ thuộc

**Tài khoản:** U03 (`pm1`).

1. Tạo T06 là công việc cha.
2. Tạo T07 và T08 với `parentTaskId` là T06.
3. Gán T07 cho U05, T08 cho U04.
4. Cập nhật T07 đạt `100%`, T08 đạt `50%`.
5. Kiểm tra tiến độ tổng hợp T06 là `75%`.
6. Thử hoàn tất T06 khi T08 chưa hoàn thành.
7. Tạo phụ thuộc T08 phụ thuộc T07.
8. Thử tạo vòng lặp T06 phụ thuộc T08.

**Kết quả mong đợi:** Tiến độ cha được tính từ công việc con; cha không `DONE` khi còn con bắt buộc; vòng lặp bị từ chối.

**Minh chứng:** `BP-05-parent-child.png`, `BP-05-cycle-error.png`.

### BP-06. Kiểm duyệt trả lại

**Tài khoản:** U04 thực hiện T02; U06 kiểm tra.

1. U04 cập nhật T02 đến `REVIEW`.
2. U06 bấm **Bắt đầu kiểm tra**.
3. U06 bấm **Trả lại**, lý do `Thiếu bảng kiểm tra dữ liệu`.
4. Kiểm tra T02 chuyển `REVISION_REQUIRED`.
5. U04 sửa kết quả, tải file bổ sung và gửi lại.
6. U06 xác nhận đạt.

**Kết quả mong đợi:** Mọi lần trả lại được lưu; nhân viên chỉ sửa được công việc được giao; quy trình tiếp tục đúng.

**Minh chứng:** `BP-06-return.png`, `BP-06-revision.png`.

### BP-07. Phê duyệt từ chối và trả lại

**Tài khoản:** U02 (`director1`) xử lý một công việc có `requiresApproval = true`.

1. Thực hiện một công việc đến `PENDING_APPROVAL`.
2. Bấm **Trả lại** với lý do `Cần bổ sung minh chứng`.
3. Kiểm tra công việc quay về bước thực hiện.
4. Gửi lại và bấm **Từ chối** với lý do `Không đạt yêu cầu`.
5. Kiểm tra trạng thái `REJECTED` hoặc trạng thái theo quy tắc hiện hành.

**Kết quả mong đợi:** Lý do bắt buộc; lịch sử ghi nhận; người thực hiện nhận thông báo; công việc không được `DONE`.

**Minh chứng:** `BP-07-director-return.png`, `BP-07-director-reject.png`.

### BP-08. Quy trình duyệt tùy chỉnh

**Tài khoản:** U01 (`admin1`) hoặc U02 (`director1`).

1. Mở **Cấu hình quy trình**.
2. Tạo workflow cho `NORMAL`, ưu tiên `HIGH`:
   - Bước 1: `Kiểm tra kỹ thuật` — REVIEWER — bắt buộc.
   - Bước 2: `Phê duyệt quản lý` — MANAGER — bắt buộc.
3. Lưu workflow và kiểm tra danh sách.
4. Tạo công việc phù hợp và mở **Workflow**.
5. Hoàn tất từng bước; thử bỏ qua bước bắt buộc.
6. Trả workflow về bước trước.

**Kết quả mong đợi:** Workflow được lưu đúng thứ tự; bước bắt buộc không được bỏ qua; lịch sử thao tác đầy đủ.

**Minh chứng:** `BP-08-workflow-config.png`, `BP-08-workflow-queue.png`.

### BP-09. Ticket hỗ trợ và đánh giá

**Tài khoản:** U04 (`engineer1`) tạo ticket; U05 xử lý.

1. Tạo T05: `Hỗ trợ truy cập LMS cho giảng viên`.
2. Chọn mức ảnh hưởng `HIGH`, phạm vi `DEPARTMENT`.
3. Đính kèm `minh-chung-input.png`.
4. U05 nhận ticket và chuyển `IN_PROGRESS`.
5. Cập nhật hướng xử lý và kết quả.
6. Chuyển ticket `RESOLVED`, sau đó `CLOSED`.
7. U04 đánh giá `5/5`, phản hồi `Xử lý nhanh, rõ ràng`.
8. Thử đánh giá lại cùng ticket.

**Kết quả mong đợi:** Ticket theo đúng vòng đời; chỉ người được phép xử lý; mỗi ticket chỉ có một đánh giá; báo cáo hỗ trợ cập nhật.

**Minh chứng:** `BP-09-ticket.png`, `BP-09-rating.png`.

### BP-10. Vấn đề và bài học kinh nghiệm

**Tài khoản:** U03 (`pm1`) hoặc U04.

1. Mở **Vấn đề & bài học**, tạo Issue gắn T01:
   - Tiêu đề: `Mất dữ liệu phân quyền khi đồng bộ`.
   - Mức ảnh hưởng: `HIGH`.
   - Người phụ trách: `engineer1`.
   - Nguyên nhân gốc: `Thiếu kiểm tra khóa ngoại`.
   - Biện pháp: `Bổ sung kiểm tra dữ liệu trước khi đồng bộ`.
   - Minh chứng: `minh-chung-input.png`.
2. Cập nhật trạng thái sang `RESOLVED`.
3. Nhập bài học: `Phải kiểm tra toàn vẹn dữ liệu trước khi đồng bộ`.
4. Nhập biện pháp phòng ngừa và phạm vi áp dụng.
5. Tìm kiếm theo tiêu đề và lọc theo trạng thái.
6. Mở thống kê vấn đề.

**Kết quả mong đợi:** Issue liên kết đúng Task; lịch sử thay đổi đầy đủ; bài học được lưu trong Issue; thống kê phản ánh dữ liệu.

**Minh chứng:** `BP-10-issue.png`, `BP-10-statistics.png`.

### BP-11. Bình luận, mention, theo dõi và thông báo

**Tài khoản:** U04 và U06.

1. U04 thêm bình luận `@reviewer1 Cần xác nhận nội dung`.
2. U06 trả lời bình luận.
3. U06 ghim bình luận.
4. U04 sửa bình luận của mình.
5. U04 thử sửa/xóa bình luận của U06.
6. U04 theo dõi T01, sau đó bỏ theo dõi.
7. Mở chuông thông báo, đánh dấu đã đọc.
8. Bấm thông báo để mở đúng công việc.

**Kết quả mong đợi:** Mention và thông báo đúng người; quyền sửa/xóa đúng; theo dõi và điều hướng hoạt động.

**Minh chứng:** `BP-11-comment.png`, `BP-11-notification.png`.

### BP-12. Danh sách, Kanban, Lịch và tìm kiếm

**Tài khoản:** U03 (`pm1`) hoặc U04.

1. Tìm T01 theo mã và tiêu đề.
2. Lọc theo bộ phận, loại, người thực hiện, trạng thái và ưu tiên.
3. Chuyển giữa **Danh sách**, **Kanban** và **Lịch**.
4. Kéo T02 từ `TODO` sang `CONFIRMED`.
5. Thử kéo T02 sang trạng thái không hợp lệ.
6. Kéo công việc chưa có hạn vào một ngày trên Lịch.
7. Mở công việc từ lịch và từ truy vết.

**Kết quả mong đợi:** Bộ lọc chính xác; Kanban chỉ cho phép chuyển trạng thái hợp lệ; Lịch hiển thị đúng hạn; quyền truy cập được kiểm tra.

**Minh chứng:** `BP-12-list.png`, `BP-12-kanban.png`, `BP-12-calendar.png`.

### BP-13. Dashboard và báo cáo

**Tài khoản:** U01, U02, U03 lần lượt đăng nhập.

1. Kiểm tra Dashboard theo từng vai trò.
2. Kiểm tra tổng công việc, hoàn thành, đang thực hiện, quá hạn.
3. Kiểm tra phân bổ theo loại và bộ phận.
4. Kiểm tra báo cáo SLA, hiệu suất, khối lượng, Ticket, thời gian và tiến độ.
5. Lọc theo thời gian, bộ phận, loại công việc và người dùng.
6. Xuất CSV cho từng loại báo cáo.
7. Kiểm tra dữ liệu xuất khớp với bộ lọc.

**Kết quả mong đợi:** Dữ liệu đúng phạm vi quyền; không trùng lặp cha-con; export CSV mở được và đúng dữ liệu.

**Minh chứng:** `BP-13-dashboard.png`, `BP-13-report-csv.png`.

### BP-14. Tệp tin và kiểm tra dữ liệu đầu vào

**Tài khoản:** U04 (`engineer1`).

1. Tải `mau-input.docx` loại `INPUT`.
2. Tải `ket-qua.pdf` loại `OUTPUT`.
3. Tải `minh-chung-input.png` loại `OTHER`.
4. Tải file `file-sai.exe`.
5. Tải file vượt dung lượng 10 MB.
6. Tải file không có quyền truy cập.
7. Xem, tải và xóa file theo quyền.

**Kết quả mong đợi:** File hợp lệ được lưu; định dạng/dung lượng không hợp lệ bị từ chối; người không có quyền không truy cập được file.

**Minh chứng:** `BP-14-valid-files.png`, `BP-14-invalid-file.png`.

### BP-15. SLA và công việc quá hạn

**Tài khoản:** U03 (`pm1`) hoặc U02.

1. Tạo T09 với hạn đã qua 2 ngày.
2. Mở Dashboard và báo cáo SLA.
3. Kiểm tra trạng thái SLA `OVERDUE`.
4. Mở danh sách công việc quá hạn.
5. Kiểm tra thông báo nhắc hạn hoặc cảnh báo theo cấu hình.
6. Gia hạn T09 và kiểm tra báo cáo sau gia hạn.

**Kết quả mong đợi:** SLA phản ánh đúng thời gian; công việc quá hạn không bị bỏ sót; gia hạn làm thay đổi trạng thái theo quy tắc.

**Minh chứng:** `BP-15-sla.png`.

### BP-16. Bảo mật và xử lý lỗi

**Tài khoản:** không đăng nhập và các vai trò khác nhau.

1. Truy cập `/api/tasks` khi chưa có token.
2. Gửi token sai hoặc hết hạn.
3. Đăng nhập sai mật khẩu 5 lần với một tài khoản test.
4. Kiểm tra khóa 15 phút.
5. Thử truy cập API của vai trò cao hơn.
6. Ngắt backend trong lúc frontend đang mở.
7. Khởi động lại backend và frontend.
8. Gửi dữ liệu bắt buộc để trống hoặc tiến độ `101`.

**Kết quả mong đợi:** API trả lỗi rõ ràng; không có dữ liệu rò rỉ; tài khoản khóa đúng cấu hình; frontend không trắng màn hình; dữ liệu sai bị từ chối.

**Minh chứng:** `BP-16-unauthorized.png`, `BP-16-validation.png`.

### BP-17. Tích hợp dữ liệu và vận hành

**Tài khoản:** U01 (`admin1`).

1. Kiểm tra quan hệ User - Department - Category - Task.
2. Kiểm tra Task - Attachment - Comment - Notification.
3. Kiểm tra Task - Ticket - Issue.
4. Vô hiệu hóa một người dùng rồi xem lịch sử công việc.
5. Chạy migration trên database kiểm thử.
6. Sao lưu database.
7. Khôi phục database từ bản sao lưu.
8. Kiểm tra dữ liệu sau phục hồi.

**Kết quả mong đợi:** Quan hệ dữ liệu nhất quán; không mất lịch sử; migration và phục hồi thành công.

**Minh chứng:** `BP-17-db-backup.png`, `BP-17-recovery.png`.

## 6. Kịch bản trình bày rút gọn cho hội đồng

1. **Đăng nhập và Dashboard** — U03.
2. **Tạo công việc T01** — U03.
3. **Chấp nhận công việc** — U04.
4. **Cập nhật tiến độ, file và bình luận** — U04.
5. **Xin gia hạn** — U04 và U03.
6. **Bàn giao, kiểm tra** — U04 và U06.
7. **Phê duyệt hoàn thành** — U02.
8. **Truy vết và báo cáo** — U02.
9. **Ticket hỗ trợ** — U04 và U05.
10. **Vấn đề và bài học** — U03.
11. **Quản trị tài khoản và phân quyền** — U01.
12. **Kiểm tra Kanban, Lịch, CSV và xử lý lỗi** — U03/U04.

## 7. Bảng tổng hợp kết quả

| Mã | Nhóm | Kết quả | Lỗi | Minh chứng |
|---|---|---|---|---|
| BC-01 | Đăng nhập/Dashboard | | | |
| BC-02 | Tạo công việc | | | |
| BC-03 | Tiếp nhận | | | |
| BC-04 | Thực hiện | | | |
| BC-05 | Tạm dừng | | | |
| BC-06 | Gia hạn | | | |
| BC-07 | Bàn giao | | | |
| BC-08 | Kiểm tra | | | |
| BC-09 | Phê duyệt | | | |
| BC-10 | Truy vết/Báo cáo | | | |
| BP-01 | Người dùng | | | |
| BP-02 | Bộ phận/Danh mục | | | |
| BP-03 | Loại công việc | | | |
| BP-04 | Phân công | | | |
| BP-05 | Cha-con | | | |
| BP-06 | Trả lại QC | | | |
| BP-07 | Phê duyệt | | | |
| BP-08 | Workflow | | | |
| BP-09 | Ticket | | | |
| BP-10 | Issue/Bài học | | | |
| BP-11 | Bình luận/Thông báo | | | |
| BP-12 | Danh sách/Kanban/Lịch | | | |
| BP-13 | Dashboard/Báo cáo | | | |
| BP-14 | Attachment | | | |
| BP-15 | SLA | | | |
| BP-16 | Bảo mật/Lỗi | | | |
| BP-17 | Tích hợp/Vận hành | | | |

## 8. Các chức năng không áp dụng hoặc cần ghi nhận riêng

- **Xuất Excel:** chưa có endpoint hoặc nút thao tác trong giao diện hiện tại; dùng CSV để kiểm tra xuất dữ liệu.
- **In báo cáo:** chưa có chức năng in riêng; có thể dùng chức năng in của trình duyệt nếu cần minh chứng.
- **Bài học độc lập:** chưa có màn hình riêng; bài học được lưu trong Issue qua các trường `lesson`, `preventionMeasure`, `processImprovement`, `applicableScope`.
- **Xóa vĩnh viễn:** chỉ DIRECTOR được phép; chỉ thực hiện trên database kiểm thử và sau khi đã chụp minh chứng.
- **Lịch sử tài khoản khóa:** cần kiểm tra theo dữ liệu thực tế của database seed.

## 9. Quy tắc ghi minh chứng

- Tên file: `[Mã]-[tên-chức-năng]-[ngày].png`.
- Với mỗi lỗi, lưu: bước tái hiện, dữ liệu đầu vào, ảnh màn hình, response/API và mức độ ảnh hưởng.
- Không chụp mật khẩu hoặc token trong ảnh.
- Không dùng dữ liệu thật của giảng viên, sinh viên hoặc đơn vị.

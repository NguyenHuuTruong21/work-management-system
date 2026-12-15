-- ========================================================
-- ĐIỀU CHỈNH 1: THÊM TASK TYPE VÀO BẢNG TASKS
-- ========================================================

-- 1. Thêm cột task_type với giá trị mặc định là 'NORMAL' và ràng buộc CHECK
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS task_type VARCHAR(20) NOT NULL DEFAULT 'NORMAL' 
    CHECK (task_type IN ('NORMAL', 'PROJECT', 'SUPPORT', 'MAINTENANCE', 'EMERGENCY'));

-- 2. Tạo index để tối ưu hóa truy vấn lọc và thống kê theo task_type
CREATE INDEX IF NOT EXISTS idx_tasks_type ON tasks(task_type);

-- 3. Cập nhật các bản ghi cũ chưa có task_type (nếu có)
UPDATE tasks SET task_type = 'NORMAL' WHERE task_type IS NULL;

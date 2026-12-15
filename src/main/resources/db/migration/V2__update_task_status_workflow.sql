-- ========================================================
-- ĐIỀU CHỈNH 2: CẬP NHẬT TRẠNG THÁI VÀ WORKFLOW CHO BẢNG TASKS
-- ========================================================

-- 1. Tăng độ dài cột status lên 30 ký tự để chứa các trạng thái dài như PENDING_APPROVAL, IN_PROGRESS
ALTER TABLE tasks ALTER COLUMN status TYPE VARCHAR(30);

-- 2. Xóa CHECK constraint cũ nếu tồn tại
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.constraint_column_usage 
        WHERE table_name = 'tasks' AND column_name = 'status'
    ) THEN
        BEGIN
            ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
        EXCEPTION
            WHEN OTHERS THEN NULL;
        END;
    END IF;
END $$;

-- 3. Tạo CHECK constraint mới đầy đủ các trạng thái của 5 workflow
ALTER TABLE tasks ADD CONSTRAINT tasks_status_check 
    CHECK (status IN (
        'TODO', 'CONFIRMED', 'DOING', 'REVIEW', 'DONE', 'CANCELLED',
        'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED',
        'SCHEDULED', 'POSTPONED', 'URGENT', 'ESCALATED',
        'PENDING_APPROVAL', 'APPROVED'
    ));

-- 4. Tạo index tối ưu hóa tìm kiếm theo status
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

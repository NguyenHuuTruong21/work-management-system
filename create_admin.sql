-- Connect to work_management_db before running this seed script.
-- Create the database separately if it does not exist:
-- CREATE DATABASE work_management_db;

BEGIN;
SET client_encoding = 'UTF8';

-- Keep core entities aligned with their JPA mappings.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(255),
    ADD COLUMN IF NOT EXISTS lock_time TIMESTAMP,
    ADD COLUMN IF NOT EXISTS last_login TIMESTAMP,
    ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE users SET deleted = FALSE WHERE deleted IS NULL;
ALTER TABLE users ALTER COLUMN deleted SET DEFAULT FALSE;
ALTER TABLE users ALTER COLUMN deleted SET NOT NULL;

ALTER TABLE categories
    ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE comments
    ADD COLUMN IF NOT EXISTS parent_comment_id BIGINT REFERENCES comments(id),
    ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS edited BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS comment_mentions (
    comment_id BIGINT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    PRIMARY KEY (comment_id, user_id)
);

-- Remove legacy project columns/tables if migrating from an older schema.
ALTER TABLE tasks DROP COLUMN IF EXISTS project_id CASCADE;
DROP TABLE IF EXISTS project_history, project_plan_items, project_members, projects CASCADE;

-- Apply the current task workflow, department scope, SLA, approval, and ticket-rating schema.
ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS department VARCHAR(100),
    ADD COLUMN IF NOT EXISTS supervisor_id BIGINT REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS task_type VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
    ADD COLUMN IF NOT EXISTS sla_hours INTEGER,
    ADD COLUMN IF NOT EXISTS sla_deadline TIMESTAMP,
    ADD COLUMN IF NOT EXISTS sla_status VARCHAR(20),
    ADD COLUMN IF NOT EXISTS escalated BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS approved_by BIGINT REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS approval_note TEXT,
    ADD COLUMN IF NOT EXISTS parent_task_id BIGINT REFERENCES tasks(id),
    ADD COLUMN IF NOT EXISTS status_before_hold VARCHAR(20),
    ADD COLUMN IF NOT EXISTS reviewed_by BIGINT REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS assigned_reviewer_id BIGINT REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS assignment_response_status VARCHAR(20),
    ADD COLUMN IF NOT EXISTS assignment_response_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS assignment_decline_reason TEXT,
    ADD COLUMN IF NOT EXISTS assignment_decline_category VARCHAR(40),
    ADD COLUMN IF NOT EXISTS reviewer_assignment_response_status VARCHAR(20),
    ADD COLUMN IF NOT EXISTS reviewer_assignment_response_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS reviewer_assignment_decline_reason TEXT,
    ADD COLUMN IF NOT EXISTS reviewer_assignment_decline_category VARCHAR(40),
    ADD COLUMN IF NOT EXISTS actual_started_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS actual_ended_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS actual_hours NUMERIC(7, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS deliverable TEXT,
    ADD COLUMN IF NOT EXISTS delay_reason TEXT,
    ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS review_note TEXT;

ALTER TABLE tasks
    ALTER COLUMN actual_hours TYPE NUMERIC(7, 2) USING actual_hours::NUMERIC(7, 2);

UPDATE tasks SET actual_hours = 0 WHERE actual_hours IS NULL;
ALTER TABLE tasks ALTER COLUMN actual_hours SET DEFAULT 0;
ALTER TABLE tasks ALTER COLUMN actual_hours SET NOT NULL;
ALTER TABLE tasks ALTER COLUMN estimated_hours DROP NOT NULL;
ALTER TABLE tasks ALTER COLUMN actual_started_at DROP NOT NULL;
ALTER TABLE tasks ALTER COLUMN actual_ended_at DROP NOT NULL;

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_priority_check;
UPDATE tasks SET priority = 'URGENT' WHERE priority = 'CRITICAL';
ALTER TABLE tasks ADD CONSTRAINT tasks_priority_check
    CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT'));

UPDATE tasks SET task_type = 'NORMAL' WHERE task_type IS NULL OR task_type = 'PROJECT';
ALTER TABLE tasks ALTER COLUMN task_type SET DEFAULT 'NORMAL';
ALTER TABLE tasks ALTER COLUMN task_type SET NOT NULL;

UPDATE tasks SET escalated = FALSE WHERE escalated IS NULL;
ALTER TABLE tasks ALTER COLUMN escalated SET DEFAULT FALSE;
ALTER TABLE tasks ALTER COLUMN escalated SET NOT NULL;

UPDATE tasks SET requires_approval = FALSE WHERE requires_approval IS NULL;
ALTER TABLE tasks ALTER COLUMN requires_approval SET DEFAULT FALSE;
ALTER TABLE tasks ALTER COLUMN requires_approval SET NOT NULL;

UPDATE tasks SET archived = FALSE WHERE archived IS NULL;
ALTER TABLE tasks ALTER COLUMN archived SET DEFAULT FALSE;
ALTER TABLE tasks ALTER COLUMN archived SET NOT NULL;

ALTER TABLE tasks ALTER COLUMN status TYPE VARCHAR(30) USING status::VARCHAR(30);
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_status_check
    CHECK (status IN (
        'TODO', 'CONFIRMED', 'DOING', 'REVIEW', 'PENDING_REVIEW', 'IN_REVIEW',
        'REVISION_REQUIRED', 'DONE', 'CANCELLED', 'OPEN', 'IN_PROGRESS',
        'RESOLVED', 'CLOSED', 'REJECTED', 'SCHEDULED', 'POSTPONED',
        'URGENT', 'ESCALATED', 'PENDING_APPROVAL', 'APPROVED', 'RETURNED',
        'ON_HOLD'
    ));

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_task_type_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_task_type_check
    CHECK (task_type IN ('NORMAL', 'SUPPORT', 'MAINTENANCE', 'EMERGENCY'));

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_sla_status_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_sla_status_check
    CHECK (sla_status IS NULL OR sla_status IN ('ON_TIME', 'WARNING', 'OVERDUE'));

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_assignment_response_status_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_assignment_response_status_check
    CHECK (assignment_response_status IS NULL OR assignment_response_status IN ('PENDING', 'ACCEPTED', 'DECLINED'));

CREATE INDEX IF NOT EXISTS idx_tasks_type ON tasks(task_type);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_sla ON tasks(sla_status);
CREATE INDEX IF NOT EXISTS idx_tasks_sla_deadline ON tasks(sla_deadline);

CREATE TABLE IF NOT EXISTS task_dependencies (
    task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    depends_on_task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, depends_on_task_id),
    CHECK (task_id <> depends_on_task_id)
);

CREATE TABLE IF NOT EXISTS task_collaborators (
    task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, user_id)
);

CREATE TABLE IF NOT EXISTS task_watchers (
    task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, user_id)
);

CREATE TABLE IF NOT EXISTS ticket_ratings (
    id BIGSERIAL PRIMARY KEY,
    task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    feedback TEXT,
    rated_by BIGINT NOT NULL REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ratings_task ON ticket_ratings(task_id);

-- WARNING: This clears all existing application data and restarts generated IDs.
-- Run only against a disposable development database after backing up any data.
TRUNCATE TABLE ticket_ratings, notifications, comments, attachments, tasks, categories, users
    RESTART IDENTITY CASCADE;

-- ============================================================
-- USERS (100 bản ghi) - Cơ cấu Trung tâm Số và Học liệu
-- IDs: 1=ADMIN, 2..4=DIRECTOR, 5..19=MANAGER, 20..69=STAFF, 70..84=REVIEWER, 85..100=Locked/Inactive/Extra STAFF
-- ============================================================
INSERT INTO users (username, password, full_name, email, phone, role, department, is_active, account_locked, failed_attempts, created_at, updated_at) VALUES
-- Admin (1)
('admin1', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Văn Quản Trị', 'admin1@qnu.edu.vn', '0901000001', 'ADMIN', 'Ban Giám đốc', true, false, 0, NOW(), NOW()),

-- Directors / Ban Giám đốc Trung tâm (2..4)
('director1', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Ngô Thị Hoa', 'hoa.ngo@qnu.edu.vn', '0902000001', 'DIRECTOR', 'Ban Giám đốc', true, false, 0, NOW(), NOW()),
('director2', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phan Văn Đức', 'duc.phan@qnu.edu.vn', '0902000002', 'DIRECTOR', 'Ban Giám đốc', true, false, 0, NOW(), NOW()),
('director3', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Đặng Thị Lan', 'lan.dang@qnu.edu.vn', '0902000003', 'DIRECTOR', 'Ban Giám đốc', true, false, 0, NOW(), NOW()),

-- Managers / Trưởng bộ phận (5..19)
('pm1', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Văn An', 'an.nguyen@qnu.edu.vn', '0903000001', 'MANAGER', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('pm2', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Thị Bình', 'binh.tran@qnu.edu.vn', '0903000002', 'MANAGER', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('pm3', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Minh Khoa', 'khoa.le@qnu.edu.vn', '0903000003', 'MANAGER', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('pm4', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Đặng Minh Tuấn', 'tuan.dang@qnu.edu.vn', '0903000004', 'MANAGER', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('pm5', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Vũ Hoàng Nam', 'nam.vu@qnu.edu.vn', '0903000005', 'MANAGER', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('pm6', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Bùi Thị Hương', 'huong.bui@qnu.edu.vn', '0903000006', 'MANAGER', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('pm7', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Đinh Văn Trung', 'trung.dinh@qnu.edu.vn', '0903000007', 'MANAGER', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('pm8', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hồ Thị Yến', 'yen.ho@qnu.edu.vn', '0903000008', 'MANAGER', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('pm9', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Bảo Long', 'long.nguyen@qnu.edu.vn', '0903000009', 'MANAGER', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('pm10', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trịnh Văn Sơn', 'son.trinh@qnu.edu.vn', '0903000010', 'MANAGER', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('pm11', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lý Thị Ngọc', 'ngoc.ly@qnu.edu.vn', '0903000011', 'MANAGER', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('pm12', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Dương Văn Hải', 'hai.duong@qnu.edu.vn', '0903000012', 'MANAGER', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('pm13', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Thị Thu', 'thu.nguyen@qnu.edu.vn', '0903000013', 'MANAGER', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('pm14', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Võ Minh Quân', 'quan.vo@qnu.edu.vn', '0903000014', 'MANAGER', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('pm15', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Bùi Văn Dũng', 'dung.bui@qnu.edu.vn', '0903000015', 'MANAGER', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),

-- Staff / Chuyên viên & Kỹ thuật viên (20..69)
('engineer1', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Văn Cường', 'cuong.le@qnu.edu.vn', '0904000001', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer2', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Thị Dung', 'dung.pham@qnu.edu.vn', '0904000002', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer3', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hoàng Văn Em', 'em.hoang@qnu.edu.vn', '0904000003', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer4', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Thị Thu Hà', 'ha.nguyen@qnu.edu.vn', '0904000004', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer5', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Đỗ Thị Mai', 'mai.do@qnu.edu.vn', '0904000005', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer6', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lý Thị Ngọc Lan', 'ngoc.ly2@qnu.edu.vn', '0904000006', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer7', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trương Văn Sơn', 'son.truong@qnu.edu.vn', '0904000007', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer8', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Võ Minh Quân', 'quan.vo2@qnu.edu.vn', '0904000008', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer9', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Dương Thị Linh', 'linh.duong@qnu.edu.vn', '0904000009', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer10', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Đức Anh', 'anh.nguyen@qnu.edu.vn', '0904000010', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer11', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Thị Hồng', 'hong.le@qnu.edu.vn', '0904000011', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer12', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Văn Hùng', 'hung.tran@qnu.edu.vn', '0904000012', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer13', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phan Văn Kiên', 'kien.phan@qnu.edu.vn', '0904000013', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer14', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Ngọc Anh', 'anh.tran@qnu.edu.vn', '0904000014', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer15', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Thanh Tùng', 'tung.le@qnu.edu.vn', '0904000015', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer16', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Thị Mai', 'mai.nguyen@qnu.edu.vn', '0904000016', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer17', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Vũ Đức Thắng', 'thang.vu@qnu.edu.vn', '0904000017', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer18', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Đỗ Thị Hằng', 'hang.do@qnu.edu.vn', '0904000018', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer19', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Bùi Văn Dũng', 'dung.bui2@qnu.edu.vn', '0904000019', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer20', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Ngô Thị Thu', 'thu.ngo@qnu.edu.vn', '0904000020', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer21', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Đinh Thị Lan', 'lan.dinh@qnu.edu.vn', '0904000021', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer22', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hồ Văn Nam', 'nam.ho@qnu.edu.vn', '0904000022', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer23', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Văn Khánh', 'khanh.nguyen@qnu.edu.vn', '0904000023', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer24', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Thị Yến', 'yen.tran@qnu.edu.vn', '0904000024', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer25', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Văn Phú', 'phu.le@qnu.edu.vn', '0904000025', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer26', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Thị Thu', 'thu.pham@qnu.edu.vn', '0904000026', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer27', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hoàng Văn Lâm', 'lam.hoang@qnu.edu.vn', '0904000027', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer28', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Vũ Thị Hà', 'ha.vu@qnu.edu.vn', '0904000028', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer29', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Đức Duy', 'duy.nguyen@qnu.edu.vn', '0904000029', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer30', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Thị Ngọc', 'ngoc.tran@qnu.edu.vn', '0904000030', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer31', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Văn Tài', 'tai.le@qnu.edu.vn', '0904000031', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer32', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Văn Lộc', 'loc.pham@qnu.edu.vn', '0904000032', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer33', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hoàng Thị Nga', 'nga.hoang@qnu.edu.vn', '0904000033', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer34', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Vũ Văn Kiệt', 'kiet.vu@qnu.edu.vn', '0904000034', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer35', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Thị Bích', 'bich.nguyen@qnu.edu.vn', '0904000035', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer36', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Văn Phong', 'phong.tran@qnu.edu.vn', '0904000036', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer37', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Thị Cẩm', 'cam.le@qnu.edu.vn', '0904000037', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer38', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Văn Trường', 'truong.pham@qnu.edu.vn', '0904000038', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer39', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hoàng Văn Vinh', 'vinh.hoang@qnu.edu.vn', '0904000039', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer40', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Thị Kim', 'kim.nguyen@qnu.edu.vn', '0904000040', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer41', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Đức Mạnh', 'manh.tran@qnu.edu.vn', '0904000041', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer42', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Văn Hòa', 'hoa.le@qnu.edu.vn', '0904000042', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer43', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Thị Hạnh', 'hanh.pham@qnu.edu.vn', '0904000043', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer44', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hoàng Văn Quý', 'quy.hoang@qnu.edu.vn', '0904000044', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer45', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Vũ Thị Ngà', 'nga.vu@qnu.edu.vn', '0904000045', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer46', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Văn Sáng', 'sang.nguyen@qnu.edu.vn', '0904000046', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer47', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Thị Xuân', 'xuan.tran@qnu.edu.vn', '0904000047', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer48', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Văn Hưng', 'hung.le@qnu.edu.vn', '0904000048', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer49', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Văn Công', 'cong.pham@qnu.edu.vn', '0904000049', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('engineer50', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hoàng Thị Tuyết', 'tuyet.hoang@qnu.edu.vn', '0904000050', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),

-- Reviewers / Kiểm tra viên chất lượng & thể thức (70..84)
('reviewer1', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Thị Minh Tâm', 'qa1@qnu.edu.vn', '0905000001', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer2', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Văn Hoàng', 'qa2@qnu.edu.vn', '0905000002', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer3', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Văn Hùng', 'qa3@qnu.edu.vn', '0905000003', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer4', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Bùi Văn Long', 'qa4@qnu.edu.vn', '0905000004', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer5', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trịnh Thị Nga', 'qa5@qnu.edu.vn', '0905000005', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer6', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lương Văn Phúc', 'qa6@qnu.edu.vn', '0905000006', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer7', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Thị Thảo', 'qa7@qnu.edu.vn', '0905000007', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer8', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Văn Kiên', 'qa8@qnu.edu.vn', '0905000008', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer9', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Thị Thanh', 'qa9@qnu.edu.vn', '0905000009', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer10', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Văn Hiếu', 'qa10@qnu.edu.vn', '0905000010', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer11', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hoàng Thị Châu', 'qa11@qnu.edu.vn', '0905000011', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer12', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Vũ Văn Minh', 'qa12@qnu.edu.vn', '0905000012', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer13', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Văn Thành', 'qa13@qnu.edu.vn', '0905000013', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer14', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Thị Diệp', 'qa14@qnu.edu.vn', '0905000014', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),
('reviewer15', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Văn Trọng', 'qa15@qnu.edu.vn', '0905000015', 'REVIEWER', 'Tổ Kiểm định chất lượng', true, false, 0, NOW(), NOW()),

-- Locked / Inactive / Extra Staff (85..100)
('locked1', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Vũ Văn Khóa', 'khoa1@qnu.edu.vn', '0906000001', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, true, 5, NOW(), NOW()),
('locked2', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Đinh Thị Khóa', 'khoa2@qnu.edu.vn', '0906000002', 'STAFF', 'Tổ Học liệu số', true, true, 5, NOW(), NOW()),
('locked3', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Văn Khóa', 'khoa3@qnu.edu.vn', '0906000003', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, true, 5, NOW(), NOW()),
('locked4', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Thị Khóa', 'khoa4@qnu.edu.vn', '0906000004', 'STAFF', 'Tổ Hành chính - Văn thư', true, true, 5, NOW(), NOW()),
('locked5', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Văn Khóa', 'khoa5@qnu.edu.vn', '0906000005', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, true, 5, NOW(), NOW()),
('inactive1', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Văn Nghỉ', 'nghi1@qnu.edu.vn', '0906000006', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', false, false, 0, NOW(), NOW()),
('inactive2', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Thị Nghỉ', 'nghi2@qnu.edu.vn', '0906000007', 'STAFF', 'Tổ Hành chính - Văn thư', false, false, 0, NOW(), NOW()),
('inactive3', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Văn Nghỉ', 'nghi3@qnu.edu.vn', '0906000008', 'STAFF', 'Tổ Học liệu số', false, false, 0, NOW(), NOW()),
('inactive4', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Thị Nghỉ', 'nghi4@qnu.edu.vn', '0906000009', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', false, false, 0, NOW(), NOW()),
('inactive5', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Hoàng Văn Nghỉ', 'nghi5@qnu.edu.vn', '0906000010', 'STAFF', 'Tổ Hành chính - Văn thư', false, false, 0, NOW(), NOW()),
('user1', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Hữu Phước', 'phuoc.nguyen@qnu.edu.vn', '0906000011', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW()),
('user2', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Thanh Vân', 'van.tran@qnu.edu.vn', '0906000012', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer51', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Nguyễn Văn Phúc', 'phuc.nguyen@qnu.edu.vn', '0904000051', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer52', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Trần Thị Hạnh', 'hanh.tran@qnu.edu.vn', '0904000052', 'STAFF', 'Tổ Kỹ thuật - Hệ thống số', true, false, 0, NOW(), NOW()),
('engineer53', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Lê Minh Tâm', 'tam.le@qnu.edu.vn', '0904000053', 'STAFF', 'Tổ Học liệu số', true, false, 0, NOW(), NOW()),
('engineer54', '$2a$10$0zLh98vDdNgDtsTsC8Q2a.zKqrQWE9EF0P5Ru/dJ3fmDTJaz/9QE.', 'Phạm Quốc Bảo', 'bao.pham@qnu.edu.vn', '0904000054', 'STAFF', 'Tổ Hành chính - Văn thư', true, false, 0, NOW(), NOW());

-- Demo password for all seeded accounts: Qnu@123456.

-- ============================================================
-- CATEGORIES (20 bản ghi) - Nghiệp vụ Trung tâm Số và Học liệu
-- ============================================================
INSERT INTO categories (name, description, color, created_at) VALUES
('IT Support', 'Hỗ trợ kỹ thuật thiết bị, phần mềm, mạng nội bộ tại Trung tâm', '#2563eb', NOW()),
('Số hóa tài liệu', 'Scan, OCR, hiệu đính và chuyển đổi tài liệu giấy sang dạng số', '#7c3aed', NOW()),
('Báo cáo', 'Tổng hợp số liệu, lập báo cáo định kỳ và thống kê hoạt động trung tâm', '#10b981', NOW()),
('Công văn - Văn bản', 'Tiếp nhận, xử lý, soạn thảo và trình ký công văn, văn bản hành chính', '#f59e0b', NOW()),
('Hỗ trợ Giảng viên - SV', 'Hướng dẫn, hỗ trợ giảng viên và sinh viên khai thác LMS, thư viện số', '#06b6d4', NOW()),
('Đào tạo', 'Tổ chức tập huấn, bồi dưỡng kỹ năng khai thác học liệu số và công nghệ', '#ec4899', NOW()),
('Bảo trì', 'Bảo trì, bảo dưỡng định kỳ máy chủ, máy scan và trang thiết bị số', '#8b5cf6', NOW()),
('Học liệu số', 'Biên tập, đóng gói bài giảng điện tử, giáo trình và học liệu E-learning', '#f97316', NOW()),
('Sự kiện', 'Phối hợp tổ chức hội thảo, chuyên đề chuyển đổi số và học liệu mở', '#84cc16', NOW()),
('Khác', 'Các công việc phát sinh khác tại Trung tâm Số và Học liệu', '#64748b', NOW()),
('An ninh mạng', 'Giám sát an toàn thông tin, gia hạn SSL và bảo mật hệ thống số', '#dc2626', NOW()),
('Tích hợp hệ thống', 'Kết nối, đồng bộ dữ liệu giữa thư viện số, LMS và cổng thông tin trường', '#0891b2', NOW()),
('Tờ trình - Giấy tờ', 'Soạn thảo tờ trình, biên bản bàn giao, giấy đề nghị và hồ sơ hành chính', '#16a34a', NOW()),
('Phân tích dữ liệu', 'Thống kê lượt truy cập, mức độ khai thác học liệu và hiệu quả phục vụ', '#a855f7', NOW()),
('Vận hành LMS', 'Quản trị khóa học, phân quyền giảng viên và vận hành hệ thống LMS', '#eab308', NOW()),
('Kiểm định chất lượng', 'Kiểm tra thể thức văn bản, chuẩn SCORM/metadata và chất lượng học liệu số', '#0ea5e9', NOW()),
('Thư viện số', 'Biên mục, phân loại, cập nhật tài nguyên lên kho thư viện số', '#14b8a6', NOW()),
('Biên mục chuẩn hóa', 'Chuẩn hóa metadata Dublin Core, từ khóa tra cứu tài liệu số', '#f472b6', NOW()),
('Quản lý dữ liệu', 'Sao lưu, phục hồi và quản trị dữ liệu kho lưu trữ học liệu', '#fb923c', NOW()),
('Tài liệu', 'Biên soạn quy trình nghiệp vụ, văn bản hướng dẫn sử dụng hệ thống', '#94a3b8', NOW());

-- ============================================================
-- TASKS (109 bản ghi) - Quản lý công việc tại Trung tâm Số và Học liệu
-- ============================================================
INSERT INTO tasks (
    code, title, description, assignee_id, creator_id, supervisor_id, department, category_id,
    status, priority, start_date, due_date, completed_at, estimated_hours, actual_hours, progress, created_at, updated_at
) VALUES
('TASK-001', 'Sao lưu dữ liệu kho học liệu định kỳ', 'Sao lưu toàn bộ cơ sở dữ liệu thư viện số và file học liệu gốc', 20, 5, 5, 'Tổ Kỹ thuật - Hệ thống số', 19, 'DONE', 'HIGH', '2026-09-01 08:00', '2026-09-01 12:00', '2026-09-01 11:30', 4, 3.5, 100, NOW(), NOW()),
('TASK-002', 'Hiệu chuẩn máy scan và phần mềm OCR', 'Cài đặt cấu hình máy scan tốc độ cao và phần mềm nhận dạng chữ OCR', 21, 5, 5, 'Tổ Kỹ thuật - Hệ thống số', 2, 'DONE', 'HIGH', '2026-09-02 08:00', '2026-09-03 17:00', '2026-09-03 15:00', 16, 14, 100, NOW(), NOW()),
('TASK-003', 'Số hóa 1.000 trang giáo trình Khoa CNTT', 'Scan đợt 1 bộ giáo trình giấy phục vụ đưa lên kho học liệu số', 24, 7, 7, 'Tổ Học liệu số', 2, 'DONE', 'MEDIUM', '2026-09-04 08:00', '2026-09-10 17:00', '2026-09-10 16:00', 40, 38, 100, NOW(), NOW()),
('TASK-004', 'Xử lý OCR và hiệu đính văn bản số hóa', 'Chuyển đổi file scan sang PDF có lớp văn bản tìm kiếm được', 25, 7, 7, 'Tổ Học liệu số', 2, 'DOING', 'HIGH', '2026-09-11 08:00', '2026-09-20 17:00', NULL, 60, 45, 75, NOW(), NOW()),
('TASK-005', 'Tối ưu bộ máy tìm kiếm toàn văn thư viện số', 'Cấu hình chỉ mục tiếng Việt cho kho văn bản và học liệu', 22, 5, 5, 'Tổ Kỹ thuật - Hệ thống số', 17, 'DOING', 'URGENT', '2026-09-15 08:00', '2026-09-25 17:00', NULL, 40, 20, 50, NOW(), NOW()),
('TASK-006', 'Tổng hợp nhu cầu học liệu số từ các Khoa', 'Tiếp nhận công văn đề nghị bổ sung học liệu của giảng viên và sinh viên', 27, 9, 9, 'Tổ Hành chính - Văn thư', 4, 'DONE', 'HIGH', '2026-09-15 08:00', '2026-09-18 17:00', '2026-09-18 16:00', 24, 22, 100, NOW(), NOW()),
('TASK-007', 'Sao lưu dữ liệu hệ thống LMS trước học kỳ mới', 'Backup cơ sở dữ liệu khóa học và tệp bài giảng trên LMS', 23, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 15, 'DONE', 'URGENT', '2026-09-19 08:00', '2026-09-19 12:00', '2026-09-19 11:00', 4, 3, 100, NOW(), NOW()),
('TASK-008', 'Xử lý công văn số 142/CV-ĐT về đồng bộ học liệu', 'Soạn công văn phản hồi và kế hoạch phối hợp với Phòng Đào tạo', 28, 9, 9, 'Tổ Hành chính - Văn thư', 4, 'DONE', 'HIGH', '2026-09-20 08:00', '2026-09-25 17:00', '2026-09-25 16:30', 40, 38, 100, NOW(), NOW()),
('TASK-009', 'Biên tập gói học liệu E-learning môn Tin học đại cương', 'Đóng gói bài giảng video, slide và câu hỏi trắc nghiệm chuẩn SCORM', 26, 7, 7, 'Tổ Học liệu số', 8, 'DOING', 'URGENT', '2026-09-26 08:00', '2026-10-05 17:00', NULL, 60, 45, 75, NOW(), NOW()),
('TASK-010', 'Cập nhật giao diện tra cứu cổng học liệu số', 'Điều chỉnh danh mục tìm kiếm học liệu theo học phần và khoa', 29, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 17, 'DOING', 'HIGH', '2026-10-01 08:00', '2026-10-10 17:00', NULL, 50, 30, 60, NOW(), NOW()),
('TASK-011', 'Chuẩn hóa biểu mẫu tờ trình đề xuất số hóa tài liệu', 'Thiết kế bộ mẫu giấy đề nghị và tờ trình thống nhất toàn Trung tâm', 36, 9, 9, 'Tổ Hành chính - Văn thư', 13, 'DOING', 'HIGH', '2026-10-01 08:00', '2026-10-20 17:00', NULL, 40, 20, 40, NOW(), NOW()),
('TASK-012', 'Thiết lập kho lưu trữ văn bản nội bộ Trung tâm', 'Phân quyền thư mục lưu công văn đến, công văn đi và quyết định', 30, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 4, 'DONE', 'HIGH', '2026-10-01 08:00', '2026-10-05 17:00', '2026-10-05 15:00', 24, 22, 100, NOW(), NOW()),
('TASK-013', 'Rà soát danh mục hồ sơ hành chính quý IV', 'Đối chiếu số hiệu văn bản và hạn xử lý các giấy tờ tồn đọng', 37, 10, 10, 'Tổ Hành chính - Văn thư', 13, 'TODO', 'HIGH', '2026-10-21 08:00', '2026-11-05 17:00', NULL, 30, 0, 0, NOW(), NOW()),
('TASK-014', 'Lập hồ sơ bàn giao tài khoản LMS cho tân sinh viên', 'Tổng hợp danh sách sinh viên khóa mới từ Phòng Công tác sinh viên', 50, 10, 10, 'Tổ Hành chính - Văn thư', 15, 'DONE', 'HIGH', '2026-06-01 08:00', '2026-06-05 17:00', '2026-06-05 16:00', 40, 38, 100, NOW(), NOW()),
('TASK-015', 'Cấp phát hàng loạt tài khoản thư viện số', 'Nhập dữ liệu tài khoản và gửi thông báo kích hoạt đến từng lớp', 32, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 17, 'DONE', 'HIGH', '2026-06-06 08:00', '2026-06-15 17:00', '2026-06-15 15:00', 40, 36, 100, NOW(), NOW()),
('TASK-016', 'Hoàn thiện biên bản nghiệm thu đợt nhập giáo trình', 'Lập biên bản kiểm đếm số lượng tài liệu đã bàn giao cho kho số', 51, 10, 10, 'Tổ Hành chính - Văn thư', 13, 'DONE', 'URGENT', '2026-06-16 08:00', '2026-06-25 17:00', '2026-06-25 16:00', 30, 28, 100, NOW(), NOW()),
('TASK-017', 'Kiểm tra chất lượng hiển thị tài liệu trên thư viện số', 'Kiểm thử tốc độ tải file PDF và khả năng xem trực tuyến tài liệu', 33, 11, 11, 'Tổ Kỹ thuật - Hệ thống số', 16, 'DONE', 'HIGH', '2026-06-26 08:00', '2026-07-10 17:00', '2026-07-10 15:00', 50, 46, 100, NOW(), NOW()),
('TASK-018', 'Tập huấn giảng viên sử dụng hệ thống học liệu số', 'Hướng dẫn giảng viên đăng tải bài giảng và giao bài trên LMS', 34, 8, 8, 'Tổ Học liệu số', 6, 'DONE', 'URGENT', '2026-07-11 08:00', '2026-07-15 17:00', '2026-07-15 16:00', 32, 30, 100, NOW(), NOW()),
('TASK-019', 'Chuẩn hóa metadata cho 500 luận văn thạc sĩ', 'Gắn thẻ tác giả, ngành học, năm bảo vệ theo chuẩn Dublin Core', 35, 8, 8, 'Tổ Học liệu số', 18, 'DONE', 'HIGH', '2026-08-01 08:00', '2026-08-10 17:00', '2026-08-10 16:00', 60, 55, 100, NOW(), NOW()),
('TASK-020', 'Kiểm tra công văn đề nghị cấp bản quyền tài liệu số', 'Rà soát hồ sơ bản quyền trước khi công khai giáo trình lên cổng số', 42, 8, 8, 'Tổ Học liệu số', 4, 'REVIEW', 'HIGH', '2026-08-11 08:00', '2026-08-25 17:00', NULL, 40, 36, 95, NOW(), NOW()),
('TASK-021', 'Đóng dấu xác nhận số hóa và lưu hồ sơ gốc', 'Hoàn tất thủ tục bàn giao trả lại bản in gốc cho Thư viện trung tâm', 56, 13, 13, 'Tổ Hành chính - Văn thư', 13, 'TODO', 'HIGH', '2026-08-26 08:00', '2026-08-30 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-022', 'Cấu hình kho lưu trữ đối tượng cho file học liệu dung lượng lớn', 'Thiết lập phân vùng lưu trữ video bài giảng và tệp đa phương tiện', 39, 11, 11, 'Tổ Kỹ thuật - Hệ thống số', 19, 'DONE', 'MEDIUM', '2026-08-15 08:00', '2026-08-20 17:00', '2026-08-20 15:00', 30, 28, 100, NOW(), NOW()),
('TASK-023', 'Nhập 2.000 đầu sách điện tử mới vào thư viện số', 'Kiểm tra định dạng EPUB/PDF và cập nhật lên hệ thống tra cứu', 43, 8, 8, 'Tổ Học liệu số', 17, 'TODO', 'MEDIUM', '2026-09-01 08:00', '2026-09-10 17:00', NULL, 60, 0, 0, NOW(), NOW()),
('TASK-024', 'Tiếp nhận giấy đề nghị số hóa kỷ yếu hội thảo khoa học', 'Xác minh danh mục tài liệu từ Phòng Khoa học Công nghệ', 57, 13, 13, 'Tổ Hành chính - Văn thư', 13, 'DONE', 'HIGH', '2026-09-20 08:00', '2026-09-25 17:00', '2026-09-25 16:00', 20, 18, 100, NOW(), NOW()),
('TASK-025', 'Biên tập bộ kỷ yếu hội thảo NCKH sang định dạng số', 'Cắt ghép mục lục tự động và gắn liên kết từng bài báo', 48, 12, 12, 'Tổ Học liệu số', 2, 'DOING', 'HIGH', '2026-09-26 08:00', '2026-10-05 17:00', NULL, 50, 25, 50, NOW(), NOW()),
('TASK-026', 'Xuất bản bộ kỷ yếu số lên cổng thông tin NCKH', 'Đăng tải tệp đã kiểm duyệt và gắn phân quyền xem trực tuyến', 49, 12, 12, 'Tổ Học liệu số', 17, 'TODO', 'MEDIUM', '2026-10-06 08:00', '2026-10-15 17:00', NULL, 30, 0, 0, NOW(), NOW()),
('TASK-027', 'Lập phiếu bàn giao bộ kỷ yếu số cho đơn vị đề nghị', 'Soạn biên bản nghiệm thu và gửi thông báo hoàn tất qua công văn', 62, 13, 13, 'Tổ Hành chính - Văn thư', 13, 'TODO', 'LOW', '2026-10-16 08:00', '2026-10-20 17:00', NULL, 16, 0, 0, NOW(), NOW()),
('TASK-028', 'Đối soát lưu lượng truy cập kỷ yếu sau khi công bố', 'Theo dõi thống kê lượt xem, tải về và báo cáo lãnh đạo', 46, 11, 11, 'Tổ Kỹ thuật - Hệ thống số', 14, 'TODO', 'HIGH', '2026-10-21 08:00', '2026-10-30 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-029', 'Tổng hợp bộ câu hỏi thường gặp về sử dụng thư viện số', 'Thu thập các vướng mắc phổ biến của sinh viên khi tra cứu tài liệu', 54, 15, 15, 'Tổ Học liệu số', 5, 'DONE', 'HIGH', '2026-09-25 08:00', '2026-09-30 17:00', '2026-09-30 16:00', 30, 28, 100, NOW(), NOW()),
('TASK-030', 'Biên soạn tài liệu hướng dẫn tra cứu học liệu số', 'Hoàn thiện cẩm nang hướng dẫn kèm minh họa các bước tra cứu', 55, 15, 15, 'Tổ Học liệu số', 20, 'DOING', 'URGENT', '2026-10-01 08:00', '2026-10-15 17:00', NULL, 40, 20, 50, NOW(), NOW()),
('TASK-031', 'Tích hợp liên kết hướng dẫn vào trang chủ LMS', 'Đưa đường dẫn tài liệu hỗ trợ trực tiếp lên thanh điều hướng LMS', 52, 14, 14, 'Tổ Kỹ thuật - Hệ thống số', 12, 'TODO', 'HIGH', '2026-10-16 08:00', '2026-10-20 17:00', NULL, 20, 0, 0, NOW(), NOW()),
('TASK-032', 'Cập nhật mục trợ giúp trên cổng Thư viện số', 'Đăng tải video ngắn và tài liệu PDF hướng dẫn mượn đọc trực tuyến', 58, 15, 15, 'Tổ Học liệu số', 5, 'TODO', 'MEDIUM', '2026-10-21 08:00', '2026-10-25 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-033', 'Kiểm tra độ chính xác các đường dẫn trợ giúp', 'Rà soát toàn bộ liên kết tải tài liệu hướng dẫn trên cổng', 53, 14, 14, 'Tổ Kỹ thuật - Hệ thống số', 16, 'TODO', 'HIGH', '2026-10-26 08:00', '2026-10-30 17:00', NULL, 16, 0, 0, NOW(), NOW()),
('TASK-034', 'Tiếp nhận đề xuất mở lớp học phần mới trên LMS', 'Tổng hợp phiếu đăng ký mở lớp trực tuyến của các Khoa', 63, 16, 16, 'Tổ Hành chính - Văn thư', 13, 'DONE', 'HIGH', '2026-09-10 08:00', '2026-09-15 17:00', '2026-09-15 16:00', 24, 22, 100, NOW(), NOW()),
('TASK-035', 'Khởi tạo không gian lớp học phần học kỳ I trên LMS', 'Tạo khung môn học và gán quyền giảng viên phụ trách', 59, 14, 14, 'Tổ Kỹ thuật - Hệ thống số', 15, 'DOING', 'HIGH', '2026-09-16 08:00', '2026-09-30 17:00', NULL, 60, 45, 75, NOW(), NOW()),
('TASK-036', 'Đồng bộ danh sách sinh viên vào các lớp học phần LMS', 'Kiểm tra và xử lý các trường hợp thiếu mã sinh viên khi đồng bộ', 60, 14, 14, 'Tổ Kỹ thuật - Hệ thống số', 12, 'DOING', 'URGENT', '2026-09-25 08:00', '2026-10-10 17:00', NULL, 40, 20, 50, NOW(), NOW()),
('TASK-037', 'Gửi thông báo xác nhận mở lớp cho các Bộ môn', 'Soạn thông báo chính thức kèm hướng dẫn truy cập khóa học', 64, 16, 16, 'Tổ Hành chính - Văn thư', 4, 'TODO', 'HIGH', '2026-10-11 08:00', '2026-10-20 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-038', 'Kiểm tra vận hành ổn định tuần đầu khai giảng LMS', 'Trực hỗ trợ giảng viên và sinh viên đăng nhập tuần đầu tiên', 65, 17, 17, 'Tổ Kỹ thuật - Hệ thống số', 5, 'TODO', 'HIGH', '2026-10-21 08:00', '2026-10-30 17:00', NULL, 40, 0, 0, NOW(), NOW()),
('TASK-039', 'Tổng hợp số liệu hoạt động Trung tâm tháng 9', 'Thu thập số liệu văn bản đã xử lý, tài liệu số hóa và lượt hỗ trợ', 68, 19, 19, 'Tổ Hành chính - Văn thư', 3, 'DONE', 'HIGH', '2026-09-01 08:00', '2026-09-05 17:00', '2026-09-05 16:00', 24, 22, 100, NOW(), NOW()),
('TASK-040', 'Thống kê dữ liệu khai thác học liệu số quý III', 'Tổng hợp số lượt tải giáo trình, truy cập LMS theo từng Khoa', 66, 17, 17, 'Tổ Kỹ thuật - Hệ thống số', 14, 'DONE', 'URGENT', '2026-09-06 08:00', '2026-09-15 17:00', '2026-09-15 16:00', 36, 34, 100, NOW(), NOW()),
('TASK-041', 'Soạn báo cáo công tác chuyển đổi số quý III trình BGH', 'Hoàn thiện dự thảo báo cáo gửi Ban Giám hiệu nhà trường', 69, 19, 19, 'Tổ Hành chính - Văn thư', 3, 'DOING', 'HIGH', '2026-09-16 08:00', '2026-09-30 17:00', NULL, 40, 24, 60, NOW(), NOW()),
('TASK-042', 'Đối chiếu số liệu báo cáo với các Tổ chuyên môn', 'Rà soát lại số liệu thống kê với Tổ Học liệu số và Tổ Kỹ thuật', 61, 18, 18, 'Tổ Học liệu số', 3, 'TODO', 'HIGH', '2026-10-01 08:00', '2026-10-05 17:00', NULL, 16, 0, 0, NOW(), NOW()),
('TASK-043', 'Trình ký Ban Giám đốc và lưu văn thư báo cáo quý III', 'In đóng quyển, lấy dấu xác nhận và gửi bản số qua trục liên thông', 44, 19, 19, 'Tổ Hành chính - Văn thư', 4, 'TODO', 'MEDIUM', '2026-10-06 08:00', '2026-10-10 17:00', NULL, 12, 0, 0, NOW(), NOW()),
('TASK-044', 'Kiểm kê thiết bị số hóa và máy trạm phòng đa phương tiện', 'Lập bảng kiểm kê máy scan, camera quay giảng, micro và máy chủ', 20, 5, 5, 'Tổ Kỹ thuật - Hệ thống số', 7, 'DONE', 'HIGH', '2026-08-15 08:00', '2026-08-25 17:00', '2026-08-25 16:00', 40, 38, 100, NOW(), NOW()),
('TASK-045', 'Cập nhật hồ sơ lý lịch thiết bị và tem QR kiểm kê', 'Gắn mã nhận diện QR cho toàn bộ thiết bị phòng studio và phòng đọc số', 21, 5, 5, 'Tổ Kỹ thuật - Hệ thống số', 7, 'DOING', 'HIGH', '2026-08-26 08:00', '2026-09-15 17:00', NULL, 48, 40, 85, NOW(), NOW()),
('TASK-046', 'Lập phiếu đề nghị thay thế linh kiện máy scan đã hao mòn', 'Soạn giấy đề nghị và bảng báo giá vật tư thay thế gửi Phòng Kế hoạch Tài chính', 45, 16, 16, 'Tổ Hành chính - Văn thư', 13, 'DOING', 'MEDIUM', '2026-09-10 08:00', '2026-09-25 17:00', NULL, 24, 12, 50, NOW(), NOW()),
('TASK-047', 'Lập kế hoạch bảo trì hệ thống lưu trữ quý IV', 'Xây dựng lịch bảo dưỡng định kỳ máy chủ, UPS và tủ mạng', 22, 5, 5, 'Tổ Kỹ thuật - Hệ thống số', 7, 'TODO', 'MEDIUM', '2026-09-26 08:00', '2026-10-10 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-048', 'Nghiệm thu công tác bảo trì phòng quay bài giảng số', 'Kiểm tra ánh sáng, âm thanh và phần mềm ghi hình sau bảo dưỡng', 23, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 16, 'TODO', 'HIGH', '2026-10-11 08:00', '2026-10-20 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-049', 'Soạn mẫu công văn thông báo lịch bảo trì hệ thống số', 'Chuẩn bị mẫu thông báo gửi các Khoa trước mỗi đợt bảo trì định kỳ', 27, 9, 9, 'Tổ Hành chính - Văn thư', 4, 'DONE', 'HIGH', '2026-09-01 08:00', '2026-09-05 17:00', '2026-09-05 16:00', 16, 14, 100, NOW(), NOW()),
('TASK-050', 'Cấu hình hệ thống gửi thông báo qua email nội bộ trường', 'Kết nối SMTP máy chủ mail trường để gửi cảnh báo tự động cho cán bộ', 29, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 12, 'DONE', 'URGENT', '2026-09-06 08:00', '2026-09-10 17:00', '2026-09-10 15:00', 24, 22, 100, NOW(), NOW()),
('TASK-051', 'Thống kê tỷ lệ giảng viên hoàn tất chuẩn hóa đề cương số', 'Tổng hợp danh sách học phần đã nộp đầy đủ đề cương và bài giảng số', 31, 7, 7, 'Tổ Học liệu số', 14, 'DOING', 'HIGH', '2026-09-11 08:00', '2026-09-20 17:00', NULL, 30, 20, 65, NOW(), NOW()),
('TASK-052', 'Gửi công văn nhắc nộp học liệu đến các Bộ môn còn thiếu', 'Phát hành công văn đôn đốc các bộ môn chưa hoàn thành đúng hạn', 28, 9, 9, 'Tổ Hành chính - Văn thư', 4, 'TODO', 'HIGH', '2026-09-21 08:00', '2026-09-25 17:00', NULL, 16, 0, 0, NOW(), NOW()),
('TASK-053', 'Lập bảng tổng hợp tiến độ nộp học liệu toàn trường', 'Hoàn thiện bảng biểu thống kê phục vụ giao ban Trung tâm', 35, 8, 8, 'Tổ Học liệu số', 3, 'TODO', 'MEDIUM', '2026-09-26 08:00', '2026-10-05 17:00', NULL, 20, 0, 0, NOW(), NOW()),
('TASK-054', 'Khảo sát hạ tầng mạng tại phòng đọc đa phương tiện', 'Đo kiểm băng thông và vùng phủ sóng Wifi phục vụ sinh viên tra cứu', 30, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 7, 'DONE', 'HIGH', '2026-08-15 08:00', '2026-08-25 17:00', '2026-08-25 16:00', 40, 38, 100, NOW(), NOW()),
('TASK-055', 'Bổ sung điểm phát Wifi tại khu vực tự học số', 'Lắp đặt và cấu hình thiết bị phát sóng tốc độ cao tại tầng 2-3', 32, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 1, 'DONE', 'URGENT', '2026-08-26 08:00', '2026-09-15 17:00', '2026-09-15 16:00', 60, 56, 100, NOW(), NOW()),
('TASK-056', 'Cấu hình phân tách băng thông cho khu vực thi trực tuyến', 'Ưu tiên lưu lượng mạng cho hệ thống khảo thí và LMS', 33, 11, 11, 'Tổ Kỹ thuật - Hệ thống số', 11, 'DOING', 'HIGH', '2026-09-16 08:00', '2026-09-30 17:00', NULL, 36, 22, 60, NOW(), NOW()),
('TASK-057', 'Kiểm tra độ ổn định kết nối phòng máy thực hành số', 'Đo tốc độ truy cập đồng thời 100 máy trạm vào kho học liệu', 39, 11, 11, 'Tổ Kỹ thuật - Hệ thống số', 16, 'TODO', 'HIGH', '2026-10-01 08:00', '2026-10-10 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-058', 'Tối ưu cấu hình cân bằng tải cho cổng học liệu', 'Giảm thời gian phản hồi khi sinh viên truy cập cao điểm đầu giờ học', 40, 11, 11, 'Tổ Kỹ thuật - Hệ thống số', 19, 'TODO', 'MEDIUM', '2026-10-11 08:00', '2026-10-20 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-059', 'Xử lý phiếu đăng ký mượn phòng studio ghi hình bài giảng', 'Tiếp nhận giấy đăng ký lịch quay của giảng viên các khoa', 36, 9, 9, 'Tổ Hành chính - Văn thư', 13, 'DONE', 'HIGH', '2026-09-20 08:00', '2026-09-25 17:00', '2026-09-25 16:00', 16, 14, 100, NOW(), NOW()),
('TASK-060', 'Hỗ trợ kỹ thuật ghi hình bài giảng E-learning môn Kinh tế số', 'Vận hành máy quay, âm thanh và dựng hậu kỳ cơ bản cho giảng viên', 34, 8, 8, 'Tổ Học liệu số', 8, 'DOING', 'HIGH', '2026-09-26 08:00', '2026-10-15 17:00', NULL, 40, 20, 50, NOW(), NOW()),
('TASK-061', 'Cập nhật lịch sử dụng phòng studio trên bảng theo dõi chung', 'Đồng bộ lịch đăng ký phòng quay để tránh trùng giờ giữa các khoa', 37, 10, 10, 'Tổ Hành chính - Văn thư', 5, 'TODO', 'MEDIUM', '2026-10-16 08:00', '2026-10-25 17:00', NULL, 16, 0, 0, NOW(), NOW()),
('TASK-062', 'Biên tập hậu kỳ và gắn phụ đề cho 10 bài giảng video', 'Chỉnh sửa âm thanh, chèn slide minh họa và xuất file HD', 42, 8, 8, 'Tổ Học liệu số', 8, 'TODO', 'MEDIUM', '2026-10-26 08:00', '2026-11-05 17:00', NULL, 40, 0, 0, NOW(), NOW()),
('TASK-063', 'Kiểm tra chuẩn âm thanh, hình ảnh trước khi đăng lên LMS', 'Đối chiếu video thành phẩm với tiêu chuẩn học liệu của nhà trường', 43, 8, 8, 'Tổ Học liệu số', 16, 'TODO', 'HIGH', '2026-11-06 08:00', '2026-11-15 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-064', 'Tiếp nhận công văn đề nghị lưu chiểu khóa luận tốt nghiệp', 'Kiểm tra danh sách sinh viên nộp khóa luận bản điện tử theo quy định', 50, 10, 10, 'Tổ Hành chính - Văn thư', 4, 'DONE', 'HIGH', '2026-09-10 08:00', '2026-09-15 17:00', '2026-09-15 16:00', 24, 22, 100, NOW(), NOW()),
('TASK-065', 'Kiểm tra định dạng file khóa luận điện tử sinh viên nộp', 'Rà soát font chữ, trang bìa, xác nhận bản mềm trùng khớp bản giấy', 48, 12, 12, 'Tổ Học liệu số', 16, 'DOING', 'HIGH', '2026-09-16 08:00', '2026-09-30 17:00', NULL, 50, 25, 50, NOW(), NOW()),
('TASK-066', 'Cấp giấy xác nhận hoàn tất nộp lưu chiểu tài liệu số', 'In và ký xác nhận hoàn thành nghĩa vụ nộp khóa luận cho sinh viên', 51, 10, 10, 'Tổ Hành chính - Văn thư', 13, 'DOING', 'URGENT', '2026-09-25 08:00', '2026-10-10 17:00', NULL, 40, 16, 40, NOW(), NOW()),
('TASK-067', 'Báo cáo thống kê số lượng khóa luận lưu chiểu theo từng Khoa', 'Xuất bảng tổng hợp gửi Phòng Đào tạo và Thư viện', 56, 13, 13, 'Tổ Hành chính - Văn thư', 3, 'TODO', 'MEDIUM', '2026-10-11 08:00', '2026-10-20 17:00', NULL, 20, 0, 0, NOW(), NOW()),
('TASK-068', 'Đưa bộ khóa luận đạt chuẩn vào kho lưu trữ số công khai', 'Gắn phân quyền đọc theo quy chế khai thác tài liệu nội bộ', 49, 12, 12, 'Tổ Học liệu số', 17, 'TODO', 'HIGH', '2026-10-21 08:00', '2026-10-30 17:00', NULL, 30, 0, 0, NOW(), NOW()),
('TASK-069', 'Rà soát lại các yêu cầu hỗ trợ giảng viên còn tồn trong tháng', 'Phân loại các ticket thường gặp để bổ sung vào tài liệu hướng dẫn', 54, 15, 15, 'Tổ Học liệu số', 5, 'DONE', 'HIGH', '2026-09-15 08:00', '2026-09-20 17:00', '2026-09-20 16:00', 24, 22, 100, NOW(), NOW()),
('TASK-070', 'Chuẩn hóa quy trình tiếp nhận và chuyển xử lý công văn đến', 'Xây dựng sơ đồ luồng xử lý công văn tại Văn thư Trung tâm', 57, 13, 13, 'Tổ Hành chính - Văn thư', 4, 'DONE', 'URGENT', '2026-09-21 08:00', '2026-10-05 17:00', '2026-10-05 16:00', 36, 34, 100, NOW(), NOW()),
('TASK-071', 'Kết nối liên thông tra cứu giữa LMS và Thư viện số', 'Cho phép giảng viên nhúng trực tiếp học liệu thư viện số vào bài học', 52, 14, 14, 'Tổ Kỹ thuật - Hệ thống số', 12, 'DOING', 'HIGH', '2026-10-06 08:00', '2026-10-15 17:00', NULL, 40, 20, 50, NOW(), NOW()),
('TASK-072', 'Bổ sung bộ lọc theo loại học liệu trên trang tìm kiếm', 'Thêm bộ lọc: Giáo trình, Bài giảng video, Đề cương, Luận văn', 53, 14, 14, 'Tổ Kỹ thuật - Hệ thống số', 17, 'TODO', 'MEDIUM', '2026-10-16 08:00', '2026-10-25 17:00', NULL, 30, 0, 0, NOW(), NOW()),
('TASK-073', 'Kiểm tra tính chính xác kết quả tìm kiếm sau khi cập nhật bộ lọc', 'Thử nghiệm truy vấn với 100 từ khóa chuyên ngành khác nhau', 58, 15, 15, 'Tổ Học liệu số', 16, 'TODO', 'HIGH', '2026-10-26 08:00', '2026-11-05 17:00', NULL, 20, 0, 0, NOW(), NOW()),
('TASK-074', 'Cập nhật giao diện trang thông báo văn bản trên cổng Trung tâm', 'Trình bày rõ chuyên mục thông báo, công văn hướng dẫn mới ban hành', 59, 14, 14, 'Tổ Kỹ thuật - Hệ thống số', 4, 'DONE', 'HIGH', '2026-09-05 08:00', '2026-09-20 17:00', '2026-09-20 16:00', 32, 30, 100, NOW(), NOW()),
('TASK-075', 'Chuyển đổi toàn bộ biểu mẫu giấy tờ cũ sang bản PDF điền được', 'Tạo các trường nhập sẵn trên PDF giúp giảng viên khai thông tin nhanh', 62, 16, 16, 'Tổ Hành chính - Văn thư', 13, 'DOING', 'HIGH', '2026-09-21 08:00', '2026-10-10 17:00', NULL, 40, 26, 65, NOW(), NOW()),
('TASK-076', 'Bổ sung từ khóa mô tả cho tài liệu số để dễ tra cứu', 'Rà soát gắn thẻ chuyên ngành cho 300 đầu tài liệu tham khảo mới', 61, 18, 18, 'Tổ Học liệu số', 18, 'DOING', 'MEDIUM', '2026-10-01 08:00', '2026-10-20 17:00', NULL, 40, 16, 40, NOW(), NOW()),
('TASK-077', 'Kiểm tra tốc độ tải trang và mở tài liệu dung lượng lớn', 'Đảm bảo thời gian mở bản xem trước PDF dưới 3 giây', 60, 14, 14, 'Tổ Kỹ thuật - Hệ thống số', 16, 'TODO', 'HIGH', '2026-10-21 08:00', '2026-11-05 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-078', 'Theo dõi vận hành cổng học liệu sau đợt cập nhật giao diện', 'Ghi nhận phản hồi của người dùng trong 7 ngày đầu sau nâng cấp', 65, 17, 17, 'Tổ Kỹ thuật - Hệ thống số', 5, 'TODO', 'HIGH', '2026-11-06 08:00', '2026-11-15 17:00', NULL, 30, 0, 0, NOW(), NOW()),
('TASK-079', 'Thiết lập phiếu khảo sát chất lượng hỗ trợ học liệu số', 'Chuẩn bị mẫu đánh giá mức độ hài lòng của giảng viên và sinh viên', 63, 16, 16, 'Tổ Hành chính - Văn thư', 5, 'DONE', 'HIGH', '2026-09-25 08:00', '2026-09-30 17:00', '2026-09-30 16:00', 20, 18, 100, NOW(), NOW()),
('TASK-080', 'Tổng hợp kết quả khảo sát nhu cầu số hóa học kỳ I', 'Phân tích số liệu góp ý để ưu tiên số hóa giáo trình còn thiếu', 55, 15, 15, 'Tổ Học liệu số', 14, 'DOING', 'HIGH', '2026-10-01 08:00', '2026-10-15 17:00', NULL, 36, 18, 50, NOW(), NOW()),
('TASK-081', 'Soạn báo cáo phân tích nhu cầu học liệu trình Ban Giám đốc', 'Đề xuất danh mục học liệu trọng tâm cần bổ sung trong năm học', 64, 16, 16, 'Tổ Hành chính - Văn thư', 3, 'TODO', 'HIGH', '2026-10-16 08:00', '2026-10-31 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-082', 'Gửi thông báo nhắc sinh viên tham gia khảo sát thư viện số', 'Phối hợp các cố vấn học tập phát thông báo trên cổng sinh viên', 68, 19, 19, 'Tổ Hành chính - Văn thư', 5, 'TODO', 'MEDIUM', '2026-11-01 08:00', '2026-11-10 17:00', NULL, 16, 0, 0, NOW(), NOW()),
('TASK-083', 'Lưu trữ hồ sơ khảo sát vào kho tài liệu tổng hợp năm học', 'Đóng gói dữ liệu gốc và biên bản tổng kết theo quy định văn thư', 69, 19, 19, 'Tổ Hành chính - Văn thư', 19, 'TODO', 'HIGH', '2026-11-11 08:00', '2026-11-20 17:00', NULL, 16, 0, 0, NOW(), NOW()),
('TASK-084', 'Cấu hình hòm thư tiếp nhận yêu cầu hỗ trợ học liệu số', 'Thiết lập địa chỉ tiếp nhận và phân tuyến yêu cầu theo bộ phận', 66, 17, 17, 'Tổ Kỹ thuật - Hệ thống số', 1, 'DONE', 'HIGH', '2026-09-01 08:00', '2026-09-05 17:00', '2026-09-05 15:00', 24, 22, 100, NOW(), NOW()),
('TASK-085', 'Chuẩn hóa mẫu công văn trả lời yêu cầu cung cấp dữ liệu', 'Soạn bộ mẫu văn bản phúc đáp gửi các đơn vị trong trường', 44, 19, 19, 'Tổ Hành chính - Văn thư', 4, 'DOING', 'HIGH', '2026-09-06 08:00', '2026-09-25 17:00', NULL, 30, 22, 75, NOW(), NOW()),
('TASK-086', 'Thiết lập bộ lọc bảo mật chống spam cho cổng tiếp nhận hỗ trợ', 'Hạn chế gửi yêu cầu rác vào hệ thống tiếp nhận ticket kỹ thuật', 46, 11, 11, 'Tổ Kỹ thuật - Hệ thống số', 11, 'DOING', 'HIGH', '2026-09-15 08:00', '2026-10-05 17:00', NULL, 24, 15, 60, NOW(), NOW()),
('TASK-087', 'Kiểm thử luồng tiếp nhận và phân phối yêu cầu hỗ trợ mới', 'Chạy thử các kịch bản phân công ticket từ Tổ Kỹ thuật và Tổ Học liệu', 40, 11, 11, 'Tổ Kỹ thuật - Hệ thống số', 16, 'TODO', 'HIGH', '2026-10-06 08:00', '2026-10-20 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-088', 'Tập huấn cán bộ quy trình tiếp nhận văn bản và công việc trên hệ thống', 'Hướng dẫn nhân sự mới sử dụng hệ thống quản lý công việc Trung tâm', 45, 16, 16, 'Tổ Hành chính - Văn thư', 6, 'TODO', 'MEDIUM', '2026-10-21 08:00', '2026-10-25 17:00', NULL, 16, 0, 0, NOW(), NOW()),
('TASK-089', 'Rà soát danh mục môn học cần chuẩn bị học liệu kỳ tới', 'Đối chiếu chương trình đào tạo để lên kế hoạch bổ sung giáo trình số', 24, 7, 7, 'Tổ Học liệu số', 8, 'DONE', 'HIGH', '2026-08-20 08:00', '2026-08-25 17:00', '2026-08-25 16:00', 24, 22, 100, NOW(), NOW()),
('TASK-090', 'Lập phiếu yêu cầu giảng viên gửi bản thảo giáo trình điện tử', 'Phát hành phiếu đề nghị phối hợp biên tập học liệu gửi từng Khoa', 27, 9, 9, 'Tổ Hành chính - Văn thư', 13, 'DONE', 'HIGH', '2026-08-26 08:00', '2026-09-10 17:00', '2026-09-10 15:00', 30, 28, 100, NOW(), NOW()),
('TASK-091', 'Kiểm tra tính tương thích định dạng học liệu SCORM trên LMS', 'Chạy kiểm tra các gói bài giảng tương tác trên nhiều trình duyệt', 26, 7, 7, 'Tổ Học liệu số', 15, 'DOING', 'URGENT', '2026-09-11 08:00', '2026-09-30 17:00', NULL, 40, 20, 50, NOW(), NOW()),
('TASK-092', 'Công bố danh mục học liệu mới cập nhật lên trang thông tin', 'Đăng thông báo chính thức các học phần đã có đủ tài liệu số', 31, 7, 7, 'Tổ Học liệu số', 17, 'TODO', 'HIGH', '2026-10-01 08:00', '2026-10-15 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-093', 'Theo dõi phản hồi lỗi hiển thị học liệu trong tuần đầu sử dụng', 'Tổng hợp và xử lý kịp thời các lỗi font chữ hoặc video không phát được', 25, 7, 7, 'Tổ Học liệu số', 5, 'TODO', 'MEDIUM', '2026-10-16 08:00', '2026-10-23 17:00', NULL, 24, 0, 0, NOW(), NOW()),
('TASK-094', 'Thay đổi mật khẩu quản trị các dịch vụ lưu trữ định kỳ 90 ngày', 'Thực hiện quy định bảo mật định kỳ cho tài khoản quản trị hệ thống số', 20, 5, 5, 'Tổ Kỹ thuật - Hệ thống số', 11, 'TODO', 'HIGH', '2026-10-15 08:00', '2026-10-15 17:00', NULL, 8, 0, 0, NOW(), NOW()),
('TASK-095', 'Gia hạn chứng chỉ SSL cho cổng Thư viện số và LMS', 'Kiểm tra và cập nhật chứng chỉ bảo mật trước ngày hết hạn', 21, 5, 5, 'Tổ Kỹ thuật - Hệ thống số', 11, 'DONE', 'URGENT', '2026-10-01 08:00', '2026-10-01 12:00', '2026-10-01 11:30', 4, 3.5, 100, NOW(), NOW()),
('TASK-096', 'Kiểm tra nhật ký truy cập hệ thống lưu trữ 7 ngày qua', 'Rà soát log hệ thống phát hiện truy cập bất thường hoặc lỗi tải file', 22, 5, 5, 'Tổ Kỹ thuật - Hệ thống số', 7, 'DOING', 'MEDIUM', '2026-10-02 08:00', '2026-10-03 17:00', NULL, 16, 8, 50, NOW(), NOW()),
('TASK-097', 'Họp giao ban tổng kết công tác văn thư và số hóa tháng 10', 'Đánh giá tiến độ xử lý công văn, hồ sơ và kế hoạch số hóa tháng tiếp theo', 9, 2, 9, 'Tổ Hành chính - Văn thư', 3, 'DONE', 'MEDIUM', '2026-10-04 14:00', '2026-10-04 16:00', '2026-10-04 15:30', 2, 1.5, 100, NOW(), NOW()),
('TASK-098', 'Hướng dẫn nghiệp vụ văn thư và số hóa cho 2 chuyên viên mới', 'Bồi dưỡng quy trình xử lý giấy tờ và chuẩn biên mục tài liệu số', 7, 2, 7, 'Tổ Học liệu số', 6, 'DOING', 'MEDIUM', '2026-10-05 08:00', '2026-10-10 17:00', NULL, 40, 20, 50, NOW(), NOW()),
('TASK-099', 'Sao lưu toàn bộ cơ sở dữ liệu và tài liệu số cuối tháng 10', 'Thực hiện backup ngoại tuyến và kiểm tra khả năng phục hồi dữ liệu', 23, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 19, 'TODO', 'URGENT', '2026-10-31 22:00', '2026-11-01 06:00', NULL, 8, 0, 0, NOW(), NOW()),
('TASK-100', 'Đánh giá an toàn thông tin hệ thống Thư viện số định kỳ', 'Kiểm tra phân quyền, bản vá bảo mật và nhật ký sao lưu', 29, 6, 6, 'Tổ Kỹ thuật - Hệ thống số', 11, 'TODO', 'URGENT', '2026-11-05 08:00', '2026-11-05 17:00', NULL, 8, 0, 0, NOW(), NOW());

-- Extra rows exercise the type-specific workflows, SLA badge, and approval UI.
INSERT INTO tasks (
    code, title, description, assignee_id, creator_id, supervisor_id, department, category_id,
    status, priority, start_date, due_date, completed_at, estimated_hours, actual_hours, progress,
    created_at, updated_at, task_type, sla_hours, sla_deadline, sla_status, escalated,
    requires_approval, approved_by, approved_at, approval_note, parent_task_id, status_before_hold,
    reviewed_by, assigned_reviewer_id, assignment_response_status, assignment_response_at,
    assignment_decline_reason, actual_started_at, actual_ended_at, deliverable, delay_reason,
    archived, reviewed_at, review_note
) VALUES
('TASK-101', 'Trình Ban Giám đốc phê duyệt tờ trình ban hành quy chế số hóa', 'Công việc xử lý hồ sơ tờ trình đang chờ Ban Giám đốc phê duyệt cuối.', (SELECT id FROM users WHERE username = 'engineer8'), (SELECT id FROM users WHERE username = 'pm5'), (SELECT id FROM users WHERE username = 'pm5'), 'Tổ Hành chính - Văn thư', (SELECT id FROM categories WHERE name = 'Tờ trình - Giấy tờ'), 'PENDING_APPROVAL', 'HIGH', NOW() - INTERVAL '2 days', NOW() + INTERVAL '30 days', NULL, 24, 20, 95, NOW(), NOW(), 'NORMAL', 720, NOW() + INTERVAL '30 days', 'WARNING', FALSE, TRUE, NULL, NULL, NULL, NULL, NULL, NULL, (SELECT id FROM users WHERE username = 'reviewer1'), 'PENDING', NULL, NULL, NOW() - INTERVAL '2 days', NULL, 'Dự thảo tờ trình và bộ quy chế số hóa tài liệu hoàn chỉnh', NULL, FALSE, NULL, NULL),
('TASK-102', 'Ticket: Giảng viên không truy cập được kho học liệu số', 'Ticket hỗ trợ mẫu đang chờ phân loại và phân công kỹ thuật viên xử lý.', NULL, (SELECT id FROM users WHERE username = 'engineer2'), (SELECT id FROM users WHERE username = 'pm1'), 'Tổ Kỹ thuật - Hệ thống số', (SELECT id FROM categories WHERE name = 'IT Support'), 'OPEN', 'HIGH', NOW(), NOW() + INTERVAL '8 hours', NULL, 8, 0, 0, NOW(), NOW(), 'SUPPORT', 8, NOW() + INTERVAL '8 hours', 'ON_TIME', FALSE, FALSE, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, FALSE, NULL, NULL),
('TASK-103', 'Sự cố khẩn cấp: Máy chủ lưu trữ thư viện số mất kết nối', 'Công việc xử lý sự cố khẩn cấp để kiểm tra SLA và quy trình leo thang.', (SELECT id FROM users WHERE username = 'engineer1'), (SELECT id FROM users WHERE username = 'pm1'), (SELECT id FROM users WHERE username = 'pm1'), 'Tổ Kỹ thuật - Hệ thống số', (SELECT id FROM categories WHERE name = 'IT Support'), 'ESCALATED', 'URGENT', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '2 hours', NULL, 4, 2.5, 65, NOW(), NOW(), 'EMERGENCY', 1, NOW() - INTERVAL '2 hours', 'OVERDUE', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL, NULL, (SELECT id FROM users WHERE username = 'reviewer2'), 'ACCEPTED', NOW() - INTERVAL '3 hours', NULL, NOW() - INTERVAL '3 hours', NULL, 'Khôi phục kết nối máy chủ thư viện số và kiểm tra toàn vẹn file', NULL, FALSE, NULL, NULL),
('TASK-104', 'Bảo trì định kỳ máy chủ LMS và hệ thống máy scan', 'Công việc bảo trì theo lịch định kỳ để kiểm tra workflow MAINTENANCE.', (SELECT id FROM users WHERE username = 'engineer3'), (SELECT id FROM users WHERE username = 'pm1'), (SELECT id FROM users WHERE username = 'pm1'), 'Tổ Kỹ thuật - Hệ thống số', (SELECT id FROM categories WHERE name = 'Bảo trì'), 'POSTPONED', 'MEDIUM', NOW(), NOW() + INTERVAL '7 days', NULL, 4, 0, 0, NOW(), NOW(), 'MAINTENANCE', 168, NOW() + INTERVAL '7 days', 'ON_TIME', FALSE, FALSE, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Dời lịch bảo trì do trùng thời gian tổ chức thi trực tuyến', FALSE, NULL, NULL),
('TASK-105', 'Chuẩn bị tài liệu và công văn cho cuộc họp giao ban Trung tâm', 'Công việc thường ngày đang tạm dừng để kiểm tra workflow NORMAL.', (SELECT id FROM users WHERE username = 'engineer9'), (SELECT id FROM users WHERE username = 'pm5'), (SELECT id FROM users WHERE username = 'pm5'), 'Tổ Hành chính - Văn thư', (SELECT id FROM categories WHERE name = 'Tài liệu'), 'ON_HOLD', 'LOW', NOW() - INTERVAL '1 day', NOW() + INTERVAL '3 days', NULL, 2, 0.5, 20, NOW(), NOW(), 'NORMAL', NULL, NULL, NULL, FALSE, FALSE, NULL, NULL, NULL, NULL, 'DOING', NULL, NULL, 'DECLINED', NOW() - INTERVAL '1 day', 'Chưa thể tiếp nhận do đang xử lý công văn khẩn khác', NOW() - INTERVAL '1 day', NULL, 'Bộ tài liệu họp giao ban và danh mục văn bản cần theo dõi', 'Chờ chốt lịch họp của Ban Giám đốc', FALSE, NULL, NULL),
('TASK-106', 'Kiểm định thể thức văn bản và chất lượng lô học liệu số hóa', 'Kiểm tra viên rà soát kết quả số hóa và hồ sơ kèm theo trước khi bàn giao.', (SELECT id FROM users WHERE username = 'engineer5'), (SELECT id FROM users WHERE username = 'pm3'), (SELECT id FROM users WHERE username = 'pm3'), 'Tổ Học liệu số', (SELECT id FROM categories WHERE name = 'Kiểm định chất lượng'), 'IN_REVIEW', 'HIGH', NOW() - INTERVAL '4 days', NOW() + INTERVAL '2 days', NULL, 12, 10, 90, NOW(), NOW(), 'NORMAL', 48, NOW() + INTERVAL '2 days', 'ON_TIME', FALSE, FALSE, NULL, NULL, NULL, (SELECT id FROM tasks WHERE code = 'TASK-101'), NULL, (SELECT id FROM users WHERE username = 'reviewer1'), (SELECT id FROM users WHERE username = 'reviewer1'), 'ACCEPTED', NOW() - INTERVAL '4 days', NULL, NOW() - INTERVAL '4 days', NULL, 'Bộ hồ sơ và học liệu số đã tải lên kho kiểm định', NULL, FALSE, NOW() - INTERVAL '1 hour', 'Đang chờ kiểm tra viên xác nhận chất lượng'),
('TASK-107', 'Hoàn tất bàn giao bộ giáo trình số hóa kèm biên bản nghiệm thu', 'Công việc hoàn tất có kiểm định, Ban Giám đốc phê duyệt và giờ thực tế.', (SELECT id FROM users WHERE username = 'engineer6'), (SELECT id FROM users WHERE username = 'pm3'), (SELECT id FROM users WHERE username = 'pm3'), 'Tổ Học liệu số', (SELECT id FROM categories WHERE name = 'Số hóa tài liệu'), 'DONE', 'MEDIUM', NOW() - INTERVAL '10 days', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days', 16, 18.5, 100, NOW(), NOW(), 'NORMAL', 192, NOW() - INTERVAL '2 days', 'ON_TIME', FALSE, TRUE, (SELECT id FROM users WHERE username = 'director1'), NOW() - INTERVAL '2 days', 'Đã nghiệm thu và phê duyệt phát hành lên thư viện số.', NULL, NULL, (SELECT id FROM users WHERE username = 'reviewer2'), (SELECT id FROM users WHERE username = 'reviewer2'), 'ACCEPTED', NOW() - INTERVAL '10 days', NULL, NOW() - INTERVAL '10 days', NOW() - INTERVAL '2 days', 'Bộ giáo trình số hóa và biên bản bàn giao có chữ ký xác nhận.', NULL, FALSE, NOW() - INTERVAL '3 days', 'Đã kiểm định đạt chuẩn metadata và chất lượng hình ảnh.'),
('TASK-108', 'Lưu trữ yêu cầu hỗ trợ đăng nhập LMS đã xử lý xong', 'Ví dụ ticket hỗ trợ đã đóng và được lưu trữ sau khi nghiệm thu.', NULL, (SELECT id FROM users WHERE username = 'engineer4'), (SELECT id FROM users WHERE username = 'pm1'), 'Tổ Kỹ thuật - Hệ thống số', (SELECT id FROM categories WHERE name = 'IT Support'), 'CLOSED', 'LOW', NOW() - INTERVAL '14 days', NOW() - INTERVAL '13 days', NOW() - INTERVAL '13 days', 2, 1.5, 100, NOW(), NOW(), 'SUPPORT', 24, NOW() - INTERVAL '13 days', 'ON_TIME', FALSE, FALSE, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ACCEPTED', NOW() - INTERVAL '14 days', NULL, NOW() - INTERVAL '14 days', NOW() - INTERVAL '13 days', 'Đã hướng dẫn giảng viên đặt lại mật khẩu và kiểm tra đăng nhập thành công.', NULL, TRUE, NULL, NULL),
('TASK-109', 'Hỗ trợ xử lý lỗi tải file văn bản và học liệu trên cổng số', 'Ticket hỗ trợ phát sinh từ công việc sao lưu, có công việc cha và người phối hợp.', (SELECT id FROM users WHERE username = 'pm1'), (SELECT id FROM users WHERE username = 'director1'), (SELECT id FROM users WHERE username = 'pm1'), 'Tổ Kỹ thuật - Hệ thống số', (SELECT id FROM categories WHERE name = 'Hỗ trợ Giảng viên - SV'), 'OPEN', 'URGENT', NOW(), NOW() + INTERVAL '1 day', NULL, 4, 0, 0, NOW(), NOW(), 'SUPPORT', 24, NOW() + INTERVAL '1 day', 'ON_TIME', FALSE, FALSE, NULL, NULL, NULL, (SELECT id FROM tasks WHERE code = 'TASK-001'), NULL, NULL, NULL, 'PENDING', NULL, NULL, NULL, NULL, 'Kiểm tra lỗi tải tệp và phản hồi phương án khắc phục', NULL, FALSE, NULL, NULL);

UPDATE tasks AS child
SET parent_task_id = parent.id
FROM tasks AS parent
WHERE child.code = 'TASK-105'
  AND parent.code = 'TASK-101';

INSERT INTO task_dependencies (task_id, depends_on_task_id)
SELECT task.id, prerequisite.id
FROM (VALUES
    ('TASK-106', 'TASK-101'),
    ('TASK-107', 'TASK-106'),
    ('TASK-109', 'TASK-001')
) AS dependency(task_code, prerequisite_code)
JOIN tasks AS task ON task.code = dependency.task_code
JOIN tasks AS prerequisite ON prerequisite.code = dependency.prerequisite_code
ON CONFLICT DO NOTHING;

INSERT INTO task_collaborators (task_id, user_id)
SELECT task.id, member.id
FROM (VALUES
    ('TASK-101', 'engineer9'),
    ('TASK-101', 'engineer17'),
    ('TASK-106', 'engineer6'),
    ('TASK-107', 'reviewer1'),
    ('TASK-109', 'engineer1')
) AS collaboration(task_code, username)
JOIN tasks AS task ON task.code = collaboration.task_code
JOIN users AS member ON member.username = collaboration.username
ON CONFLICT DO NOTHING;

INSERT INTO task_watchers (task_id, user_id)
SELECT task.id, watcher.id
FROM (VALUES
    ('TASK-101', 'director1'),
    ('TASK-103', 'pm1'),
    ('TASK-106', 'director1'),
    ('TASK-107', 'pm3'),
    ('TASK-109', 'director1')
) AS watching(task_code, username)
JOIN tasks AS task ON task.code = watching.task_code
JOIN users AS watcher ON watcher.username = watching.username
ON CONFLICT DO NOTHING;

-- ============================================================
-- ATTACHMENTS (40 bản ghi) - Tài liệu, công văn, biên bản thực tế
-- ============================================================
INSERT INTO attachments (file_name, file_url, file_size, mime_type, task_id, uploaded_by, created_at) VALUES
('backup-hoc-lieu-log.txt', '/uploads/tasks/1/backup-log.txt', 51200, 'text/plain', 1, 20, NOW()),
('lich-backup-kho-so.sh', '/uploads/tasks/1/backup.sh', 5120, 'text/x-shellscript', 1, 20, NOW()),
('huong-dan-cau-hinh-scan-ocr.pdf', '/uploads/tasks/2/scan-guide.pdf', 2048000, 'application/pdf', 2, 21, NOW()),
('lo-giao-trinh-cntt-batch1.zip', '/uploads/tasks/3/batch1.zip', 52428800, 'application/zip', 3, 24, NOW()),
('bao-cao-chat-luong-ocr.pdf', '/uploads/tasks/4/ocr-report.pdf', 1048576, 'application/pdf', 4, 25, NOW()),
('cau-hinh-index-tieng-viet.yml', '/uploads/tasks/5/search-config.yml', 10240, 'text/yaml', 5, 22, NOW()),
('cong-van-de-nghi-hoc-lieu.pdf', '/uploads/tasks/6/cv-hoc-lieu.pdf', 320000, 'application/pdf', 6, 27, NOW()),
('lms-backup-checksum.txt', '/uploads/tasks/7/lms-backup.txt', 1024, 'text/plain', 7, 23, NOW()),
('cong-van-142-cv-dt-phuc-dap.docx', '/uploads/tasks/8/cv-142-phuc-dap.docx', 102400, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 8, 28, NOW()),
('goi-scorm-tin-hoc-dai-cuong.zip', '/uploads/tasks/9/scorm-thdc.zip', 20480000, 'application/zip', 9, 26, NOW()),
('bo-cuc-tra-cuu-thu-vien-so.pdf', '/uploads/tasks/10/layout-search.pdf', 3145728, 'application/pdf', 10, 29, NOW()),
('mau-to-trinh-so-hoa-v2.docx', '/uploads/tasks/11/mau-to-trinh.docx', 245760, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 11, 36, NOW()),
('so-do-phan-quyen-kho-van-ban.md', '/uploads/tasks/12/phan-quyen-vb.md', 8192, 'text/markdown', 12, 30, NOW()),
('danh-sach-tai-khoan-lms-k49.xlsx', '/uploads/tasks/14/ds-lms-k49.xlsx', 512000, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 14, 50, NOW()),
('huong-dan-kich-hoat-thu-vien-so.pdf', '/uploads/tasks/15/kich-hoat-tvs.pdf', 512000, 'application/pdf', 15, 32, NOW()),
('bien-ban-nghiem-thu-giao-trinh.pdf', '/uploads/tasks/16/bb-nghiem-thu.pdf', 1024000, 'application/pdf', 16, 51, NOW()),
('bao-cao-kiem-tra-hien-thi-pdf.pdf', '/uploads/tasks/17/test-pdf-view.pdf', 4096000, 'application/pdf', 17, 33, NOW()),
('tai-lieu-tap-huan-giang-vien-lms.docx', '/uploads/tasks/18/tap-huan-lms.docx', 512000, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 18, 34, NOW()),
('metadata-dublin-core-500-luan-van.xlsx', '/uploads/tasks/19/metadata-lv.xlsx', 1536000, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 19, 35, NOW()),
('ho-so-ban-quyen-giao-trinh.pdf', '/uploads/tasks/20/ban-quyen.pdf', 2048000, 'application/pdf', 20, 42, NOW()),
('cau-hinh-luu-tru-video-bai-giang.yaml', '/uploads/tasks/22/storage.yaml', 4096, 'text/yaml', 22, 39, NOW()),
('giay-de-nghi-so-hoa-ky-yeu-nckh.docx', '/uploads/tasks/24/de-nghi-ky-yeu.docx', 256000, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 24, 57, NOW()),
('bo-faq-tra-cuu-thu-vien-so.xlsx', '/uploads/tasks/29/faq-tvs.xlsx', 1024000, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 29, 54, NOW()),
('cam-nang-khai-thac-hoc-lieu-so.pdf', '/uploads/tasks/30/cam-nang-hls.pdf', 3072000, 'application/pdf', 30, 55, NOW()),
('phieu-dang-ky-mo-lop-lms-hk1.pdf', '/uploads/tasks/34/phieu-mo-lop.pdf', 512000, 'application/pdf', 34, 63, NOW()),
('mau-bao-cao-hoat-dong-thang-9.xlsx', '/uploads/tasks/39/bao-cao-t9.xlsx', 1024000, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 39, 68, NOW()),
('thong-ke-khai-thac-hoc-lieu-q3.png', '/uploads/tasks/40/bieu-do-q3.png', 3072000, 'image/png', 40, 66, NOW()),
('so-kiem-ke-thiet-bi-so-hoa.xlsx', '/uploads/tasks/44/kiem-ke-thiet-bi.xlsx', 2048000, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 44, 20, NOW()),
('mau-cong-van-thong-bao-bao-tri.docx', '/uploads/tasks/49/cv-bao-tri.docx', 180000, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 49, 27, NOW()),
('cau-hinh-smtp-mail-truong.json', '/uploads/tasks/50/smtp-config.json', 5120, 'application/json', 50, 29, NOW()),
('khao-sat-wifi-phong-doc-so.xlsx', '/uploads/tasks/54/wifi-survey.xlsx', 1048576, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 54, 30, NOW()),
('so-do-bo-tri-diem-phat-song.pdf', '/uploads/tasks/55/ap-plan.pdf', 2048000, 'application/pdf', 55, 32, NOW()),
('cau-hinh-qos-khao-thi-lms.txt', '/uploads/tasks/56/qos-config.txt', 20480, 'text/plain', 56, 33, NOW()),
('lich-dang-ky-studio-ghi-hinh.pdf', '/uploads/tasks/60/lich-studio.pdf', 1024000, 'application/pdf', 60, 34, NOW()),
('mau-phieu-khao-sat-hai-long.pdf', '/uploads/tasks/79/phieu-khao-sat.pdf', 512000, 'application/pdf', 79, 63, NOW()),
('cau-hinh-hop-thu-ho-tro.yaml', '/uploads/tasks/84/support-mail.yaml', 8192, 'text/yaml', 84, 66, NOW()),
('bien-ban-giao-ban-thang-10.pdf', '/uploads/tasks/97/bb-giao-ban-t10.pdf', 1024000, 'application/pdf', 97, 9, NOW()),
('nhat-ky-kiem-tra-sao-luu-t10.txt', '/uploads/tasks/99/verify-log.txt', 10240, 'text/plain', 99, 23, NOW()),
('checklist-an-toan-thu-vien-so.pdf', '/uploads/tasks/100/security-audit.pdf', 2048000, 'application/pdf', 100, 29, NOW()),
('danh-sach-hoc-phan-can-hoc-lieu.xlsx', '/uploads/tasks/89/ds-hoc-phan.xlsx', 30720, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 89, 24, NOW()),
('bang-gan-tu-khoa-tai-lieu-so.xlsx', '/uploads/tasks/76/metadata-keywords.xlsx', 512000, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 76, 61, NOW());

-- ============================================================
-- COMMENTS (50 bản ghi)
-- ============================================================
INSERT INTO comments (content, task_id, user_id, created_at, updated_at) VALUES
('Đã hoàn thành sao lưu kho học liệu, kiểm tra checksum toàn vẹn', 1, 20, NOW(), NOW()),
('Xác nhận bản sao lưu đã được lưu sang ổ lưu trữ dự phòng', 1, 5, NOW(), NOW()),
('Máy scan tốc độ cao đã hiệu chuẩn xong, chạy thử 30 trang đạt chuẩn', 2, 21, NOW(), NOW()),
('Lưu ý đặt độ phân giải 300 DPI đối với các giáo trình in cũ', 3, 24, NOW(), NOW()),
('Đã scan xong 500 trang đầu, đang xử lý tiếp 500 trang còn lại', 3, 24, NOW(), NOW()),
('Hoàn tất scan đủ 1.000 trang và phân thư mục theo chương', 3, 24, NOW(), NOW()),
('Tỷ lệ nhận dạng chữ OCR đạt 96% với bản in rõ nét', 4, 25, NOW(), NOW()),
('Một số trang có công thức toán cần rà soát và sửa thủ công', 4, 25, NOW(), NOW()),
('Đã cập nhật bộ phân tích từ khóa tiếng Việt cho thư viện số', 5, 22, NOW(), NOW()),
('Kiểm tra lại tốc độ tìm kiếm với cụm từ có dấu và không dấu', 5, 5, NOW(), NOW()),
('Đã tối ưu xong bộ chỉ mục, kết quả trả về dưới 0,3 giây', 5, 22, NOW(), NOW()),
('Đã tổng hợp công văn đề xuất từ 12 Khoa gửi về Trung tâm', 6, 27, NOW(), NOW()),
('Sao lưu toàn bộ dữ liệu LMS hoàn tất, tổng dung lượng 18GB', 7, 23, NOW(), NOW()),
('Đã soạn công văn phúc đáp số 142/CV-ĐT và trình Trưởng bộ phận duyệt', 8, 28, NOW(), NOW()),
('Gói bài giảng SCORM chạy tốt trên LMS, đạt 75% khối lượng biên tập', 9, 26, NOW(), NOW()),
('Cần bổ sung thêm bộ câu hỏi tự kiểm tra cuối chương 3', 9, 7, NOW(), NOW()),
('Giao diện tra cứu mới đã phân tách rõ mục Giáo trình và Công văn hướng dẫn', 10, 29, NOW(), NOW()),
('Đã rà soát lại bộ mẫu tờ trình theo đúng thể thức văn bản hành chính', 11, 36, NOW(), NOW()),
('Kho lưu trữ văn bản nội bộ đã phân quyền riêng cho Văn thư và Lãnh đạo', 12, 30, NOW(), NOW()),
('Danh sách tài khoản LMS khóa mới đã đối chiếu xong với Phòng Đào tạo', 14, 50, NOW(), NOW()),
('Đã cấp phát tài khoản thư viện số và gửi email hướng dẫn sinh viên', 15, 32, NOW(), NOW()),
('Biên bản nghiệm thu đã có đủ chữ ký xác nhận của Tổ Học liệu và Văn thư', 16, 51, NOW(), NOW()),
('Đã kiểm tra hiển thị 50 tài liệu PDF trên nhiều trình duyệt, hoạt động ổn định', 17, 33, NOW(), NOW()),
('Buổi tập huấn cho 85 giảng viên diễn ra thuận lợi, đã gửi kèm video ghi lại', 18, 34, NOW(), NOW()),
('Ban Giám đốc đã thống nhất cấu trúc metadata chuẩn Dublin Core mới', 19, 35, NOW(), NOW()),
('Hồ sơ bản quyền giáo trình đã đầy đủ, chuyển Kiểm tra viên rà soát lần cuối', 20, 42, NOW(), NOW()),
('Phân vùng lưu trữ video bài giảng đã sẵn sàng với 2TB dung lượng trống', 22, 39, NOW(), NOW()),
('Đã tiếp nhận giấy đề nghị số hóa kỷ yếu có xác nhận của Phòng KHCN', 24, 57, NOW(), NOW()),
('Đã biên tập xong mục lục tương tác cho 60% số bài viết trong kỷ yếu', 25, 48, NOW(), NOW()),
('Bộ FAQ 120 câu hỏi tra cứu học liệu đã được chuẩn hóa ngôn ngữ', 29, 54, NOW(), NOW()),
('Cẩm nang hướng dẫn tra cứu đã hoàn thành phần minh họa giao diện mới', 30, 55, NOW(), NOW()),
('Nên bổ sung thêm bảng tổng hợp số liệu theo từng Khoa vào báo cáo', 34, 63, NOW(), NOW()),
('Đã tạo xong khung 140 lớp học phần học kỳ I trên hệ thống LMS', 35, 59, NOW(), NOW()),
('Đã đối soát xử lý xong danh sách sinh viên chuyển ngành khi đồng bộ lớp', 36, 60, NOW(), NOW()),
('Số liệu báo cáo hoạt động tháng 9 đã được Ban Giám đốc thông qua', 39, 68, NOW(), NOW()),
('Biểu đồ thống kê lượt tải giáo trình quý III đã xuất đủ theo 8 Khoa', 40, 66, NOW(), NOW()),
('Dự thảo báo cáo chuyển đổi số đang đợi rà soát số liệu lần cuối', 41, 69, NOW(), NOW()),
('Đã hoàn tất kiểm kê 100% máy scan, camera và thiết bị phòng đa phương tiện', 44, 20, NOW(), NOW()),
('Cập nhật hồ sơ lý lịch thiết bị hoàn thành 85% số lượng', 45, 21, NOW(), NOW()),
('Đã in và dán tem mã QR cho toàn bộ thiết bị tại phòng studio số', 46, 45, NOW(), NOW()),
('Mẫu công văn thông báo bảo trì đã được duyệt và ban hành áp dụng chung', 49, 27, NOW(), NOW()),
('Cấu hình gửi cảnh báo tự động qua hòm thư nội bộ hoạt động ổn định', 50, 29, NOW(), NOW()),
('Tỷ lệ nộp đề cương số toàn trường hiện đạt 65%, đang đôn đốc các khoa còn lại', 51, 31, NOW(), NOW()),
('Cần ghi rõ mốc hạn nộp bổ sung trong công văn gửi các bộ môn', 51, 7, NOW(), NOW()),
('Đã hoàn tất đo kiểm tín hiệu Wifi tại 10 khu vực đọc sách và tự học số', 54, 30, NOW(), NOW()),
('Đã lắp đặt 12 điểm phát sóng mới tại tầng 2 và tầng 3 khu học liệu', 55, 32, NOW(), NOW()),
('Hoàn thành kiểm tra thông lượng mạng khu tự học đạt chuẩn phục vụ', 55, 32, NOW(), NOW()),
('Cấu hình ưu tiên lưu lượng cho phòng thi trực tuyến đã chạy đạt 60%', 56, 33, NOW(), NOW()),
('Mẫu phiếu khảo sát ẩn danh đã kiểm thử thu nhận phản hồi thành công', 79, 63, NOW(), NOW()),
('Hòm thư tiếp nhận yêu cầu hỗ trợ học liệu đã kết nối với bộ phận trực', 84, 66, NOW(), NOW());

-- ============================================================
-- NOTIFICATIONS (60 bản ghi)
-- ============================================================
INSERT INTO notifications (title, content, type, user_id, reference_id, reference_type, is_read, created_at) VALUES
('Bạn được giao công việc mới', 'Công việc: Sao lưu dữ liệu kho học liệu định kỳ', 'TASK_ASSIGNED', 20, 1, 'Task', true, NOW()),
('Bình luận mới trong công việc', 'Nguyễn Văn An: Xác nhận bản sao lưu đã lưu sang ổ dự phòng', 'COMMENT_ADDED', 20, 1, 'Task', true, NOW()),
('Công việc sắp đến hạn', 'Công việc "Tối ưu bộ máy tìm kiếm toàn văn thư viện số" sắp đến hạn trong 24h', 'DEADLINE_REMINDER', 22, 5, 'Task', false, NOW()),
('Công việc đã hoàn thành', 'Công việc "Sao lưu dữ liệu kho học liệu định kỳ" đã hoàn thành', 'TASK_COMPLETED', 5, 1, 'Task', true, NOW()),
('Công việc quá hạn', 'Công việc "Tối ưu bộ máy tìm kiếm toàn văn thư viện số" đã quá hạn', 'TASK_OVERDUE', 22, 5, 'Task', false, NOW()),
('Bạn được giao công việc mới', 'Công việc: Hiệu chuẩn máy scan và phần mềm OCR', 'TASK_ASSIGNED', 21, 2, 'Task', true, NOW()),
('Bạn được giao công việc mới', 'Công việc: Sao lưu dữ liệu hệ thống LMS trước học kỳ mới', 'TASK_ASSIGNED', 23, 7, 'Task', true, NOW()),
('Công việc đã hoàn thành', 'Công việc "Hiệu chuẩn máy scan và phần mềm OCR" đã hoàn thành', 'TASK_COMPLETED', 5, 2, 'Task', true, NOW()),
('Công việc sắp đến hạn', 'Công việc "Xử lý công văn số 142/CV-ĐT" sắp đến hạn', 'DEADLINE_REMINDER', 28, 8, 'Task', true, NOW()),
('Bạn được giao công việc mới', 'Công việc: Biên tập gói học liệu E-learning môn Tin học đại cương', 'TASK_ASSIGNED', 26, 9, 'Task', true, NOW()),
('Bình luận mới trong công việc', 'Lê Minh Khoa: Cần bổ sung thêm bộ câu hỏi tự kiểm tra cuối chương 3', 'COMMENT_ADDED', 26, 9, 'Task', false, NOW()),
('Công việc sắp đến hạn', 'Công việc "Biên tập gói học liệu E-learning" sắp đến hạn', 'DEADLINE_REMINDER', 26, 9, 'Task', false, NOW()),
('Bạn được giao công việc mới', 'Công việc: Chuẩn hóa biểu mẫu tờ trình đề xuất số hóa tài liệu', 'TASK_ASSIGNED', 36, 11, 'Task', true, NOW()),
('Công việc đã hoàn thành', 'Công việc "Thiết lập kho lưu trữ văn bản nội bộ Trung tâm" đã hoàn thành', 'TASK_COMPLETED', 6, 12, 'Task', true, NOW()),
('Bạn được giao công việc mới', 'Công việc: Kiểm tra chất lượng hiển thị tài liệu trên thư viện số', 'TASK_ASSIGNED', 33, 17, 'Task', false, NOW()),
('Công việc cần kiểm định', 'Công việc "Kiểm tra công văn đề nghị cấp bản quyền tài liệu số" cần kiểm tra', 'TASK_UPDATED', 42, 20, 'Task', false, NOW()),
('Sự cố khẩn cấp', 'Có 1 sự cố khẩn cấp máy chủ lưu trữ thư viện số cần xử lý ngay', 'SYSTEM', 2, 103, 'Task', false, NOW()),
('Công việc hoàn thành', 'Công việc "Lập hồ sơ bàn giao tài khoản LMS cho tân sinh viên" đã hoàn thành', 'TASK_COMPLETED', 10, 14, 'Task', true, NOW()),
('Công việc hoàn thành', 'Công việc "Hoàn thiện biên bản nghiệm thu đợt nhập giáo trình" đã hoàn thành', 'TASK_COMPLETED', 10, 16, 'Task', true, NOW()),
('Báo cáo tháng 9', 'Báo cáo tổng hợp hoạt động tháng 9 đã sẵn sàng', 'SYSTEM', 2, NULL, NULL, false, NOW()),
('Bạn được giao công việc mới', 'Công việc: Biên soạn tài liệu hướng dẫn tra cứu học liệu số', 'TASK_ASSIGNED', 55, 30, 'Task', false, NOW()),
('Cập nhật tiến độ công việc', 'Tài liệu hướng dẫn tra cứu học liệu số đã đạt 50% tiến độ', 'TASK_UPDATED', 15, 30, 'Task', false, NOW()),
('Công việc hoàn thành', 'Công việc "Soạn mẫu công văn thông báo lịch bảo trì hệ thống số" đã xong', 'TASK_COMPLETED', 9, 49, 'Task', true, NOW()),
('Công việc sắp đến hạn', 'Công việc "Gửi công văn nhắc nộp học liệu" sắp đến hạn', 'DEADLINE_REMINDER', 9, 52, 'Task', false, NOW()),
('Công việc quá hạn', 'Công việc "Lập bảng tổng hợp tiến độ nộp học liệu" đã quá hạn', 'TASK_OVERDUE', 8, 53, 'Task', false, NOW()),
('Cảnh báo sự cố hệ thống', 'Sự cố máy chủ thư viện số đang được xử lý khẩn cấp', 'SYSTEM', 5, 103, 'Task', false, NOW()),
('Báo cáo SLA', 'Báo cáo tỷ lệ hoàn thành đúng hạn SLA đã sẵn sàng', 'SYSTEM', 2, NULL, NULL, false, NOW()),
('Công việc hoàn thành', 'Công việc TASK-024 tiếp nhận giấy đề nghị số hóa đã hoàn thành', 'TASK_COMPLETED', 2, 24, 'Task', true, NOW()),
('Tổng hợp KPI tháng 10', 'Chỉ tiêu xử lý công việc toàn Trung tâm đạt 92% mục tiêu', 'SYSTEM', 2, NULL, NULL, false, NOW()),
('SSL sắp hết hạn', 'Chứng chỉ SSL cổng Thư viện số sắp hết hạn trong 7 ngày', 'SYSTEM', 1, NULL, NULL, false, NOW()),
('Sao lưu tự động thành công', 'Sao lưu kho học liệu số hoàn tất lúc 02:00 AM', 'SYSTEM', 1, NULL, NULL, false, NOW()),
('Cảnh báo bảo mật', 'Phát hiện 5 lần đăng nhập thất bại liên tiếp từ địa chỉ IP lạ', 'SYSTEM', 1, NULL, NULL, false, NOW()),
('Cảnh báo dung lượng lưu trữ', 'Dung lượng ổ đĩa máy chủ lưu trữ học liệu vượt 85%', 'SYSTEM', 1, NULL, NULL, false, NOW()),
('Công việc hoàn thành', 'Công việc "Khảo sát hạ tầng mạng phòng đọc đa phương tiện" đã xong', 'TASK_COMPLETED', 6, 54, 'Task', true, NOW()),
('Cập nhật tiến độ', 'Công việc kiểm tra cấu hình QoS phòng thi trực tuyến đạt 60%', 'SYSTEM', 11, 56, 'Task', false, NOW()),
('Công việc sắp đến hạn', 'Công việc "Cấp giấy xác nhận nộp lưu chiểu tài liệu số" sắp đến hạn', 'DEADLINE_REMINDER', 10, 66, 'Task', false, NOW()),
('Bình luận mới', 'Nguyễn Văn An: Cần kiểm tra lại thông số lọc theo Khoa', 'COMMENT_ADDED', 13, 67, 'Task', false, NOW()),
('Công việc hoàn thành', 'Công việc "Tiếp nhận công văn lưu chiểu khóa luận" đã hoàn thành', 'TASK_COMPLETED', 10, 64, 'Task', true, NOW()),
('Công việc cần kiểm tra', 'Công việc "Chuẩn hóa quy trình tiếp nhận công văn đến" cần kiểm duyệt', 'TASK_UPDATED', 70, 70, 'Task', false, NOW()),
('Công việc cần kiểm tra', 'Công việc "Cập nhật trang thông báo văn bản" cần kiểm duyệt', 'TASK_UPDATED', 71, 74, 'Task', false, NOW()),
('Công việc cần rà soát', 'Công việc "Gửi công văn nhắc nộp học liệu" cần phối hợp kiểm tra', 'TASK_ASSIGNED', 28, 52, 'Task', false, NOW()),
('Bạn được giao việc mới', 'Công việc: Hướng dẫn nghiệp vụ văn thư và số hóa cho chuyên viên mới', 'TASK_ASSIGNED', 7, 98, 'Task', false, NOW()),
('Đổi mật khẩu định kỳ', 'Đến kỳ đổi mật khẩu tài khoản quản trị hệ thống lưu trữ số', 'SYSTEM', 1, NULL, NULL, false, NOW()),
('Công việc hoàn thành', 'Công việc "Gia hạn chứng chỉ SSL cổng Thư viện số" đã hoàn thành', 'TASK_COMPLETED', 1, 95, 'Task', true, NOW()),
('Công việc quá hạn', 'Công việc "Đánh giá an toàn thông tin Thư viện số" cần xử lý', 'TASK_OVERDUE', 29, 100, 'Task', false, NOW()),
('Công việc sắp đến hạn', 'Công việc "Nhập 2.000 đầu sách điện tử mới" sắp đến hạn', 'DEADLINE_REMINDER', 43, 23, 'Task', false, NOW()),
('Bình luận mới', 'Phạm Thị Thu: Đã dán tem QR cho toàn bộ thiết bị phòng studio', 'COMMENT_ADDED', 45, 46, 'Task', false, NOW()),
('Bạn được giao công việc', 'Công việc: Đồng bộ danh sách sinh viên vào các lớp học phần LMS', 'TASK_ASSIGNED', 60, 36, 'Task', true, NOW()),
('Công việc hoàn thành', 'Công việc "Thiết lập phiếu khảo sát chất lượng hỗ trợ" đã xong', 'TASK_COMPLETED', 16, 79, 'Task', true, NOW()),
('Thống kê hiệu suất Tổ Kỹ thuật', 'Tổ Kỹ thuật - Hệ thống số đạt 95% tỷ lệ đúng hạn tháng 10', 'SYSTEM', 5, NULL, NULL, false, NOW()),
('Thống kê hiệu suất Tổ Học liệu', 'Tổ Học liệu số đạt 88% tỷ lệ đúng hạn tháng 10', 'SYSTEM', 7, NULL, NULL, false, NOW()),
('Báo cáo hiệu suất quý IV', 'Báo cáo hiệu suất xử lý công việc quý IV đã sẵn sàng', 'SYSTEM', 2, NULL, NULL, false, NOW()),
('Cập nhật công việc', 'Công việc: Xử lý công văn số 142/CV-ĐT đã được kiểm duyệt', 'TASK_ASSIGNED', 28, 8, 'Task', true, NOW()),
('Nhắc nhở công việc quá hạn', 'Hiện có 3 công việc thuộc Tổ Kỹ thuật cần rà soát tiến độ', 'TASK_OVERDUE', 5, NULL, NULL, false, NOW()),
('Tài khoản mới đăng ký', 'Có 2 tài khoản mới đăng ký chờ kích hoạt trên hệ thống', 'SYSTEM', 1, NULL, NULL, true, NOW()),
('Cảnh báo sao lưu dữ liệu', 'Bản sao lưu kho học liệu vượt 20GB, cần kiểm tra dung lượng đĩa', 'SYSTEM', 1, NULL, NULL, false, NOW()),
('Bình luận mới chưa đọc', 'Có 5 bình luận mới trong các công việc số hóa tài liệu', 'COMMENT_ADDED', 25, NULL, NULL, false, NOW()),
('Nhắc hạn xử lý công văn', 'Công việc TASK-002 còn 5 ngày đến hạn bàn giao kết quả', 'DEADLINE_REMINDER', 6, 2, 'Task', false, NOW()),
('Nhắc lịch họp giao ban', 'Cuộc họp giao ban Trung tâm Số và Học liệu diễn ra lúc 14:00 ngày mai', 'SYSTEM', 5, NULL, NULL, false, NOW()),
('Chờ Ban Giám đốc phê duyệt', 'Tờ trình ban hành quy chế số hóa (TASK-101) đang chờ Ban Giám đốc ký duyệt', 'APPROVAL_NEEDED', 2, 101, 'Task', false, NOW());

COMMIT;

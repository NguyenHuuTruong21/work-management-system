BEGIN;

ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS source_type VARCHAR(100),
    ADD COLUMN IF NOT EXISTS reference_code VARCHAR(200),
    ADD COLUMN IF NOT EXISTS related_unit VARCHAR(200);

ALTER TABLE attachments
    ADD COLUMN IF NOT EXISTS attachment_type VARCHAR(20);

UPDATE attachments
SET attachment_type = 'OTHER'
WHERE attachment_type IS NULL;

ALTER TABLE attachments
    ALTER COLUMN attachment_type SET DEFAULT 'OTHER',
    ALTER COLUMN attachment_type SET NOT NULL;

ALTER TABLE attachments DROP CONSTRAINT IF EXISTS attachments_attachment_type_check;
ALTER TABLE attachments ADD CONSTRAINT attachments_attachment_type_check
    CHECK (attachment_type IN ('INPUT', 'OUTPUT', 'OTHER'));

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_task_type_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_task_type_check
    CHECK (task_type IN ('NORMAL', 'DOCUMENT_PROCESSING', 'SUPPORT', 'MAINTENANCE', 'EMERGENCY'));

INSERT INTO categories (name, description, color, active, created_at, updated_at)
VALUES
    ('Công văn hành chính', 'Công văn, văn bản và quy trình hành chính', '#2563eb', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Hồ sơ - giấy tờ', 'Hồ sơ, giấy tờ và tài liệu nghiệp vụ', '#7c3aed', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Số hóa - học liệu số', 'Số hóa tài liệu và sản xuất học liệu số', '#10b981', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Thư viện số - LMS', 'Thư viện số, LMS và nội dung điện tử', '#06b6d4', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Hỗ trợ người dùng', 'Yêu cầu hỗ trợ, sự cố và hướng dẫn người dùng', '#f59e0b', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Hạ tầng kỹ thuật', 'Hệ thống, máy chủ, mạng và hạ tầng kỹ thuật', '#ef4444', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (name) DO UPDATE
SET description = EXCLUDED.description,
    color = EXCLUDED.color,
    active = TRUE,
    updated_at = CURRENT_TIMESTAMP;

COMMIT;

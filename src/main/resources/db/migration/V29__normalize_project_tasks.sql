UPDATE tasks
SET task_type = CASE
    WHEN LOWER(COALESCE(title, '') || ' ' || COALESCE(description, '')) LIKE '%khẩn cấp%'
        OR priority = 'URGENT' THEN 'EMERGENCY'
    WHEN LOWER(COALESCE(title, '') || ' ' || COALESCE(description, '')) LIKE '%hỗ trợ%'
        OR LOWER(COALESCE(title, '') || ' ' || COALESCE(description, '')) LIKE '%ticket%' THEN 'SUPPORT'
    WHEN LOWER(COALESCE(title, '') || ' ' || COALESCE(description, '')) LIKE '%bảo trì%'
        OR LOWER(COALESCE(title, '') || ' ' || COALESCE(description, '')) LIKE '%vận hành%' THEN 'MAINTENANCE'
    WHEN requires_approval = TRUE
        OR LOWER(COALESCE(title, '') || ' ' || COALESCE(description, '')) LIKE '%công văn%'
        OR LOWER(COALESCE(title, '') || ' ' || COALESCE(description, '')) LIKE '%hồ sơ%'
        OR LOWER(COALESCE(title, '') || ' ' || COALESCE(description, '')) LIKE '%học liệu%' THEN 'DOCUMENT_PROCESSING'
    ELSE 'NORMAL'
END
WHERE task_type = 'PROJECT';

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_task_type_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_task_type_check
    CHECK (task_type IN ('NORMAL', 'DOCUMENT_PROCESSING', 'SUPPORT', 'MAINTENANCE', 'EMERGENCY'));

BEGIN;

WITH category_mappings(code, category_name) AS (
    VALUES
        ('TASK-008', 'Tích hợp hệ thống'),
        ('TASK-009', 'Tích hợp hệ thống'),
        ('TASK-010', 'Thiết kế UI/UX'),
        ('TASK-014', 'Quản lý dữ liệu'),
        ('TASK-015', 'Triển khai'),
        ('TASK-016', 'Tích hợp hệ thống'),
        ('TASK-029', 'Quản lý dữ liệu'),
        ('TASK-030', 'Nghiên cứu'),
        ('TASK-049', 'Kinh doanh'),
        ('TASK-059', 'Hành chính'),
        ('TASK-060', 'Triển khai'),
        ('TASK-062', 'Tích hợp hệ thống'),
        ('TASK-064', 'Quản lý dữ liệu'),
        ('TASK-065', 'Nghiên cứu'),
        ('TASK-066', 'Nghiên cứu'),
        ('TASK-070', 'Nghiên cứu'),
        ('TASK-072', 'Thiết kế UI/UX'),
        ('TASK-075', 'Quản lý dữ liệu'),
        ('TASK-076', 'Kinh doanh'),
        ('TASK-085', 'Triển khai'),
        ('TASK-089', 'Quản lý dữ liệu'),
        ('TASK-090', 'Triển khai'),
        ('TASK-091', NULL),
        ('TASK-101', 'Hành chính'),
        ('TASK-1791946885812', 'Triển khai'),
        ('TASK-1792035132643', 'Thiết kế UI/UX'),
        ('TASK-1792035203032', 'Tích hợp hệ thống'),
        ('TASK-1792035264226', 'Kiểm thử'),
        ('TASK-1793024023938', 'Nghiên cứu'),
        ('TASK-1793024405563', 'Tích hợp hệ thống'),
        ('TASK-1793024526318', 'Quản lý dữ liệu'),
        ('TASK-1793087774052', 'IT Support'),
        ('TASK-d96b24df-d57', 'Hành chính'),
        ('TASK-84472470-203', 'Hành chính'),
        ('TASK-d0c9d906-3ab', 'Hành chính'),
        ('TASK-1795163459521', 'Tích hợp hệ thống'),
        ('TASK-1795165021923', 'Triển khai'),
        ('TASK-1795165752387', 'Kiểm thử'),
        ('TASK-1795184180705', 'Triển khai'),
        ('TASK-1795271123569', 'Triển khai'),
        ('TASK-1795271292216', 'Triển khai'),
        ('TASK-1795272027213', 'Triển khai'),
        ('TASK-1795616646129', 'Tự động hóa'),
        ('TASK-1795704992009', 'Quản lý dữ liệu'),
        ('TASK-1795705284554', 'Triển khai'),
        ('TASK-1795705391886', 'Kiểm thử'),
        ('TASK-1795706778728', 'Tự động hóa'),
        ('TASK-1795746716196', 'Quản lý dữ liệu'),
        ('TASK-1795746887672', 'Triển khai'),
        ('TASK-1795747182479', 'Tích hợp hệ thống'),
        ('TASK-1795860896979', 'Tự động hóa'),
        ('TASK-1795956990660', 'Quản lý dữ liệu'),
        ('TASK-1795957212418', 'Tích hợp hệ thống'),
        ('TASK-1795957380616', 'Tự động hóa'),
        ('TASK-1795957558221', 'Kiểm thử'),
        ('TASK-1795958125946', 'Tự động hóa'),
        ('TASK-1795958287336', 'Quản lý dữ liệu'),
        ('TASK-1795958398280', 'Tích hợp hệ thống'),
        ('TASK-1795958509267', 'Tự động hóa'),
        ('TASK-1795958624470', 'Kiểm thử'),
        ('TASK-1796002622253', 'IT Support')
),
project_category AS (
    SELECT id
    FROM categories
    WHERE name = 'Dự án'
)
UPDATE tasks task
SET category_id = category.id
FROM category_mappings mapping
LEFT JOIN categories category ON category.name = mapping.category_name
WHERE task.code = mapping.code
  AND task.category_id IN (SELECT id FROM project_category);

-- Unmatched tasks stay intact and are left without a category for later classification.
UPDATE tasks
SET category_id = NULL
WHERE category_id IN (
    SELECT id
    FROM categories
    WHERE name = 'Dự án'
);

DELETE FROM categories project_category
WHERE project_category.name = 'Dự án'
  AND NOT EXISTS (
      SELECT 1
      FROM tasks
      WHERE tasks.category_id = project_category.id
  );

COMMIT;

ALTER TABLE categories
    ADD COLUMN IF NOT EXISTS code VARCHAR(50),
    ADD COLUMN IF NOT EXISTS default_task_type VARCHAR(30),
    ADD COLUMN IF NOT EXISTS default_department VARCHAR(100),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP;

UPDATE categories
SET code = 'CAT-' || LPAD(id::TEXT, 5, '0')
WHERE code IS NULL OR BTRIM(code) = '';

UPDATE categories
SET updated_at = COALESCE(updated_at, created_at, CURRENT_TIMESTAMP);

CREATE UNIQUE INDEX IF NOT EXISTS uk_categories_code ON categories(code);

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS department_code VARCHAR(50),
    ADD COLUMN IF NOT EXISTS employee_code VARCHAR(50),
    ADD COLUMN IF NOT EXISTS position VARCHAR(100),
    ADD COLUMN IF NOT EXISTS joined_at DATE;

CREATE UNIQUE INDEX IF NOT EXISTS uk_users_employee_code
    ON users(employee_code)
    WHERE employee_code IS NOT NULL;

ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS department_code VARCHAR(50);

CREATE TABLE IF NOT EXISTS departments (
    id BIGSERIAL PRIMARY KEY,
    department_code VARCHAR(50) NOT NULL,
    department_name VARCHAR(100) NOT NULL,
    description TEXT,
    manager_id BIGINT REFERENCES users(id),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_departments_code ON departments(department_code);
CREATE UNIQUE INDEX IF NOT EXISTS uk_departments_name ON departments(department_name);

INSERT INTO departments (department_code, department_name, active, created_at, updated_at)
VALUES
    ('BGD', 'Ban Giám đốc', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('TKT-HS', 'Tổ Kỹ thuật - Hệ thống số', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('THL', 'Tổ Học liệu số', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('THC-VT', 'Tổ Hành chính - Văn thư', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('TKDCL', 'Tổ Kiểm định chất lượng', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (department_code) DO NOTHING;

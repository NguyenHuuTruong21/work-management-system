ALTER TABLE tasks ADD COLUMN IF NOT EXISTS assigned_reviewer_id BIGINT REFERENCES users(id);

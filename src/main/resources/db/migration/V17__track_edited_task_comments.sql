ALTER TABLE comments
    ADD COLUMN IF NOT EXISTS edited BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE comments
SET edited = TRUE
WHERE updated_at > created_at;

ALTER TABLE comments
    ADD COLUMN IF NOT EXISTS parent_comment_id BIGINT,
    ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_comments_parent_comment'
    ) THEN
        ALTER TABLE comments
            ADD CONSTRAINT fk_comments_parent_comment
            FOREIGN KEY (parent_comment_id) REFERENCES comments(id) ON DELETE CASCADE;
    END IF;
END $$;

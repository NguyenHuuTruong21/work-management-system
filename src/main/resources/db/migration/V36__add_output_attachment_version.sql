ALTER TABLE attachments
    ADD COLUMN IF NOT EXISTS output_version VARCHAR(50);


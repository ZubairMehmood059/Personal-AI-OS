-- Private binary storage references for Workspace documents.
-- Existing metadata-only rows keep NULL storage columns.
ALTER TABLE workspace_documents
    ADD COLUMN IF NOT EXISTS storage_key VARCHAR(255),
    ADD COLUMN IF NOT EXISTS storage_provider VARCHAR(32),
    ADD COLUMN IF NOT EXISTS checksum_sha256 VARCHAR(64);

CREATE INDEX IF NOT EXISTS idx_workspace_docs_storage_key
    ON workspace_documents(storage_key)
    WHERE storage_key IS NOT NULL;

-- ============================================================================
-- V8 · Knowledge 域：知识库 + 向量
-- ============================================================================

CREATE TABLE knowledge_base (
    id              BIGINT       PRIMARY KEY,
    tenant_id       BIGINT       NOT NULL DEFAULT 1,
    code            VARCHAR(64)  NOT NULL,
    name            VARCHAR(128) NOT NULL,
    description     TEXT,
    visibility      VARCHAR(16)  NOT NULL DEFAULT 'private',
    owner_id        BIGINT,
    document_count  INTEGER      NOT NULL DEFAULT 0,
    total_chunks    INTEGER      NOT NULL DEFAULT 0,
    embedding_model VARCHAR(64)  NOT NULL DEFAULT 'bge-m3',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by      BIGINT,
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    version         INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT ck_kb_visibility CHECK (visibility IN ('private','department','public'))
);
CREATE UNIQUE INDEX uk_kb_code ON knowledge_base(code) WHERE deleted_at IS NULL;

CREATE TABLE knowledge_document (
    id              BIGINT       PRIMARY KEY,
    kb_id           BIGINT       NOT NULL,
    title           VARCHAR(256) NOT NULL,
    source_type     VARCHAR(16)  NOT NULL DEFAULT 'file',
    file_url        VARCHAR(1024),
    mime_type       VARCHAR(64),
    file_size       BIGINT,
    ingest_status   VARCHAR(16)  NOT NULL DEFAULT 'pending',
    chunk_count     INTEGER      NOT NULL DEFAULT 0,
    ingested_at     TIMESTAMPTZ,
    error_message   TEXT,
    metadata_json   JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by      BIGINT,
    deleted_at      TIMESTAMPTZ,
    CONSTRAINT ck_doc_source CHECK (source_type IN ('file','url','manual')),
    CONSTRAINT ck_doc_status CHECK (ingest_status IN ('pending','processing','done','failed'))
);
CREATE INDEX idx_kb_doc_kb ON knowledge_document(kb_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_kb_doc_status ON knowledge_document(ingest_status) WHERE ingest_status IN ('pending','processing');

CREATE TABLE knowledge_chunk (
    id            BIGINT       PRIMARY KEY,
    document_id   BIGINT       NOT NULL,
    chunk_index   INTEGER      NOT NULL,
    content       TEXT         NOT NULL,
    content_vec   vector(1024),
    metadata_json JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_kb_chunk ON knowledge_chunk(document_id, chunk_index);
CREATE INDEX idx_kb_chunk_vec ON knowledge_chunk
    USING hnsw (content_vec vector_cosine_ops);

COMMENT ON TABLE knowledge_base IS '知识库';
COMMENT ON TABLE knowledge_document IS '知识库文档';
COMMENT ON TABLE knowledge_chunk IS '知识库切片（含 1024 维向量）';

-- ============================================================================
-- V22 · Knowledge 扩展：知识库元数据 + 文档状态 + 检索日志
-- 合同 §2.7
-- ============================================================================

-- knowledge_base 增列
ALTER TABLE knowledge_base ADD COLUMN IF NOT EXISTS updated_by       BIGINT;
ALTER TABLE knowledge_base ADD COLUMN IF NOT EXISTS category         VARCHAR(32);
ALTER TABLE knowledge_base ADD COLUMN IF NOT EXISTS chunk_strategy   VARCHAR(32);
ALTER TABLE knowledge_base ADD COLUMN IF NOT EXISTS vector_dim       INTEGER;
ALTER TABLE knowledge_base ADD COLUMN IF NOT EXISTS total_size_bytes BIGINT DEFAULT 0;
ALTER TABLE knowledge_base ADD COLUMN IF NOT EXISTS embed_model      VARCHAR(64);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_kb_chunk_strategy') THEN
        ALTER TABLE knowledge_base ADD CONSTRAINT ck_kb_chunk_strategy
            CHECK (chunk_strategy IS NULL OR chunk_strategy IN ('fixed','semantic','heading'));
    END IF;
END $$;

-- knowledge_document 增列（file_size / ingest_status 已存在于 V8，这里补 doc_type / tags_json / uploaded_by）
ALTER TABLE knowledge_document ADD COLUMN IF NOT EXISTS doc_type    VARCHAR(16);
ALTER TABLE knowledge_document ADD COLUMN IF NOT EXISTS tags_json   JSONB;
ALTER TABLE knowledge_document ADD COLUMN IF NOT EXISTS uploaded_by BIGINT;

-- knowledge_search_log
CREATE TABLE IF NOT EXISTS knowledge_search_log (
    id                 BIGSERIAL PRIMARY KEY,
    kb_id              BIGINT NOT NULL,
    query              TEXT NOT NULL,
    top_score          NUMERIC(5,4),
    passages_count     INT,
    latency_ms         INT,
    called_by_agent_id BIGINT,
    ts                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    org_id             BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_ksl_kb_ts ON knowledge_search_log(kb_id, ts DESC);

COMMENT ON TABLE knowledge_search_log IS '知识库检索日志（驾驶舱聚合 / 调优分析）';

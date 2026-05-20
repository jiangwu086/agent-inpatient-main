-- ============================================================================
-- V20 · Mapping 扩展：字段明细 + 版本历史 + 自动 diff
-- 合同 §2.8 + ADR D10
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) connector_mapping 增 current_version 列（如未有）
-- ---------------------------------------------------------------------------
ALTER TABLE connector_mapping ADD COLUMN IF NOT EXISTS current_version VARCHAR(32);
ALTER TABLE connector_mapping ADD COLUMN IF NOT EXISTS description     TEXT;
ALTER TABLE connector_mapping ADD COLUMN IF NOT EXISTS owner_id        BIGINT;
ALTER TABLE connector_mapping ADD COLUMN IF NOT EXISTS code            VARCHAR(64);

-- ---------------------------------------------------------------------------
-- 2) connector_mapping_field 明细字段
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS connector_mapping_field (
    id              BIGSERIAL PRIMARY KEY,
    mapping_id      BIGINT NOT NULL,
    source_field    VARCHAR(128) NOT NULL,
    source_type     VARCHAR(32),
    target_field    VARCHAR(128) NOT NULL,
    target_type     VARCHAR(32),
    rule_type       VARCHAR(32) NOT NULL
        CHECK (rule_type IN ('direct','value_map','dictionary','expression','llm_extract','constant')),
    transformation  TEXT,
    default_value   TEXT,
    required        BOOLEAN DEFAULT FALSE,
    coverage        NUMERIC(5,4),
    sample          TEXT,
    note            TEXT,
    sort_order      INT DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    org_id          BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cmf_mapping ON connector_mapping_field(mapping_id, sort_order);

COMMENT ON TABLE connector_mapping_field IS 'Mapping 明细字段配置（整体替换 + diff）';

-- ---------------------------------------------------------------------------
-- 3) connector_mapping_version 版本历史
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS connector_mapping_version (
    id              BIGSERIAL PRIMARY KEY,
    mapping_id      BIGINT NOT NULL,
    version         VARCHAR(32) NOT NULL,
    changelog       TEXT,
    status          VARCHAR(16) DEFAULT 'archived'
        CHECK (status IN ('draft','testing','active','archived')),
    fields_snapshot JSONB NOT NULL,
    field_diff_json JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    created_by      BIGINT,
    published_at    TIMESTAMPTZ,
    org_id          BIGINT NOT NULL DEFAULT 1,
    UNIQUE (mapping_id, version)
);
CREATE INDEX IF NOT EXISTS idx_cmv_mapping ON connector_mapping_version(mapping_id, created_at DESC);

COMMENT ON TABLE connector_mapping_version IS 'Mapping 版本历史 + 服务端 diff';

-- ============================================================================
-- V27 · Prompt 域扩展（B3）：测试用例 / 灰度版本字段
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. prompt_test_case
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prompt_test_case (
    id                  BIGSERIAL    PRIMARY KEY,
    template_id         BIGINT       NOT NULL,
    name                VARCHAR(128) NOT NULL,
    input_json          JSONB        NOT NULL DEFAULT '{}'::jsonb,
    expected_keywords   JSONB        DEFAULT '[]'::jsonb,
    description         TEXT,
    created_at          TIMESTAMPTZ  DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    created_by          BIGINT,
    org_id              BIGINT       NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_ptc_template ON prompt_test_case(template_id) WHERE deleted_at IS NULL;

COMMENT ON TABLE prompt_test_case IS 'Prompt 测试用例';

-- ----------------------------------------------------------------------------
-- 2. prompt_template_version 加列（合同 §2.6 增加状态机）
-- ----------------------------------------------------------------------------
ALTER TABLE prompt_template_version DROP CONSTRAINT IF EXISTS ck_prompt_ver_status;
ALTER TABLE prompt_template_version DROP CONSTRAINT IF EXISTS ck_ptv_status;
ALTER TABLE prompt_template_version ADD CONSTRAINT ck_ptv_status CHECK (
    status IN ('draft','testing','canary','active','archived','published')
);

ALTER TABLE prompt_template_version ADD COLUMN IF NOT EXISTS canary_pct INT DEFAULT 0;
-- variables_json 在 V9 已有；用 IF NOT EXISTS 兜底
ALTER TABLE prompt_template_version ADD COLUMN IF NOT EXISTS variables_json JSONB DEFAULT '[]'::jsonb;
ALTER TABLE prompt_template_version ADD COLUMN IF NOT EXISTS system_prompt TEXT;
-- changelog 在 V9 已有

-- ----------------------------------------------------------------------------
-- 3. prompt_template 加列
-- ----------------------------------------------------------------------------
ALTER TABLE prompt_template ADD COLUMN IF NOT EXISTS owner_user_id BIGINT;
-- category 在 V9 已有
ALTER TABLE prompt_template ADD COLUMN IF NOT EXISTS owner_name VARCHAR(128);
ALTER TABLE prompt_template ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

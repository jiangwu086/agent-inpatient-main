-- ============================================================================
-- V28 · Skill 域扩展（B3）：订阅 / 元数据 / 调用日志关联
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. skill_subscription
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS skill_subscription (
    id              BIGSERIAL    PRIMARY KEY,
    skill_id        BIGINT       NOT NULL,
    user_id         BIGINT       NOT NULL,
    subscribed_at   TIMESTAMPTZ  DEFAULT NOW(),
    org_id          BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT uk_skill_subscription UNIQUE (skill_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_ss_user ON skill_subscription(user_id);

COMMENT ON TABLE skill_subscription IS 'Skill 订阅（用户层）';

-- ----------------------------------------------------------------------------
-- 2. skill 补列
-- ----------------------------------------------------------------------------
ALTER TABLE skill ADD COLUMN IF NOT EXISTS example_json JSONB;
ALTER TABLE skill ADD COLUMN IF NOT EXISTS doc_url VARCHAR(512);
ALTER TABLE skill ADD COLUMN IF NOT EXISTS source VARCHAR(64);
ALTER TABLE skill ADD COLUMN IF NOT EXISTS version VARCHAR(32);
ALTER TABLE skill ADD COLUMN IF NOT EXISTS owner_user_id BIGINT;
ALTER TABLE skill ADD COLUMN IF NOT EXISTS timeout_ms INT DEFAULT 30000;
ALTER TABLE skill ADD COLUMN IF NOT EXISTS retry_count INT DEFAULT 0;
ALTER TABLE skill ADD COLUMN IF NOT EXISTS synced_at TIMESTAMPTZ;
ALTER TABLE skill ADD COLUMN IF NOT EXISTS category VARCHAR(32);
ALTER TABLE skill ADD COLUMN IF NOT EXISTS skill_type VARCHAR(32);

-- ----------------------------------------------------------------------------
-- 3. skill_invocation 补列（execution_id / step_id / http_status）
-- ----------------------------------------------------------------------------
ALTER TABLE skill_invocation ADD COLUMN IF NOT EXISTS execution_id BIGINT;
ALTER TABLE skill_invocation ADD COLUMN IF NOT EXISTS step_id BIGINT;
ALTER TABLE skill_invocation ADD COLUMN IF NOT EXISTS http_status INT;
ALTER TABLE skill_invocation ADD COLUMN IF NOT EXISTS duration_ms BIGINT;

CREATE INDEX IF NOT EXISTS idx_si_execution_id ON skill_invocation(execution_id);

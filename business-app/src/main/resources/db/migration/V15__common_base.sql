-- ============================================================================
-- V15 · 通用基础设施补丁：audit 扩展列 + 幂等记录表
-- ============================================================================

-- audit_log 扩展列（合规需要：分类 / 高危标记 / 会话 ID / 耗时 / UA）
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS category    VARCHAR(32);
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS high_risk   BOOLEAN     NOT NULL DEFAULT FALSE;
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS session_id  VARCHAR(64);
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS duration_ms INTEGER;
-- user_agent 已存在为 VARCHAR(512)；如有更长 UA 需求改 TEXT
ALTER TABLE audit_log ALTER COLUMN user_agent TYPE TEXT;

CREATE INDEX IF NOT EXISTS idx_audit_category ON audit_log(category, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_high_risk ON audit_log(high_risk, occurred_at DESC) WHERE high_risk = TRUE;

-- 幂等记录表（按 Idempotency-Key 缓存请求响应，TTL 5 分钟）
CREATE TABLE IF NOT EXISTS idempotency_record (
    idempotency_key VARCHAR(64)  PRIMARY KEY,
    user_id         BIGINT,
    request_hash    VARCHAR(64),
    response_json   TEXT,
    status_code     INTEGER      NOT NULL DEFAULT 200,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW() + INTERVAL '5 minutes'
);
CREATE INDEX IF NOT EXISTS idx_idempotency_expires ON idempotency_record(expires_at);

COMMENT ON TABLE idempotency_record IS '幂等记录（按 Idempotency-Key 缓存请求响应，TTL 5 分钟）';

-- V52 · MFA TOTP 实装
-- 在 iam_user 表加 mfa_secret 列（加密保存 TOTP secret）
ALTER TABLE iam_user
    ADD COLUMN IF NOT EXISTS mfa_secret_encrypted VARCHAR(256);

-- MFA 恢复码表（一次性，用过即废）
CREATE TABLE IF NOT EXISTS iam_user_mfa_recovery (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES iam_user(id) ON DELETE CASCADE,
    code_hash  VARCHAR(128) NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mfa_recovery_user ON iam_user_mfa_recovery(user_id);

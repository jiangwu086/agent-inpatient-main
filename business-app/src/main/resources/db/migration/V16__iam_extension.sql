-- ============================================================================
-- V16 · IAM 域扩展：双源字段 + ext / token / session / preference / binding / certificate
-- ============================================================================

-- 1. iam_user 扩展双源 + 安全字段
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS source           VARCHAR(16)  NOT NULL DEFAULT 'manual';
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS source_system    VARCHAR(64);
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS source_id        VARCHAR(128);
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS synced_at        TIMESTAMPTZ;
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS sync_version     VARCHAR(32);
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS editable_locally BOOLEAN      NOT NULL DEFAULT TRUE;
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS staff_no         VARCHAR(32);
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS mfa_enabled      BOOLEAN      NOT NULL DEFAULT FALSE;
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS mfa_method       VARCHAR(16);
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;
ALTER TABLE iam_user ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE iam_user DROP CONSTRAINT IF EXISTS ck_iam_user_status;
ALTER TABLE iam_user ADD CONSTRAINT ck_iam_user_status
    CHECK (status IN ('active','disabled','locked','pending'));
ALTER TABLE iam_user DROP CONSTRAINT IF EXISTS ck_iam_user_source;
ALTER TABLE iam_user ADD CONSTRAINT ck_iam_user_source
    CHECK (source IN ('manual','his_sync','ad_ldap'));

CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_user_staff_no ON iam_user(staff_no) WHERE staff_no IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_iam_user_source ON iam_user(source, source_system);

-- 2. iam_user_ext 扩展表
CREATE TABLE IF NOT EXISTS iam_user_ext (
    user_id              BIGINT      PRIMARY KEY REFERENCES iam_user(id),
    title                VARCHAR(64),
    gender               VARCHAR(8),
    avatar_color         VARCHAR(16),
    joined_at            TIMESTAMPTZ,
    last_login_ip        VARCHAR(64),
    backup_email         VARCHAR(128),
    security_question    TEXT,
    security_question_hash VARCHAR(255),
    office_location      VARCHAR(128),
    birth_year           INTEGER,
    remark               TEXT,
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_iam_user_ext_gender CHECK (gender IS NULL OR gender IN ('male','female','unknown'))
);

-- 3. iam_user_certificate
CREATE TABLE IF NOT EXISTS iam_user_certificate (
    id           BIGINT       PRIMARY KEY,
    user_id      BIGINT       NOT NULL REFERENCES iam_user(id),
    name         VARCHAR(128) NOT NULL,
    cert_no      VARCHAR(64)  NOT NULL,
    issued_at    DATE         NOT NULL,
    expires_at   DATE,
    attached_url VARCHAR(1024),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_iam_user_cert_user ON iam_user_certificate(user_id);

-- 4. iam_user_token (API token / PAT)
CREATE TABLE IF NOT EXISTS iam_user_token (
    id           BIGINT       PRIMARY KEY,
    user_id      BIGINT       NOT NULL REFERENCES iam_user(id),
    name         VARCHAR(128) NOT NULL,
    token_prefix VARCHAR(16)  NOT NULL,
    token_hash   VARCHAR(128) NOT NULL,
    scope        TEXT[]       NOT NULL DEFAULT '{}',
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ,
    expires_at   TIMESTAMPTZ,
    revoked_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_iam_user_token_user ON iam_user_token(user_id) WHERE revoked_at IS NULL;

-- 5. iam_user_session
CREATE TABLE IF NOT EXISTS iam_user_session (
    id             VARCHAR(64)  PRIMARY KEY,
    user_id        BIGINT       NOT NULL REFERENCES iam_user(id),
    ip             VARCHAR(64),
    location       VARCHAR(128),
    user_agent     TEXT,
    device         VARCHAR(64),
    logged_in_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    last_active_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    expires_at     TIMESTAMPTZ  NOT NULL,
    revoked_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_iam_user_session_user ON iam_user_session(user_id) WHERE revoked_at IS NULL;

-- 6. iam_user_login_history
CREATE TABLE IF NOT EXISTS iam_user_login_history (
    id          BIGINT       PRIMARY KEY,
    user_id     BIGINT       NOT NULL REFERENCES iam_user(id),
    occurred_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    ip          VARCHAR(64),
    device      VARCHAR(64),
    user_agent  TEXT,
    result      VARCHAR(16)  NOT NULL,
    reason      VARCHAR(128),
    CONSTRAINT ck_iam_user_login_result CHECK (result IN ('success','failure'))
);
CREATE INDEX IF NOT EXISTS idx_iam_user_login_history_user ON iam_user_login_history(user_id, occurred_at DESC);

-- 7. iam_user_binding
CREATE TABLE IF NOT EXISTS iam_user_binding (
    id         BIGINT       PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES iam_user(id),
    provider   VARCHAR(32)  NOT NULL,
    account    VARCHAR(128),
    bound_at   TIMESTAMPTZ,
    unbound_at TIMESTAMPTZ,
    CONSTRAINT ck_iam_user_binding_provider CHECK (provider IN ('dingtalk','wecom','sso'))
);
CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_user_binding ON iam_user_binding(user_id, provider) WHERE unbound_at IS NULL;

-- 8. iam_user_preference
CREATE TABLE IF NOT EXISTS iam_user_preference (
    user_id            BIGINT      PRIMARY KEY REFERENCES iam_user(id),
    appearance_json    JSONB       NOT NULL DEFAULT '{}'::jsonb,
    work_scene_json    JSONB       NOT NULL DEFAULT '{}'::jsonb,
    default_view_json  JSONB       NOT NULL DEFAULT '{}'::jsonb,
    shortcuts_json     JSONB       NOT NULL DEFAULT '[]'::jsonb,
    notifications_json JSONB       NOT NULL DEFAULT '{}'::jsonb,
    data_json          JSONB       NOT NULL DEFAULT '{}'::jsonb,
    privacy_json       JSONB       NOT NULL DEFAULT '{}'::jsonb,
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. iam_role 扩展 status
ALTER TABLE iam_role ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'active';
ALTER TABLE iam_role DROP CONSTRAINT IF EXISTS ck_iam_role_status;
ALTER TABLE iam_role ADD CONSTRAINT ck_iam_role_status CHECK (status IN ('active','disabled'));

-- 10. iam_role_change_log
CREATE TABLE IF NOT EXISTS iam_role_change_log (
    id         BIGINT      PRIMARY KEY,
    role_id    BIGINT      NOT NULL REFERENCES iam_role(id),
    action     VARCHAR(32) NOT NULL,
    detail     TEXT,
    changed_by BIGINT,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_iam_role_change_log_role ON iam_role_change_log(role_id, changed_at DESC);

-- 11. iam_permission 扩展 category / group_name / risk
ALTER TABLE iam_permission ADD COLUMN IF NOT EXISTS category   VARCHAR(16);
ALTER TABLE iam_permission ADD COLUMN IF NOT EXISTS group_name VARCHAR(64);
ALTER TABLE iam_permission ADD COLUMN IF NOT EXISTS risk       VARCHAR(8);
ALTER TABLE iam_permission DROP CONSTRAINT IF EXISTS ck_iam_perm_category;
ALTER TABLE iam_permission ADD CONSTRAINT ck_iam_perm_category
    CHECK (category IS NULL OR category IN ('data','agent','config','admin','audit'));
ALTER TABLE iam_permission DROP CONSTRAINT IF EXISTS ck_iam_perm_risk;
ALTER TABLE iam_permission ADD CONSTRAINT ck_iam_perm_risk
    CHECK (risk IS NULL OR risk IN ('low','medium','high'));

-- 12. iam_dept 双源字段
ALTER TABLE iam_dept ADD COLUMN IF NOT EXISTS source        VARCHAR(16)  NOT NULL DEFAULT 'manual';
ALTER TABLE iam_dept ADD COLUMN IF NOT EXISTS source_system VARCHAR(64);
ALTER TABLE iam_dept ADD COLUMN IF NOT EXISTS source_id     VARCHAR(128);
ALTER TABLE iam_dept ADD COLUMN IF NOT EXISTS synced_at     TIMESTAMPTZ;
ALTER TABLE iam_dept ADD COLUMN IF NOT EXISTS sync_version  VARCHAR(32);
ALTER TABLE iam_dept DROP CONSTRAINT IF EXISTS ck_iam_dept_source;
ALTER TABLE iam_dept ADD CONSTRAINT ck_iam_dept_source
    CHECK (source IN ('manual','his_sync'));

-- 13. iam_dept_ext
CREATE TABLE IF NOT EXISTS iam_dept_ext (
    dept_id                       BIGINT      PRIMARY KEY REFERENCES iam_dept(id),
    kind                          VARCHAR(16) NOT NULL DEFAULT 'unit',
    his_code                      VARCHAR(64),
    manager_user_id               BIGINT,
    pharmacist_in_charge_user_id  BIGINT,
    phone                         VARCHAR(32),
    location                      VARCHAR(128),
    bed_count                     INTEGER,
    agent_ids                     BIGINT[]    NOT NULL DEFAULT '{}',
    status                        VARCHAR(16) NOT NULL DEFAULT 'active',
    updated_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_iam_dept_kind CHECK (kind IN ('hospital','admin','clinical','medical_tech','ward','unit')),
    CONSTRAINT ck_iam_dept_ext_status CHECK (status IN ('active','closed'))
);

-- 14. iam_dept_business_stat (daily aggregate)
CREATE TABLE IF NOT EXISTS iam_dept_business_stat (
    dept_id        BIGINT      NOT NULL REFERENCES iam_dept(id),
    stat_date      DATE        NOT NULL,
    prescriptions  INTEGER     NOT NULL DEFAULT 0,
    orders         INTEGER     NOT NULL DEFAULT 0,
    rounds         INTEGER     NOT NULL DEFAULT 0,
    consults       INTEGER     NOT NULL DEFAULT 0,
    PRIMARY KEY (dept_id, stat_date)
);

COMMENT ON TABLE iam_user_ext IS 'IAM 用户扩展（1:1 user_id）';
COMMENT ON TABLE iam_user_session IS 'IAM 当前会话';
COMMENT ON TABLE iam_user_login_history IS 'IAM 登录历史';
COMMENT ON TABLE iam_user_token IS 'IAM 用户 API Token (PAT)';
COMMENT ON TABLE iam_user_binding IS 'IAM 第三方绑定（钉钉/企微/SSO）';
COMMENT ON TABLE iam_user_preference IS 'IAM 用户偏好（按 JSONB 分组）';
COMMENT ON TABLE iam_user_certificate IS 'IAM 用户资格证书';
COMMENT ON TABLE iam_role_change_log IS 'IAM 角色变更日志';
COMMENT ON TABLE iam_dept_ext IS 'IAM 科室扩展';
COMMENT ON TABLE iam_dept_business_stat IS 'IAM 科室业务量按日聚合';

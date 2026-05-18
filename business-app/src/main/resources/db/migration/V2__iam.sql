-- ============================================================================
-- V2 · IAM 域：用户 / 角色 / 权限 / 科室
-- ============================================================================

CREATE TABLE iam_user (
    id            BIGINT       PRIMARY KEY,
    tenant_id     BIGINT       NOT NULL DEFAULT 1,
    username      VARCHAR(64)  NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    display_name  VARCHAR(64)  NOT NULL,
    phone         VARCHAR(32),
    email         VARCHAR(128),
    avatar_url    VARCHAR(512),
    status        VARCHAR(16)  NOT NULL DEFAULT 'active',
    last_login_at TIMESTAMPTZ,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by    BIGINT,
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by    BIGINT,
    deleted_at    TIMESTAMPTZ,
    version       INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT ck_iam_user_status CHECK (status IN ('active','disabled','locked'))
);
CREATE UNIQUE INDEX uk_iam_user_username ON iam_user(username) WHERE deleted_at IS NULL;
CREATE INDEX idx_iam_user_phone ON iam_user(phone) WHERE deleted_at IS NULL;

CREATE TABLE iam_role (
    id          BIGINT       PRIMARY KEY,
    tenant_id   BIGINT       NOT NULL DEFAULT 1,
    code        VARCHAR(64)  NOT NULL,
    name        VARCHAR(64)  NOT NULL,
    description TEXT,
    is_system   BOOLEAN      NOT NULL DEFAULT FALSE,
    sort_order  INTEGER      NOT NULL DEFAULT 100,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by  BIGINT,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by  BIGINT,
    deleted_at  TIMESTAMPTZ,
    version     INTEGER      NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX uk_iam_role_code ON iam_role(code) WHERE deleted_at IS NULL;

CREATE TABLE iam_permission (
    id          BIGINT       PRIMARY KEY,
    code        VARCHAR(128) NOT NULL,
    name        VARCHAR(128) NOT NULL,
    module      VARCHAR(32)  NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_iam_permission_code ON iam_permission(code);
CREATE INDEX idx_iam_permission_module ON iam_permission(module);

CREATE TABLE iam_user_role (
    id         BIGINT       PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    role_id    BIGINT       NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by BIGINT
);
CREATE UNIQUE INDEX uk_iam_user_role ON iam_user_role(user_id, role_id);

CREATE TABLE iam_role_permission (
    id            BIGINT      PRIMARY KEY,
    role_id       BIGINT      NOT NULL,
    permission_id BIGINT      NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_iam_role_permission ON iam_role_permission(role_id, permission_id);

CREATE TABLE iam_dept (
    id          BIGINT       PRIMARY KEY,
    tenant_id   BIGINT       NOT NULL DEFAULT 1,
    parent_id   BIGINT,
    code        VARCHAR(64)  NOT NULL,
    name        VARCHAR(128) NOT NULL,
    sort_order  INTEGER      NOT NULL DEFAULT 100,
    level       INTEGER      NOT NULL DEFAULT 1,
    path        VARCHAR(512) NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by  BIGINT,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by  BIGINT,
    deleted_at  TIMESTAMPTZ,
    version     INTEGER      NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX uk_iam_dept_code ON iam_dept(code) WHERE deleted_at IS NULL;
CREATE INDEX idx_iam_dept_parent ON iam_dept(parent_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_iam_dept_path ON iam_dept(path);

CREATE TABLE iam_user_dept (
    id         BIGINT       PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    dept_id    BIGINT       NOT NULL,
    is_primary BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by BIGINT
);
CREATE UNIQUE INDEX uk_iam_user_dept ON iam_user_dept(user_id, dept_id);

COMMENT ON TABLE iam_user IS '用户';
COMMENT ON TABLE iam_role IS '角色';
COMMENT ON TABLE iam_permission IS '权限点';
COMMENT ON TABLE iam_dept IS '科室（树形）';

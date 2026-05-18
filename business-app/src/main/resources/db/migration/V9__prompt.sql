-- ============================================================================
-- V9 · Prompt 域：模板版本化
-- ============================================================================

CREATE TABLE prompt_template (
    id                  BIGINT       PRIMARY KEY,
    tenant_id           BIGINT       NOT NULL DEFAULT 1,
    code                VARCHAR(64)  NOT NULL,
    name                VARCHAR(128) NOT NULL,
    category            VARCHAR(32),
    description         TEXT,
    current_version_id  BIGINT,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by          BIGINT,
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);
CREATE UNIQUE INDEX uk_prompt_template_code ON prompt_template(code) WHERE deleted_at IS NULL;

CREATE TABLE prompt_template_version (
    id              BIGINT       PRIMARY KEY,
    template_id     BIGINT       NOT NULL,
    version         INTEGER      NOT NULL,
    content         TEXT         NOT NULL,
    variables_json  JSONB        NOT NULL DEFAULT '[]'::jsonb,
    changelog       TEXT,
    status          VARCHAR(16)  NOT NULL DEFAULT 'draft',
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by      BIGINT,
    CONSTRAINT ck_prompt_ver_status CHECK (status IN ('draft','published','archived'))
);
CREATE UNIQUE INDEX uk_prompt_template_version ON prompt_template_version(template_id, version);

COMMENT ON TABLE prompt_template IS 'Prompt 模板';
COMMENT ON TABLE prompt_template_version IS 'Prompt 模板版本';

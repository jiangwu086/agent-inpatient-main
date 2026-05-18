-- ============================================================================
-- V6 · Agent 域：智能体 / DAG 编排 / Skill
-- ============================================================================

CREATE TABLE agent (
    id                  BIGINT       PRIMARY KEY,
    tenant_id           BIGINT       NOT NULL DEFAULT 1,
    code                VARCHAR(64)  NOT NULL,
    name                VARCHAR(128) NOT NULL,
    category            VARCHAR(32)  NOT NULL DEFAULT 'custom',
    description         TEXT,
    current_version_id  BIGINT,
    status              VARCHAR(16)  NOT NULL DEFAULT 'draft',
    trigger_types       TEXT[]       NOT NULL DEFAULT '{}',
    trigger_event       VARCHAR(64),
    applicable_depts    BIGINT[]     NOT NULL DEFAULT '{}',
    high_risk           BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by          BIGINT,
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by          BIGINT,
    deleted_at          TIMESTAMPTZ,
    version             INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT ck_agent_status CHECK (
        status IN ('draft','testing','canary','active','paused','archived')
    )
);
CREATE UNIQUE INDEX uk_agent_code ON agent(code) WHERE deleted_at IS NULL;
CREATE INDEX idx_agent_status ON agent(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_agent_trigger_event ON agent(trigger_event) WHERE status='active';

CREATE TABLE agent_version (
    id                  BIGINT       PRIMARY KEY,
    agent_id            BIGINT       NOT NULL,
    version             INTEGER      NOT NULL,
    prompt_template_id  BIGINT,
    prompt_inline       TEXT,
    input_schema_json   JSONB        NOT NULL DEFAULT '{}'::jsonb,
    output_schema_json  JSONB        NOT NULL DEFAULT '{}'::jsonb,
    tools_json          JSONB        NOT NULL DEFAULT '[]'::jsonb,
    model               VARCHAR(64)  NOT NULL DEFAULT 'Qwen2.5-32B-Instruct',
    temperature         DECIMAL(3,2) NOT NULL DEFAULT 0.2,
    max_tokens          INTEGER      NOT NULL DEFAULT 2000,
    canary_pct          INTEGER      NOT NULL DEFAULT 0,
    canary_depts        BIGINT[]     NOT NULL DEFAULT '{}',
    published_at        TIMESTAMPTZ,
    change_note         TEXT,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by          BIGINT
);
CREATE UNIQUE INDEX uk_agent_version ON agent_version(agent_id, version);

CREATE TABLE agent_group (
    id          BIGINT       PRIMARY KEY,
    tenant_id   BIGINT       NOT NULL DEFAULT 1,
    code        VARCHAR(64)  NOT NULL,
    name        VARCHAR(128) NOT NULL,
    description TEXT,
    dag_json    JSONB        NOT NULL DEFAULT '{}'::jsonb,
    status      VARCHAR(16)  NOT NULL DEFAULT 'draft',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by  BIGINT,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by  BIGINT,
    deleted_at  TIMESTAMPTZ,
    version     INTEGER      NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX uk_agent_group_code ON agent_group(code) WHERE deleted_at IS NULL;

CREATE TABLE agent_group_node (
    id          BIGINT       PRIMARY KEY,
    group_id    BIGINT       NOT NULL,
    node_key    VARCHAR(64)  NOT NULL,
    node_type   VARCHAR(16)  NOT NULL,
    agent_id    BIGINT,
    skill_id    BIGINT,
    config_json JSONB        NOT NULL DEFAULT '{}'::jsonb,
    position_x  INTEGER,
    position_y  INTEGER,
    CONSTRAINT ck_agent_node_type CHECK (
        node_type IN ('agent','skill','condition','branch','merge','start','end')
    )
);
CREATE UNIQUE INDEX uk_agent_group_node ON agent_group_node(group_id, node_key);

-- ============================================================================
-- agent_execution 按月分区
-- ============================================================================
CREATE TABLE agent_execution (
    id                   BIGINT       NOT NULL,
    agent_id             BIGINT,
    agent_version_id     BIGINT,
    agent_group_id       BIGINT,
    trigger_type         VARCHAR(16)  NOT NULL,
    trigger_ref          VARCHAR(128),
    patient_id           BIGINT,
    input_json           JSONB        NOT NULL DEFAULT '{}'::jsonb,
    output_json          JSONB,
    status               VARCHAR(16)  NOT NULL DEFAULT 'running',
    started_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    ended_at             TIMESTAMPTZ,
    duration_ms          BIGINT,
    error_message        TEXT,
    token_usage_in       INTEGER,
    token_usage_out      INTEGER,
    workflow_instance_id VARCHAR(64),
    PRIMARY KEY (id, started_at),
    CONSTRAINT ck_agent_exec_trigger CHECK (
        trigger_type IN ('event','cohort','manual','cron','retry')
    ),
    CONSTRAINT ck_agent_exec_status CHECK (
        status IN ('running','suspended','completed','failed','cancelled','timeout')
    )
) PARTITION BY RANGE (started_at);

CREATE INDEX idx_agent_exec_agent ON agent_execution(agent_id, started_at DESC);
CREATE INDEX idx_agent_exec_patient ON agent_execution(patient_id, started_at DESC);
CREATE INDEX idx_agent_exec_status ON agent_execution(status, started_at) WHERE status='running';

CREATE TABLE agent_execution_2026_05 PARTITION OF agent_execution
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE agent_execution_2026_06 PARTITION OF agent_execution
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

CREATE TABLE agent_execution_step (
    id            BIGINT       PRIMARY KEY,
    execution_id  BIGINT       NOT NULL,
    step_key      VARCHAR(64)  NOT NULL,
    step_type     VARCHAR(16)  NOT NULL,
    status        VARCHAR(16)  NOT NULL DEFAULT 'pending',
    input_json    JSONB,
    output_json   JSONB,
    started_at    TIMESTAMPTZ,
    ended_at      TIMESTAMPTZ,
    duration_ms   BIGINT,
    error_message TEXT
);
CREATE INDEX idx_agent_exec_step_execution ON agent_execution_step(execution_id);

CREATE TABLE skill (
    id                  BIGINT       PRIMARY KEY,
    code                VARCHAR(64)  NOT NULL,
    name                VARCHAR(128) NOT NULL,
    description         TEXT,
    invocation_mode     VARCHAR(16)  NOT NULL DEFAULT 'async',
    input_schema_json   JSONB        NOT NULL DEFAULT '{}'::jsonb,
    output_schema_json  JSONB        NOT NULL DEFAULT '{}'::jsonb,
    endpoint_url        VARCHAR(512),
    auth_method         VARCHAR(32),
    auth_ref            VARCHAR(128),
    timeout_seconds     INTEGER      NOT NULL DEFAULT 300,
    status              VARCHAR(16)  NOT NULL DEFAULT 'active',
    last_synced_at      TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    CONSTRAINT ck_skill_mode CHECK (invocation_mode IN ('sync','async')),
    CONSTRAINT ck_skill_status CHECK (status IN ('active','inactive','deprecated'))
);
CREATE UNIQUE INDEX uk_skill_code ON skill(code) WHERE deleted_at IS NULL;

CREATE TABLE skill_invocation (
    id                  BIGINT       PRIMARY KEY,
    invocation_id       UUID         NOT NULL,
    skill_id            BIGINT       NOT NULL,
    agent_execution_id  BIGINT,
    step_key            VARCHAR(64),
    status              VARCHAR(16)  NOT NULL DEFAULT 'pending',
    input_json          JSONB,
    output_json         JSONB,
    invoked_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    callback_at         TIMESTAMPTZ,
    timeout_at          TIMESTAMPTZ  NOT NULL,
    retry_count         INTEGER      NOT NULL DEFAULT 0,
    callback_signature  VARCHAR(256),
    error_message       TEXT,
    CONSTRAINT ck_skill_inv_status CHECK (
        status IN ('pending','running','completed','failed','timeout','cancelled')
    )
);
CREATE UNIQUE INDEX uk_skill_invocation_id ON skill_invocation(invocation_id);
CREATE INDEX idx_skill_invocation_status ON skill_invocation(status, timeout_at) WHERE status IN ('pending','running');
CREATE INDEX idx_skill_invocation_execution ON skill_invocation(agent_execution_id);

COMMENT ON TABLE agent IS '智能体（最新版本指针）';
COMMENT ON TABLE agent_version IS '智能体版本（每次保存生成新版）';
COMMENT ON TABLE agent_group IS '智能体组（DAG 编排）';
COMMENT ON TABLE agent_execution IS '智能体执行记录（按月分区）';
COMMENT ON TABLE skill IS '外部 Skill 注册';
COMMENT ON TABLE skill_invocation IS 'Skill 异步调用记录';
